// Validate an extracted source installation or a verified complete runtime bundle.
// No server startup, database connection, credentials or private answer key.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, readdir, realpath } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';

assert.equal(process.versions.node.split('.')[0], '22', 'Node 22 is required');
const dependenciesBundled = process.argv[3] === '--bundled';
assert.ok(process.argv.length === 3 || (process.argv.length === 4 && dependenciesBundled),
  'Supply one extracted directory and optional --bundled');
const root = await realpath(process.argv[2]);
const url = relative => pathToFileURL(join(root, relative));
const requirements = {
  'witnessops-academy-server': ['pg', 'openid-client'],
  'witnessops-academy-mcp': ['pg', 'jose', 'zod', '@modelcontextprotocol/sdk/server/mcp.js',
    '@modelcontextprotocol/sdk/server/streamableHttp.js'],
};
let imports = 0;
for (const [name, packages] of Object.entries(requirements)) {
  const require = createRequire(url(`apps/${name}/package.json`));
  for (const dependency of packages) {
    await import(pathToFileURL(require.resolve(dependency)));
    imports += 1;
  }
}
const mcpRequire = createRequire(url('apps/witnessops-academy-mcp/package.json'));
const sdkRequire = createRequire(mcpRequire.resolve('@modelcontextprotocol/sdk/server/mcp.js'));
const spawnPackage = JSON.parse(await readFile(sdkRequire.resolve('cross-spawn/package.json'), 'utf8'));
assert.equal(spawnPackage.version, '7.1.0', 'The root security override must survive extraction');

const { preloadRoutes } = await import(url('apps/witnessops-academy/scripts/serve.mjs'));
const routes = await preloadRoutes(url('apps/witnessops-academy/public/'));
const { LESSONS } = await import(url('apps/witnessops-academy-server/src/lesson-routes.mjs'));
const { CHAT_LESSONS } = await import(url('apps/witnessops-academy-server/src/chat-engine.mjs'));
await import(url('apps/witnessops-academy-server/src/chat-store.mjs'));
const { loadCurriculum } = await import(url('apps/witnessops-academy-mcp/src/curriculum.mjs'));
const curriculum = loadCurriculum(join(root, 'apps/witnessops-academy-mcp/curriculum'));
for (const lesson of LESSONS) {
  assert.ok(routes.has(lesson.publicPath), 'A lesson page is missing from the runtime snapshot');
  assert.ok(CHAT_LESSONS.some(item => item.id === lesson.id), 'Shared evaluator lesson is missing');
}
assert.ok(curriculum.has('report-or-evidence'), 'Lesson 1 MCP curriculum is missing');
for (const id of curriculum.keys()) {
  assert.ok(LESSONS.some(lesson => lesson.id === id), 'MCP curriculum has no shared lesson route');
}
const { registerChatView } = await import(url('apps/witnessops-academy-mcp/src/chat-view.mjs'));
let uiRegistered = false;
registerChatView({ registerResource() { uiRegistered = true; } });
assert.ok(uiRegistered, 'The file-backed MCP chat view must load');

let syntaxFiles = 0;
async function checkSyntax(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    assert.ok(!entry.isSymbolicLink(), 'Source paths must not be links');
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await checkSyntax(path);
    else if (/\.(?:mjs|js)$/.test(entry.name)) {
      const result = spawnSync(process.execPath, ['--check', path], { encoding: 'utf8' });
      assert.equal(result.status, 0, 'Packaged JavaScript syntax failed');
      syntaxFiles += 1;
    }
  }
}
for (const directory of ['apps/witnessops-academy/public', 'apps/witnessops-academy-server/src',
  'apps/witnessops-academy-mcp/src']) await checkSyntax(join(root, directory));
console.log(JSON.stringify({ result: 'PASS', scope: dependenciesBundled
  ? 'isolated-runtime-imports-and-assets' : 'isolated-source-imports-and-assets',
  dependency_imports: imports, syntax_files: syntaxFiles, lessons: LESSONS.length,
  curriculum_lessons: curriculum.size,
  cross_spawn: spawnPackage.version, server_startup: false, production_inspected: false,
  dependencies_bundled: dependenciesBundled, host_binding: 'UNVERIFIED' }));

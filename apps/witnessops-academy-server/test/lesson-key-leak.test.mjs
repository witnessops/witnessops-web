import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { normalise } from '../src/lesson-check-key.mjs';
import { LESSON_CHECKS } from '../src/lesson-checks.mjs';
import { lessonPage } from '../src/lesson-page.mjs';
import { invitationPage } from '../src/invitation-page.mjs';
import { buildCurriculum } from '../../witnessops-academy-mcp/scripts/build-curriculum.mjs';

const root = new URL('../../../', import.meta.url);
const read = path => readFile(new URL(path, root), 'utf8');
async function files(path) {
  const entries = await readdir(new URL(path, root), { withFileTypes: true });
  return (await Promise.all(entries.map(e => e.isDirectory() ? (['node_modules', '.git', '.next', '.turbo', 'test', 'tests'].includes(e.name) ? [] : files(`${path}/${e.name}`)) : [`${path}/${e.name}`]))).flat();
}
const publicDir = 'apps/witnessops-academy/public';
const html = await read(`${publicDir}/lessons/report-or-evidence/index.html`);
const fixture = JSON.parse(await read('apps/witnessops-academy-server/test/fixtures/lesson1-key.synthetic.json'));
const keys = [...Object.values(fixture.checks).flat(), ...fixture.closing].map(normalise).filter(x => x.includes(' · '));
test('AC4 public assets, curriculum and rendered pages do not reveal composite keys', async () => {
  const paths = [...await files(publicDir), ...['lesson-client.js', 'account-client.js', 'chat-client.js', 'draft-text.mjs'].map(x => `apps/witnessops-academy-server/src/${x}`), ...(await files('apps/witnessops-academy-mcp/curriculum')).filter(p => p.endsWith('.json'))];
  const texts = await Promise.all(paths.map(async p => [p, await read(p)]));
  texts.push(['built curriculum', JSON.stringify(buildCurriculum())], ['signed-in worksheet', lessonPage(html, { csrf_token: 'test' })], ['signed-out worksheet', lessonPage(html, null)]);
  for (const [name, text] of texts) { const value = normalise(text); for (const key of keys) assert.ok(!value.includes(normalise(key)), `${name} contains ${key}`); assert.doesNotMatch(text, /lesson-check-key/); }
});
test('AC4 key parsing is limited to the server and explicit private release validator', async () => {
  const paths = (await files('.')).map(p => p.replace(/^\.\//, '')).filter(p => /\.(?:mjs|js|ts|tsx|jsx)$/.test(p) && !p.includes('/test/') && !p.includes('/tests/') && !p.includes('/node_modules/') && !p.includes('/.next/'));
  const imports = []; for (const path of paths) if (/\b(?:import|export)\s[^;]*['"][^'"]*lesson-check-key/.test(await read(path))) imports.push(path);
  assert.deepEqual(imports, ['apps/witnessops-academy-server/src/lesson-check-http.mjs', 'apps/witnessops-academy-server/src/server.mjs', 'deploy/academy/verify_private_lesson_key.mjs']);
});
test('AC5 each question has one named mascot hint without its answer', () => {
  const page = lessonPage(html, { csrf_token: 'test' });
  LESSON_CHECKS['report-or-evidence'].forEach((q, i) => {
    const block = page.split(`data-check-id="${q.id}"`)[1].split('</details>')[0];
    assert.equal((block.match(/<details class="check-hint"/g) || []).length, 1);
    assert.match(block, new RegExp(`/assets/${q.mascot}-256\\.png`));
    const name = q.mascot[0].toUpperCase() + q.mascot.slice(1); assert.match(block, new RegExp(`hint from ${name}`, "i"));
  });
});
test('AC10 share handler makes no requests and fetch targets stay limited', async () => {
  const source = await read('apps/witnessops-academy-server/src/lesson-client.js');
  const share = source.split("document.querySelector('#share-community').addEventListener")[1].split('\n  });')[0]; assert.doesNotMatch(share, /\bfetch\s*\(/);
  assert.deepEqual([...source.matchAll(/\bfetch\(([^,\n]+)/g)].map(m => m[1]), ['API', 'API', "'/academy/auth/logout'", 'base + path', "'/academy/api/lessons/report-or-evidence/submission'"]);
  assert.match(source, /const API =/); assert.match(source, /request\('checks'/); assert.match(source, /request\('submission'/); assert.match(source, /request\('closing-check'/);
});
test('AC11 migration statements, role boundaries and operator read-only query', async () => {
  const sql = (await read('apps/witnessops-academy-server/migrations/006_academy_lesson_submissions.sql')).replace(/^\s*--.*$/gm, '');
  for (const statement of sql.split(';').map(s => s.trim()).filter(Boolean)) assert.match(statement, /^(?:CREATE TABLE IF NOT EXISTS|REVOKE|GRANT|INSERT INTO academy_schema_migrations)\b/i);
  assert.doesNotMatch(sql, /\b(?:DROP|ALTER|DELETE|TRUNCATE)\b/i);
  assert.deepEqual(sql.match(/GRANT\s+[^;]+/gi), ['GRANT SELECT, INSERT, UPDATE ON public.academy_lesson_submissions TO academy_app']);
  for (const path of await files('apps/witnessops-academy-mcp/src')) assert.doesNotMatch(await read(path), /academy_lesson_submissions/, path);
  const operator = (await read('apps/witnessops-academy-server/db/operator-lesson-submissions.sql')).replace(/^\s*--.*$/gm, ''); assert.match(operator, /BEGIN TRANSACTION READ ONLY/i); assert.doesNotMatch(operator, /\b(?:INSERT|UPDATE|DELETE|GRANT)\b/i);
});
test('AC12 exact copy and protected artifact hashes', async () => {
  assert.ok(html.includes('Quick checks in each section tell you straight away whether an answer matches. Your exercise here is coaching: it is not marked or scored.'));
  assert.ok(html.includes('Quick checks show whether an answer matches; nothing is scored or graded. Your submission and completion date are kept with your account, and only the pilot owner can read them.')); assert.ok(html.includes('No formal award is issued in this pilot.')); assert.doesNotMatch(html, /This page does not mark your answers/);
  for (const [path, expected] of [['workbook/index.html', '1c438fabcbd56c1e5fa5c3581b4ae369bbbf63145b669ea6ec6b2bc767ef2cbc'], ['lessons/reported-versus-saved/index.html', '0e62d3a4f975dddf63cb7da5db52348de34c13ee27f0d4218ce9ab7adae9726d']]) assert.equal(createHash('sha256').update(await readFile(new URL(`${publicDir}/${path}`, root))).digest('hex'), expected);
});
test('O3 denied page distinguishes signed-out and signed-in learners', () => {
  assert.doesNotMatch(invitationPage(null, { denied: true }), /previously saved work/); assert.match(invitationPage(null, { denied: true }), /Sign in with your invited account/); assert.match(invitationPage({ csrf_token: 'test' }, { denied: true }), /previously saved work/);
});
test('Lesson 1 surfaces omit the pilot owner name', async () => {
  const { chatPage } = await import('../src/chat-page.mjs');
  const { lessonById } = await import('../src/lesson-routes.mjs');
  const surfaces = [html, lessonPage(html, null), lessonPage(html, { csrf_token: 'test' }), chatPage({ lesson: lessonById('report-or-evidence') })];
  for (const path of ['apps/witnessops-academy-server/src/lesson-client.js', 'apps/witnessops-academy/public/lesson.mjs', 'apps/witnessops-academy-server/src/lesson-checks.mjs']) surfaces.push(await read(path));
  for (const text of surfaces) assert.doesNotMatch(text, /Karol/);
});

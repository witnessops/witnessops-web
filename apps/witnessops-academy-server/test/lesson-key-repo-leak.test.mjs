import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync, realpathSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLessonKey, normalise } from '../src/lesson-check-key.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const path = process.env.ACADEMY_LESSON1_REAL_KEY_PATH;
test('real key forms do not leak into repository', { skip: !path || !existsSync(path) }, () => {
  const rel = relative(realpathSync(root), realpathSync(path)); assert.ok(rel.startsWith('..') || isAbsolute(rel));
  const key = loadLessonKey(path); assert.ok(key && key.kind === 'real');
  const publicText = normalise(['apps/witnessops-academy/public/lessons/report-or-evidence/index.html', 'apps/witnessops-academy-mcp/curriculum/report-or-evidence.json', 'apps/witnessops-academy-server/src/lesson-checks.mjs'].map(p => readFileSync(resolve(root, p), 'utf8')).join('\n'));
  const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '-z'], { cwd: root }).toString().split('\0').filter(Boolean);
  const texts = files.filter(p => !p.split('/').includes('node_modules')).flatMap(p => { try { const full = resolve(root, p); if (!statSync(full).isFile() || statSync(full).size > 2_000_000) return []; const bytes = readFileSync(full); return bytes.includes(0) ? [] : [[p, normalise(bytes.toString('utf8'))]]; } catch { return []; } });
  let skipped = 0, checked = 0; const forms = [...key.checks.values()].flatMap(set => [...set]).concat([...key.closing]);
  forms.forEach((form, i) => { // Plain-word forms (no digit or separator) are ordinary English and too common to scan meaningfully;
    // the distinctive forms (times, zones, artifact citations) would expose a committed key.
    if (form.length < 4 || publicText.includes(form) || !/[\d·]/.test(form)) { skipped++; return; } checked++; for (const [file, text] of texts) assert.ok(!text.includes(form), `real-key form #${i} found in ${file}`); });
  console.log(`real-key forms checked: ${checked}; skipped: ${skipped}`);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { loadLessonKey, matchCheck, matchClosing, normalise } from '../src/lesson-check-key.mjs';
const path = process.env.ACADEMY_LESSON1_REAL_KEY_PATH;
test('real key forms and synthetic forms are disjoint', { skip: !path || !existsSync(path) }, () => {
  const key = loadLessonKey(path); assert.ok(key && key.kind === 'real');
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  const synthetic = loadLessonKey(new URL('./fixtures/lesson1-key.synthetic.json', import.meta.url));
  const syntheticForms = new Set([...synthetic.checks.values()].flatMap(set => [...set]).concat([...synthetic.closing]));
  for (const [id, forms] of Object.entries(raw.checks)) forms.forEach((form, i) => { assert.ok(matchCheck(key, id, form), `real form #${i} for ${id}`); assert.ok(!syntheticForms.has(normalise(form)), `real form #${i} for ${id}`); });
  raw.closing.forEach((form, i) => { assert.ok(matchClosing(key, form), `real form #${i} for closing`); assert.ok(!syntheticForms.has(normalise(form)), `real form #${i} for closing`); });
  for (const [id, forms] of Object.entries(raw.not_yet || {})) forms.forEach((form, i) => assert.ok(!(id === 'closing' ? matchClosing(key, form) : matchCheck(key, id, form)), `real not-yet form #${i} for ${id}`));
});

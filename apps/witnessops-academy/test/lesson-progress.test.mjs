import assert from 'node:assert/strict';
import test from 'node:test';
import { parseProgress } from '../public/lesson-progress.mjs';
const legacy = { claims: [{ label: 'Evidenced', reason: 'A' }, { label: null }, { label: 'Only claimed', reason: '' }], limit: '' };
test('partial legacy answers resume without requiring completed fields', () => {
  assert.deepEqual(parseProgress(JSON.stringify(legacy)), { schema: 1, attempt: 1, claims: [{ label: 'Evidenced', reason: 'A' }, { label: null, reason: '' }, { label: 'Only claimed', reason: '' }], limit: '', teacherReply: '', history: [] });
});
test('current lesson includes pasted feedback, earlier attempts and exact text', () => {
  const d = { ...legacy, schema: 1, attempt: 2, teacherReply: '<script>data only</script> ą', history: [{ attempt: 1, answer: 'Earlier answer', reply: 'Earlier reply' }] };
  assert.equal(parseProgress(JSON.stringify(d)).teacherReply, d.teacherReply);
  assert.deepEqual(parseProgress(JSON.stringify(d)).history, d.history);
});
test('unknown content and unsupported fields remain raw text rather than losing data', () => {
  for (const d of ['MCP answer', '', 'null', JSON.stringify({ ...legacy, owner_id: 'other' }), JSON.stringify({ ...legacy, schema: 2 }), JSON.stringify({ ...legacy, claims: [] }), JSON.stringify({ ...legacy, attempt: -1 }), JSON.stringify({ ...legacy, limit: 'x'.repeat(1501) }), JSON.stringify({ ...legacy, claims: [{ label: 'wrong' }, {}, {}] }), JSON.stringify({ ...legacy, history: [{ attempt: 2, answer: 'x', reply: 'x' }] })]) assert.equal(parseProgress(d), null);
});
test('multiline legacy reasons require raw-text preservation and explicit replacement', () => {
  for (const reason of ['First\nSecond', 'First\rSecond', 'First\r\nSecond']) {
    const content = JSON.stringify({ ...legacy, claims: [{ label: 'Evidenced', reason }, {}, {}] });
    assert.equal(parseProgress(content), null);
    assert.equal(JSON.parse(content).claims[0].reason, reason);
  }
  const notes = { ...legacy, limit: 'First\nSecond', teacherReply: 'Feedback\r\nMore' };
  assert.equal(parseProgress(JSON.stringify(notes)).limit, notes.limit);
  assert.equal(parseProgress(JSON.stringify(notes)).teacherReply, notes.teacherReply);
});

test('AC6 schema 2 preserves checks and rejects unknown fields', () => {
  const draft = { schema: 2, attempt: 1, claims: Array.from({ length: 3 }, () => ({ label: null, reason: '' })), limit: '', teacherReply: '', history: [], checks: { 're-i-1': { answer_text: 'test', matched: false, attempts: 1, hint_used: true, last_checked_at: null } }, demonstrated: '', revision: '' };
  assert.deepEqual(parseProgress(JSON.stringify(draft)), draft);
  assert.equal(parseProgress(JSON.stringify({ ...draft, completed: true })), null);
  assert.equal(parseProgress(JSON.stringify({ ...draft, checks: { unknown: draft.checks['re-i-1'] } })), null);
  assert.equal(parseProgress(JSON.stringify({ ...draft, checks: { 're-i-1': { ...draft.checks['re-i-1'], answer_text: 'a\nb' } } })), null);
});

test('AC6 schema identity, check constraints and browser schema gate', async () => {
  const { isBrowserDraft } = await import('../../witnessops-academy-server/src/draft-text.mjs');
  const one = { schema: 1, attempt: 1, claims: Array.from({ length: 3 }, () => ({ label: null, reason: '' })), limit: '', teacherReply: '', history: [] };
  assert.deepEqual(parseProgress(JSON.stringify(one)), one);
  const check = { answer_text: 'ok', matched: true, attempts: 1, hint_used: false, last_checked_at: null };
  const two = { ...one, schema: 2, checks: { 're-i-1': check }, demonstrated: 'shown', revision: 'changed' };
  assert.deepEqual(parseProgress(JSON.stringify(two)), two);
  for (const invalid of [{ ...check, answer_text: 'a'.repeat(121) }, { ...check, answer_text: 'a\nb' }, { ...check, extra: true }]) assert.equal(parseProgress(JSON.stringify({ ...two, checks: { 're-i-1': invalid } })), null);
  assert.equal(parseProgress(JSON.stringify({ ...two, checks: { unknown: check } })), null);
  assert.equal(isBrowserDraft(JSON.stringify({ ...two, schema: 3 })), false);
});

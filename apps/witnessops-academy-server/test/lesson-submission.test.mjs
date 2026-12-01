import { loadLessonKey } from '../src/lesson-check-key.mjs';
const lessonKey = loadLessonKey(new URL('./fixtures/lesson1-key.synthetic.json', import.meta.url));
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createLessonCheckHandler } from '../src/lesson-check-http.mjs';
import { accountPage } from '../src/account-page.mjs';
import { parseProgress } from '../../witnessops-academy/public/lesson-progress.mjs';

const draft = () => ({ schema: 2, attempt: 1, claims: Array.from({ length: 3 }, () => ({ label: 'Evidenced', reason: 'record' })), limit: 'scope', teacherReply: '', history: [], checks: {}, demonstrated: 'show', revision: 'changed' });
function fixture() {
  const state = { draft: null, row: null, inserts: [], updates: [], sql: [], changeBeforeUpdate: false }; let body = {};
  const db = { async query(sql, params) {
    state.sql.push(sql);
    if (sql.startsWith('SELECT content')) return { rows: state.draft ? [state.draft] : [] };
    if (sql.startsWith('SELECT submission')) return { rows: state.row ? [state.row] : [] };
    if (sql.startsWith('SELECT completed_at')) return { rows: state.row ? [state.row] : [] };
    if (sql.startsWith('SELECT submitted_at')) return { rows: state.row ? [state.row] : [] };
    if (sql.startsWith('INSERT INTO academy_lesson_submissions')) {
      state.inserts.push(params);
      if (state.row && (state.row.completed_at || state.row.draft_version > params[3])) return { rows: [] };
      state.row = { ...state.row, submission: params[2], draft_version: params[3], lesson_version: params[1], submitted_at: '2026-11-30', closing_satisfied: false, closing_answer: null, closing_attempts: 0, completed_at: null };
      return { rows: [state.row] };
    }
    if (sql.startsWith('UPDATE academy_lesson_submissions')) {
      state.updates.push({ sql, params });
      if (state.changeBeforeUpdate) state.row.draft_version++;
      if (state.row.completed_at || state.row.draft_version !== params[4]) return { rows: [], rowCount: 0 };
      state.row.closing_answer = params[1]; state.row.closing_attempts++;
      state.row.closing_satisfied ||= params[2];
      if (params[2]) state.row.completed_at ||= '2026-11-30';
      return { rows: [state.row] };
    }
    throw Error(`Unexpected SQL: ${sql}`);
  } };
  const handler = createLessonCheckHandler({ lessonKey, db, getSession: async () => ({ identity_id: 'owner', token_hash: 'token' }), hasAccess: async () => true, csrfCheck: () => false, send: (_r, code, data) => ({ code, data }), readBody: async () => JSON.stringify(body), discardAfterResponse: () => {}, log: () => {}, limiter: () => ({ allowed: true }) });
  return { state, async call(route, value, method = 'POST') { body = value; return handler({ method, headers: { 'content-type': 'application/json' } }, {}, route); }, save(d, version = 1) { state.draft = { content: JSON.stringify(d), version }; } };
}
test('AC7 drafts, completeness, frozen fields and version conflicts', async () => {
  const f = fixture(); f.save(draft());
  assert.deepEqual((await f.call('submission', {}, 'GET')).data, { submitted: false }); assert.equal(f.state.inserts.length, 0);
  f.state.draft = null; assert.equal((await f.call('submission', { draft_version: 1 })).data.error, 'draft_changed');
  const incomplete = draft(); incomplete.claims = incomplete.claims.map(() => ({ label: null, reason: '' })); incomplete.limit = incomplete.demonstrated = incomplete.revision = '';
  f.save(incomplete); assert.deepEqual((await f.call('submission', { draft_version: 1 })).data, { error: 'submission_incomplete', fields: ['claim-1', 'reason-1', 'claim-2', 'reason-2', 'claim-3', 'reason-3', 'limit', 'demonstrated', 'revision'] });
  f.save(draft()); assert.equal((await f.call('submission', { draft_version: 2 })).data.error, 'draft_changed');
  assert.equal((await f.call('submission', { draft_version: 1 })).code, 200);
  const frozen = JSON.parse(f.state.inserts.at(-1)[2]); assert.deepEqual(Object.keys(frozen).sort(), ['claims', 'demonstrated', 'limit', 'revision']); assert.doesNotMatch(JSON.stringify(frozen), /\b[a-d]-(supported|observed|reported|next)\b/);
  f.save(draft(), 2); await f.call('submission', { draft_version: 2 }); f.save(draft(), 1); assert.equal((await f.call('submission', { draft_version: 1 })).data.error, 'submission_newer');
});
test('AC8 closing requires submission and establishes completion', async () => {
  const f = fixture(); assert.equal((await f.call('closing-check', { answer: 'A · done' })).data.error, 'submission_required');
  f.save(draft()); await f.call('submission', { draft_version: 1 });
  for (const answer of ['C · none provided', 'report · done', 'B · status']) { const r = await f.call('closing-check', { answer }); assert.equal(r.data.satisfied, false); assert.equal(r.data.completed_at, null); }
  const result = await f.call('closing-check', { answer: 'C · 04:44:44 UTC · finished' }); assert.equal(result.data.satisfied, true); assert.ok(result.data.completed_at);

});
test('L-1 resubmit after completion returns 409 already_completed and changes nothing', async () => {
  const f = fixture(); f.save(draft()); await f.call('submission', { draft_version: 1 }); await f.call('closing-check', { answer: 'C · 04:44:44 UTC · finished' });
  const before = structuredClone(f.state.row); const updates = f.state.updates.length;
  assert.deepEqual(await f.call('submission', { draft_version: 1 }), { code: 409, data: { error: 'already_completed' } });
  assert.deepEqual(f.state.row, before); assert.equal(f.state.updates.length, updates);
  assert.match(f.state.sql.find(s => s.startsWith('INSERT INTO academy_lesson_submissions')).split('DO UPDATE SET')[1], /WHERE[\s\S]*completed_at IS NULL/);
});
test('L-1 closing check after completion returns 409 and keeps closing_answer and closing_attempts', async () => {
  const f = fixture(); f.save(draft()); await f.call('submission', { draft_version: 1 }); await f.call('closing-check', { answer: 'C · 04:44:44 UTC · finished' });
  const before = structuredClone(f.state.row); const updates = f.state.updates.length;
  assert.deepEqual(await f.call('closing-check', { answer: 'C · none provided' }), { code: 409, data: { error: 'already_completed' } });
  assert.deepEqual(f.state.row, before); assert.equal(f.state.updates.length, updates);
});
test('L-1 closing UPDATE is pinned to the evaluated draft_version and returns 409 submission_changed on mismatch', async () => {
  const f = fixture(); f.save(draft()); await f.call('submission', { draft_version: 1 }); f.state.changeBeforeUpdate = true;
  assert.deepEqual(await f.call('closing-check', { answer: 'C · 04:44:44 UTC · finished' }), { code: 409, data: { error: 'submission_changed' } });
  const update = f.state.updates.at(-1); assert.match(update.sql, /draft_version=\$5/); assert.match(update.sql, /completed_at IS NULL/); assert.equal(update.params[4], 1); assert.equal(f.state.row.closing_attempts, 0);
});
test('AC9 draft cannot claim completion or write submissions', async () => {
  const d = draft(); d.checks = { 're-i-1': { answer_text: 'x', matched: true, attempts: 1, hint_used: false, last_checked_at: null } };
  for (const field of ['completed', 'satisfied']) assert.equal(parseProgress(JSON.stringify({ ...d, [field]: true })), null);
  const source = await readFile(new URL('../src/server.mjs', import.meta.url), 'utf8'); const branch = source.slice(source.indexOf('const draftLesson ='), source.indexOf('const lesson = lessonByRoute(p)'));
  assert.match(branch, /req.method === 'PUT'/); assert.doesNotMatch(branch, /academy_lesson_submissions/);
});
test('AC11 account completion is rendered only when completed_at exists', () => {
  assert.doesNotMatch(accountPage({ csrf_token: 'test' }, { admitted: true, completion: { submitted: true } }), /id="lesson-completion"/);
  assert.match(accountPage({ csrf_token: 'test' }, { admitted: true, completion: { completed_at: '2026-11-30T00:00:00Z' } }), /Lesson 1 complete · <time datetime="2026-11-30T00:00:00.000Z">2026-11-30 UTC/);
});

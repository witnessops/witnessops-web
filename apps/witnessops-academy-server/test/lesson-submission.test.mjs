import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createLessonCheckHandler } from '../src/lesson-check-http.mjs';
import { accountPage } from '../src/account-page.mjs';
import { parseProgress } from '../../witnessops-academy/public/lesson-progress.mjs';

const draft = () => ({ schema: 2, attempt: 1, claims: Array.from({ length: 3 }, () => ({ label: 'Evidenced', reason: 'record' })), limit: 'scope', teacherReply: '', history: [], checks: {}, demonstrated: 'show', revision: 'changed' });
function fixture() {
  const state = { draft: null, row: null, inserts: [], sql: [] }; let body = {};
  const db = { async query(sql, params) {
    state.sql.push(sql);
    if (sql.startsWith('SELECT content')) return { rows: state.draft ? [state.draft] : [] };
    if (sql.startsWith('SELECT submission')) return { rows: state.row ? [state.row] : [] };
    if (sql.startsWith('SELECT submitted_at')) return { rows: state.row ? [state.row] : [] };
    if (sql.startsWith('INSERT INTO academy_lesson_submissions')) {
      state.inserts.push(params);
      if (state.row && state.row.draft_version > params[3]) return { rows: [] };
      state.row = { ...state.row, submission: params[2], draft_version: params[3], lesson_version: params[1], submitted_at: '2026-11-30', closing_satisfied: false, completed_at: state.row?.completed_at ?? null };
      return { rows: [state.row] };
    }
    if (sql.startsWith('UPDATE academy_lesson_submissions')) {
      state.row.closing_satisfied ||= params[2];
      if (params[2]) state.row.completed_at ||= '2026-11-30';
      return { rows: [state.row] };
    }
    throw Error(`Unexpected SQL: ${sql}`);
  } };
  const handler = createLessonCheckHandler({ db, getSession: async () => ({ identity_id: 'owner', token_hash: 'token' }), hasAccess: async () => true, csrfCheck: () => false, send: (_r, code, data) => ({ code, data }), readBody: async () => JSON.stringify(body), discardAfterResponse: () => {}, log: () => {}, limiter: () => ({ allowed: true }) });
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
test('AC8 closing requires submission and completion survives resubmission', async () => {
  const f = fixture(); assert.equal((await f.call('closing-check', { answer: 'A · done' })).data.error, 'submission_required');
  f.save(draft()); await f.call('submission', { draft_version: 1 });
  for (const answer of ['C · none provided', 'report · done', 'B · status']) { const r = await f.call('closing-check', { answer }); assert.equal(r.data.satisfied, false); assert.equal(r.data.completed_at, null); }
  const result = await f.call('closing-check', { answer: 'A · done 02:07:51 UTC' }); assert.equal(result.data.satisfied, true); assert.ok(result.data.completed_at);
  await f.call('submission', { draft_version: 1 }); assert.equal(f.state.row.completed_at, result.data.completed_at);
  assert.doesNotMatch(f.state.sql.find(s => s.startsWith('INSERT INTO academy_lesson_submissions')).split('DO UPDATE SET')[1], /\bcompleted_at\s*=/);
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

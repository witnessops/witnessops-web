import { loadLessonKey } from '../src/lesson-check-key.mjs';
const lessonKey = loadLessonKey(new URL('./fixtures/lesson1-key.synthetic.json', import.meta.url));
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { lessonPage } from '../src/lesson-page.mjs';
import { createLessonCheckHandler } from '../src/lesson-check-http.mjs';
import { createCheckRateLimit } from '../src/check-rate-limit.mjs';

const html = await readFile(new URL('../../witnessops-academy/public/lessons/report-or-evidence/index.html', import.meta.url), 'utf8');
test('AC1 AC2 AC5 worksheet renders checks with formats and one hint', () => {
  const page = lessonPage(html, { csrf_token: 'test' });
  assert.doesNotMatch(page, /data-check-section="IV"/);
  for (const [section, count] of [['I', 4], ['II', 3], ['III', 3]]) {
    const block = page.match(new RegExp(`<section class="lesson-checks"[^>]*data-check-section="${section}"[^>]*>(.*?)</section>`, 's'))[1];
    assert.equal((block.match(/data-check-id=/g) || []).length, count);
    assert.equal((block.match(/class="check-hint"/g) || []).length, count);
    for (const question of block.split('<div class="check"').slice(1)) assert.ok(question.indexOf('class="check-format"') < question.search(/<(?:input|select)\b/));
  }
});
test('AC3 AC4 checks return booleans and rate-limit without logging answers', async () => {
  const logs = []; let answer = '';
  const handler = createLessonCheckHandler({ lessonKey, db: {}, getSession: async () => ({ identity_id: 'id', token_hash: 'token' }), hasAccess: async () => true, csrfCheck: () => false, send: (_r, code, body) => ({ code, body }), readBody: async () => JSON.stringify({ question_id: 're-i-1', answer }), discardAfterResponse: () => {}, log: x => logs.push(x), limiter: createCheckRateLimit() });
  const req = { method: 'POST', headers: { 'content-type': 'application/json' } };
  answer = '  EVIDENCED  '; assert.deepEqual((await handler(req, {}, 'checks')).body, { question_id: 're-i-1', matched: true });
  answer = 'wrong'; assert.equal((await handler(req, {}, 'checks')).body.matched, false);
  for (let i = 2; i < 30; i++) await handler(req, {}, 'checks');
  assert.equal((await handler(req, {}, 'checks')).code, 429);
  assert.ok(!JSON.stringify(logs).includes('wrong'));
});
test('AC11 migration grants only the application role and operator query is read-only', async () => {
  const migration = await readFile(new URL('../migrations/006_academy_lesson_submissions.sql', import.meta.url), 'utf8');
  const sql = migration.replace(/^--.*$/gm, '');
  assert.doesNotMatch(sql, /\b(?:DROP|ALTER|DELETE|TRUNCATE)\b/i);
  assert.deepEqual(sql.match(/GRANT\s+[^;]+/gi), ['GRANT SELECT, INSERT, UPDATE ON public.academy_lesson_submissions TO academy_app']);
  const operator = (await readFile(new URL('../db/operator-lesson-submissions.sql', import.meta.url), 'utf8')).replace(/^--.*$/gm, '');
  assert.match(operator, /READ ONLY/i); assert.doesNotMatch(operator, /\b(?:INSERT|UPDATE|DELETE|GRANT)\b/i);
});

test('synthetic key exact matching and normalisation', async () => {
  const { matchCheck, matchClosing, limitPresent } = await import('../src/lesson-check-key.mjs');
  const fixture = JSON.parse(await readFile(new URL('./fixtures/lesson1-key.synthetic.json', import.meta.url), 'utf8'));
  for (const [id, values] of Object.entries(fixture.checks)) for (const value of values) { assert.ok(matchCheck(lessonKey, id, value)); assert.ok(!matchCheck(lessonKey, id, value + ' extra')); }
  for (const value of fixture.closing) assert.ok(matchClosing(lessonKey, value));
  for (const [id, values] of Object.entries(fixture.not_yet)) for (const value of values) assert.ok(!(id === 'closing' ? matchClosing(lessonKey, value) : matchCheck(lessonKey, id, value)));
  assert.ok(matchCheck(lessonKey, 're-ii-2', '09:30 | utc+3'));
  assert.ok(matchCheck(lessonKey, 're-iii-1', 'c|04:44:44   utc'));
  assert.ok(!limitPresent({ limit: ' ' }));
});

test('AC12 protected artifacts retain baseline hashes and copy', async () => {
  const { createHash } = await import('node:crypto');
  for (const [path, hash] of [['workbook/index.html', '8e32dfdcdb49815d1610ff84a51165d37a292a02491f4784cb259a997d6ae5ac'], ['lessons/reported-versus-saved/index.html', '2aebe87f73bdd1281994bf5fbac38bb7c476a9c9b5062bd19b7c4b1a95c1a6dd']]) {
    const bytes = await readFile(new URL(`../../witnessops-academy/public/${path}`, import.meta.url));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), hash);
  }
  assert.match(html, /Quick checks in each section tell you straight away/);
  assert.match(html, /Coaching, not assessment/);
  assert.doesNotMatch(html, /This page does not mark your answers/);
});

test('AC4 rejects missing authority, invalid requests and rate excess', async () => {
  let session = null, access = true, body = {}, now = 0;
  const handler = createLessonCheckHandler({ lessonKey, db: {}, getSession: async () => session, hasAccess: async () => access, csrfCheck: () => false, send: (_r, code, data) => ({ code, data }), readBody: async () => JSON.stringify(body), discardAfterResponse: () => {}, log: () => {}, limiter: createCheckRateLimit({ now: () => now }) });
  const req = { method: 'POST', headers: { 'content-type': 'application/json' } };
  assert.equal((await handler(req, {}, 'checks')).code, 401);
  session = { identity_id: 'id', token_hash: 't' }; access = false;
  assert.equal((await handler(req, {}, 'checks')).code, 403); access = true;
  req.method = 'PUT'; assert.equal((await handler(req, {}, 'checks')).code, 405); req.method = 'POST';
  req.headers['content-type'] = 'text/plain'; assert.equal((await handler(req, {}, 'checks')).code, 415); req.headers['content-type'] = 'application/json';
  body = { question_id: 'unknown', answer: 'x' }; assert.equal((await handler(req, {}, 'checks')).data.error, 'unknown_question');
  body = { question_id: 're-i-1', answer: 'x', extra: 1 }; assert.equal((await handler(req, {}, 'checks')).data.error, 'unexpected_fields');
  body = { question_id: 're-i-1', answer: 'x'.repeat(121) }; assert.equal((await handler(req, {}, 'checks')).code, 400);
  body.answer = 'x'; for (let i = 0; i < 30; i++) assert.equal((await handler(req, {}, 'checks')).code, 200);
  assert.equal((await handler(req, {}, 'checks')).code, 429); now = 60000; assert.equal((await handler(req, {}, 'checks')).code, 200);
});

test('AC1 Lesson 2 has no checks or submission', async () => {
  const { lessonById } = await import('../src/lesson-routes.mjs');
  const source = await readFile(new URL('../../witnessops-academy/public/lessons/same-scope/index.html', import.meta.url), 'utf8');
  const page = lessonPage(source, { csrf_token: 'test' }, lessonById('same-scope'));
  assert.doesNotMatch(page, /data-check-id=|id="lesson-submission"/);
});
test('AC3 twenty responses and logs do not disclose submitted text', async () => {
  const logs = []; let answer = '';
  const handler = createLessonCheckHandler({ lessonKey, db: {}, getSession: async () => ({ identity_id: 'id', token_hash: 'token' }), hasAccess: async () => true, csrfCheck: () => false, send: (_r, code, body) => ({ code, body }), readBody: async () => JSON.stringify({ question_id: 're-iii-1', answer }), discardAfterResponse: () => {}, log: x => logs.push(x), limiter: createCheckRateLimit() });
  const req = { method: 'POST', headers: { 'content-type': 'application/json' } };
  for (let i = 0; i < 20; i++) { answer = i === 0 ? 'c | 04:44:44 utc' : `wrong-private-${i}`; const r = await handler(req, {}, 'checks'); assert.deepEqual(Object.keys(r.body).sort(), ['matched', 'question_id']); assert.equal(r.body.matched, i === 0); assert.ok(!JSON.stringify(r.body).includes(answer)); assert.ok(!JSON.stringify(logs.at(-1)).includes(answer)); }
  assert.equal(logs.length, 20);
});
test('AC4 rate limiter expires windows and bounds stored entries', () => {
  let now = 0; const limit = createCheckRateLimit({ now: () => now, maxEntries: 2 });
  for (let i = 0; i < 30; i++) assert.equal(limit('a', 'q').allowed, true);
  assert.equal(limit('a', 'q').allowed, false); now = 60000; assert.equal(limit('a', 'q').allowed, true);
  limit('b', 'q'); limit('c', 'q'); for (let i = 0; i < 30; i++) assert.equal(limit('a', 'q').allowed, true); assert.equal(limit('a', 'q').allowed, false);
});

test('invalid or missing key fails closed without database writes', async () => {
  const { parseLessonKey, normalise } = await import('../src/lesson-check-key.mjs');
  const raw = JSON.parse(await readFile(new URL('./fixtures/lesson1-key.synthetic.json', import.meta.url), 'utf8'));
  assert.equal(loadLessonKey(), null); assert.equal(loadLessonKey('/nonexistent/lesson-key'), null);
  for (const bad of ['{', JSON.stringify({ ...raw, lesson_version: 'wrong' }), JSON.stringify({ ...raw, extra: true }), JSON.stringify({ ...raw, checks: {} })]) assert.equal(parseLessonKey(bad), null);
  const minus = structuredClone(raw); minus.checks['re-ii-2'] = ['09:30 · UTC-6'];
  const key = parseLessonKey(minus); assert.ok(key.checks.get('re-ii-2').has(normalise('09:30 | UTC−6'))); assert.ok(!key.checks.get('re-ii-2').has(normalise('09:30 | UTC+6')));
  let body; let writes = 0;
  const handler = createLessonCheckHandler({ lessonKey: null, db: { query: async () => { writes++; throw Error(); } }, getSession: async () => ({ identity_id: 'id', token_hash: 'token' }), hasAccess: async () => true, csrfCheck: () => false, send: (_r, code, data) => ({ code, data }), readBody: async () => JSON.stringify(body), discardAfterResponse: () => {}, log: () => {}, limiter: () => ({ allowed: true }) });
  const req = { method: 'POST', headers: { 'content-type': 'application/json' } };
  for (const [route, value] of [['checks', { question_id: 're-i-1', answer: 'x' }], ['closing-check', { answer: 'x' }]]) { body = value; assert.deepEqual(await handler(req, {}, route), { code: 503, data: { error: 'checks_unavailable' } }); }
  assert.equal(writes, 0);
});

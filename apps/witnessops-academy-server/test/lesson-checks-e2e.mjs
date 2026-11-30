// Disposable CI acceptance for the Lesson 1 worksheet.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, expect } from '@playwright/test';
import pg from 'pg';
import { env, secret, int } from '../src/env.mjs';
import { normalise } from '../src/lesson-check-key.mjs';
import { uiShots } from './ui-shots.mjs';

if (process.env.ACADEMY_E2E !== '1') {
  console.log('Lesson checks acceptance skipped; requires ACADEMY_E2E=1 and disposable services.');
  process.exit(0);
}
const APP = env('ACADEMY_TEST_APP_URL', env('ACADEMY_PUBLIC_ORIGIN'));
const BASE = '/academy/api/lessons/report-or-evidence';
const WORKSHEET = '/academy/learn/report-or-evidence?format=worksheet';
const EV = env('ACADEMY_TEST_EVIDENCE_DIR');
const UI = join(EV, 'ui');
mkdirSync(EV, { recursive: true });
mkdirSync(join(EV, 'screens'), { recursive: true });
const users = [[env('TEST_LEARNER_A_USERNAME'), secret('TEST_LEARNER_A_PASSWORD')], [env('TEST_LEARNER_B_USERNAME'), secret('TEST_LEARNER_B_PASSWORD')]];
const db = new pg.Client({ host: env('ACADEMY_DB_HOST'), port: int('ACADEMY_DB_PORT', 5432), database: env('ACADEMY_DB_NAME'), user: env('ACADEMY_TEST_PGADMIN_USER', 'postgres'), password: secret('ACADEMY_TEST_PGADMIN_PASSWORD') });
const results = [];
let browser, stage = 'startup';
const pass = (id, name) => { results.push({ id, name, result: 'PASS' }); console.log(`PASS L1 ${id} ${name}`); };
const fixture = JSON.parse(readFileSync(new URL('./fixtures/lesson1-key.synthetic.json', import.meta.url), 'utf8'));
const keys = [...Object.values(fixture.checks).flat(), ...fixture.closing].map(normalise).filter(x => x.includes(' · '));
function noKeys(text) { const value = normalise(text); for (const key of keys) assert.ok(!value.includes(key), 'answer key exposed'); }
const keyCheck = async l => { noKeys(await l.innerText()); for (const v of await l.evaluate(el => [...(el.matches('input,textarea,select') ? [el] : []), ...el.querySelectorAll('input,textarea,select')].map(x => x.value))) noKeys(v); };
async function shot(page, locator, name) {
  for (const [label, width] of [['desktop', 1280], ['mobile', 390]]) {
    await page.setViewportSize({ width, height: 900 });
    await locator.scrollIntoViewIfNeeded();
    noKeys(await locator.innerText());
    await locator.screenshot({ path: join(EV, 'screens', `${name}-${label}-${width}.png`) });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
}
async function login(index, observe) {
  const context = await browser.newContext();
  const page = await context.newPage();
  if (observe) observe(page);
  await page.goto(APP + '/lessons/report-or-evidence/');
  await page.locator('#sign-in').click();
  await page.locator('#username').fill(users[index][0]);
  await page.locator('#password').fill(users[index][1]);
  await page.locator('#kc-login').click();
  await expect(page).toHaveURL(APP + '/academy/learn/report-or-evidence');
  await page.goto(APP + WORKSHEET);
  await expect(page.locator('#progress-status')).toContainText(/loaded|No saved work/);
  const cookie = (await context.cookies()).find(c => c.name.endsWith('academy_sid'));
  const owner = (await db.query('SELECT identity_id FROM academy_sessions WHERE token_hash=$1', [crypto.createHash('sha256').update(cookie.value).digest('hex')])).rows[0].identity_id;
  return { context, page, owner };
}
async function save(page) { await page.locator('#save-progress').click(); await expect(page.locator('#progress-status')).toContainText('Saved (v'); }
async function draft(page) { const r = await page.request.get(APP + BASE + '/draft'); assert.equal(r.status(), 200); return r.json(); }
async function post(page, path, body) {
  return page.evaluate(async ({ path, body }) => {
    const csrf = JSON.parse(document.querySelector('#academy-csrf').textContent);
    const r = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify(body) });
    return { status: r.status, body: await r.json() };
  }, { path: BASE + path, body });
}
try {
  await db.connect();
  browser = await chromium.launch({ headless: true, ...(process.env.ACADEMY_TEST_BROWSER_EXECUTABLE ? { executablePath: process.env.ACADEMY_TEST_BROWSER_EXECUTABLE } : {}) });
  const scripts = [], consoleMessages = [], pending = [];
  const a = await login(0, page => {
    page.on('console', message => consoleMessages.push(message.text()));
    page.on('response', response => { if (response.request().resourceType() === 'script') pending.push(response.text().then(text => scripts.push(text)).catch(() => {})); });
  });
  stage = 'AC1';
  for (const [section, count] of [['I', 4], ['II', 3], ['III', 3], ['IV', 0]]) await expect(a.page.locator(`[data-check-section="${section}"] [data-check-id]`)).toHaveCount(count);
  await expect(a.page.locator('[data-check-id]')).toHaveCount(10);
  const lesson2 = await a.context.newPage(); await lesson2.goto(APP + '/academy/learn/same-scope?format=worksheet');
  await expect(lesson2.locator('[data-check-id]')).toHaveCount(0); await lesson2.close();
  pass('AC1', 'worksheet section counts and Lesson 2 boundary');
  stage = 'AC2';
  await Promise.all(pending); noKeys(await a.page.content()); scripts.forEach(noKeys); consoleMessages.forEach(noKeys);
  const check = a.page.locator('[data-check-id="re-iii-1"]');
  await check.locator('input').fill('  c · 04:44:44 utc ');
  await check.locator('.check-button').click();
  await expect(check.locator('.check-result')).toHaveText('Matches', { timeout: 1000 });
  pass('AC2', 'normalised answer matches promptly');
  stage = 'AC3';
  await check.locator('input').fill('C · 04:44:44'); await check.locator('.check-button').click();
  await expect(check.locator('.check-result')).toHaveText('Not yet: look again, or open the hint.');
  await shot(a.page, check, 'c-not-yet');
  await uiShots(a.page, UI, 'ws-not-yet', { locator: check, check: keyCheck });
  pass('AC3', 'missing zone does not match');
  stage = 'AC4';
  const anonymous = await browser.newContext();
  for (const path of ['/', '/lessons/report-or-evidence/', '/workbook/', '/lesson-state.mjs', '/lesson.mjs', '/lesson-progress.mjs', '/academy/static/lesson.js', WORKSHEET]) {
    const response = await anonymous.request.get(APP + path); assert.equal(response.status(), 200); noKeys(await response.text());
  }
  const home = await anonymous.newPage(); await home.goto(APP + '/'); await uiShots(home, UI, 'academy-home', { check: keyCheck }); await home.close();
  assert.equal((await anonymous.request.post(APP + BASE + '/checks', { data: { question_id: 're-i-1', answer: 'x' } })).status(), 401);
  pass('AC4', 'signed-out surfaces do not expose keys and checks require a session');
  stage = 'AC5';
  await check.locator('details.check-hint summary').click(); await shot(a.page, a.page.locator('[data-check-section="III"]'), 'a-section-hint');
  await uiShots(a.page, UI, 'ws-section-iii-hints-select', { locator: a.page.locator('[data-check-section="III"]'), check: keyCheck });
  await save(a.page);
  assert.equal(JSON.parse((await draft(a.page)).content).checks['re-iii-1'].hint_used, true);
  pass('AC5', 'hint use is saved');
  stage = 'AC6';
  const second = a.page.locator('[data-check-id="re-iii-2"]');
  await second.locator('input').fill('7'); await second.locator('.check-button').click(); await expect(second.locator('.check-result')).toHaveText('Matches');
  await shot(a.page, second, 'b-matches');
  await uiShots(a.page, UI, 'ws-matches', { locator: second, check: keyCheck });
  await a.page.locator('#reflection-demonstrated').fill('Synthetic demonstration'); await a.page.locator('#reflection-revision').fill('Synthetic revision'); await save(a.page);
  await a.page.reload(); await expect(a.page.locator('#progress-status')).toContainText('loaded');
  await expect(check.locator('input')).toHaveValue('C · 04:44:44'); await expect(second.locator('input')).toHaveValue('7');
  await expect(a.page.locator('#reflection-demonstrated')).toHaveValue('Synthetic demonstration'); await expect(a.page.locator('#reflection-revision')).toHaveValue('Synthetic revision');
  let content = JSON.parse((await draft(a.page)).content); assert.equal(content.schema, 2); assert.equal(content.checks['re-iii-1'].hint_used, true); assert.equal(content.checks['re-iii-2'].matched, true);
  pass('AC6', 'checks, hint and reflections survive reload in schema 2');
  stage = 'AC7';
  assert.deepEqual(await (await a.page.request.get(APP + BASE + '/submission')).json(), { submitted: false });
  assert.equal((await db.query('SELECT 1 FROM academy_lesson_submissions WHERE owner_id=$1', [a.owner])).rowCount, 0);
  for (const [i, label] of [[1, 'Evidenced'], [2, 'Contradicted'], [3, 'Only claimed']]) { await a.page.locator(`[name="claim-${i}"][value="${label}"]`).check(); await a.page.locator(`#reason-${i}`).fill(`Synthetic reason ${i}`); }
  await a.page.locator('#honest-limit').fill('Synthetic limit'); await a.page.locator('#reflection-revision').fill(''); await save(a.page);
  await a.page.locator('#submit-lesson').click(); await expect(a.page.locator('#submission-status')).toContainText('Not submitted:');
  await a.page.locator('#reflection-revision').fill('Synthetic revision'); await save(a.page);
  await shot(a.page, a.page.locator('#lesson-submission'), 'd-reflections-submit');
  a.page.once('dialog', d => d.accept()); await a.page.locator('#submit-lesson').click(); await expect(a.page.locator('#submission-status')).toContainText('Submitted.');
  await uiShots(a.page, UI, 'ws-post-submit', { locator: a.page.locator('#lesson-submission'), check: keyCheck });
  let rows = (await db.query('SELECT submission, completed_at FROM academy_lesson_submissions WHERE owner_id=$1', [a.owner])).rows;
  assert.equal(rows.length, 1); assert.deepEqual(Object.keys(JSON.parse(rows[0].submission)).sort(), ['claims', 'demonstrated', 'limit', 'revision']);
  pass('AC7', 'only complete saved work is submitted with the restricted projection');
  stage = 'AC8';
  await a.page.locator('#closing-answer').fill('B · none provided'); await a.page.locator('#closing-button').click(); await expect(a.page.locator('#closing-result')).toContainText('Not yet');
  assert.equal((await db.query('SELECT completed_at FROM academy_lesson_submissions WHERE owner_id=$1', [a.owner])).rows[0].completed_at, null);
  await a.page.locator('#closing-answer').fill('C · 04:44:44 UTC · finished'); await a.page.locator('#closing-button').click(); await expect(a.page.locator('#closing-result')).toHaveText('Matches');
  assert.ok((await db.query('SELECT completed_at FROM academy_lesson_submissions WHERE owner_id=$1', [a.owner])).rows[0].completed_at);
  const before = (await db.query('SELECT closing_answer, closing_attempts, completed_at FROM academy_lesson_submissions WHERE owner_id=$1', [a.owner])).rows[0];
  assert.deepEqual(await post(a.page, '/submission', { draft_version: (await draft(a.page)).version }), { status: 409, body: { error: 'already_completed' } });
  assert.deepEqual(await post(a.page, '/closing-check', { answer: 'B · none provided' }), { status: 409, body: { error: 'already_completed' } });
  assert.deepEqual((await db.query('SELECT closing_answer, closing_attempts, completed_at FROM academy_lesson_submissions WHERE owner_id=$1', [a.owner])).rows[0], before);
  await a.page.reload(); await expect(a.page.locator('#lesson-completion')).toContainText('Lesson 1 complete');
  const submittedButton = a.page.locator('#submit-lesson');
  await expect(submittedButton).toBeDisabled(); await expect(submittedButton).toHaveAttribute('aria-disabled', 'true'); await expect(submittedButton).toHaveText('Lesson 1 submitted');
  assert.equal(await submittedButton.evaluate(el => getComputedStyle(el).backgroundColor), 'rgba(0, 0, 0, 0)'); assert.equal(await submittedButton.evaluate(el => getComputedStyle(el).cursor), 'not-allowed');
  await a.page.setViewportSize({ width: 390, height: 900 }); assert.ok(await a.page.evaluate(() => document.documentElement.scrollWidth <= 390)); await a.page.setViewportSize({ width: 1280, height: 720 });
  await uiShots(a.page, UI, 'ws-completed', { locator: a.page.locator('#lesson-submission'), check: keyCheck });
  const account = await a.context.newPage(); await account.goto(APP + '/academy/account'); await expect(account.locator('body')).toContainText('Lesson 1 complete'); await shot(account, account.locator('body'), 'e-account-completion'); await uiShots(account, UI, 'account-completed', { check: keyCheck }); await account.close();
  const chat = await a.context.newPage(); await chat.goto(APP + '/academy/learn/report-or-evidence'); await chat.waitForLoadState('load'); await chat.waitForTimeout(500); await uiShots(chat, UI, 'lesson1-chat', { check: keyCheck }); await chat.close();
  pass('AC8', 'closing check establishes completion on worksheet and account');
  stage = 'AC9';
  const b = await login(1); const bDraft = await draft(b.page); content = JSON.parse(bDraft.content); content.completed = true; content.satisfied = true; content.matched = true;
  const forged = await b.page.evaluate(async ({ path, content, version, id }) => { const csrf = JSON.parse(document.querySelector('#academy-csrf').textContent); const r = await fetch(path, { method: 'PUT', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify({ content: JSON.stringify(content), expected_version: version, save_request_id: id }) }); return r.status; }, { path: BASE + '/draft', content, version: bDraft.version, id: crypto.randomUUID() });
  assert.equal(forged, 200); assert.equal((await db.query('SELECT 1 FROM academy_lesson_submissions WHERE owner_id=$1 AND completed_at IS NOT NULL', [b.owner])).rowCount, 0);
  pass('AC9', 'forged draft flags cannot create completion');
  stage = 'AC10';
  const requests = []; a.page.on('request', request => requests.push(request.url()));
  await a.page.locator('#share-community').check(); await expect(a.page.locator('#share-text')).toBeVisible(); await a.page.waitForTimeout(300);
  assert.equal(requests.filter(url => url.includes('/academy/api/') || /community/i.test(new URL(url).hostname)).length, 0);
  pass('AC10', 'community sharing produces copyable text without requests');
  stage = 'AC11';
  for (const suffix of ['', '?owner_id=' + a.owner]) { const r = await b.page.request.get(APP + BASE + '/submission' + suffix); assert.equal(r.status(), 200); assert.deepEqual(await r.json(), { submitted: false }); }
  const grants = (await db.query("SELECT grantee, privilege_type FROM information_schema.role_table_grants WHERE table_schema='public' AND table_name='academy_lesson_submissions' AND grantee IN ('academy_app','academy_mcp','academy_mcp_business','PUBLIC') ORDER BY grantee, privilege_type")).rows;
  assert.deepEqual(grants.map(r => [r.grantee, r.privilege_type]), [['academy_app', 'INSERT'], ['academy_app', 'SELECT'], ['academy_app', 'UPDATE']]);
  for (const role of ['academy_mcp', 'academy_mcp_business']) for (const privilege of ['SELECT', 'INSERT', 'UPDATE', 'DELETE']) assert.equal((await db.query("SELECT has_table_privilege($1, 'public.academy_lesson_submissions', $2) AS allowed", [role, privilege])).rows[0].allowed, false);
  pass('AC11', 'submission isolation and database grants');
  stage = 'AC12';
  a.page.once('dialog', d => d.accept()); await a.page.locator('#sign-out').click(); await expect(a.page.locator('#progress-status')).toContainText('Signed out');
  await expect(a.page.locator('.check-result').filter({ hasText: /Matches|Not yet/ })).toHaveCount(0); await expect(a.page.locator('#lesson-completion')).toBeHidden(); await expect(a.page.locator('#submission-status')).toBeEmpty();
  assert.equal((await post(a.page, '/checks', { question_id: 're-i-1', answer: 'x' })).status, 401);
  const fresh = await anonymous.newPage(); await fresh.goto(APP + WORKSHEET); await expect(fresh.locator('#lesson-completion')).toBeHidden(); await expect(fresh.locator('#submission-status')).toBeEmpty(); await expect(fresh.locator('.check-result').filter({ hasText: /Matches|Not yet/ })).toHaveCount(0);
  await Promise.all(pending); scripts.forEach(noKeys); consoleMessages.forEach(noKeys);
  pass('AC12', 'logout and a private context expose no saved results');
  await anonymous.close();
} catch (error) {
  results.push({ id: stage, result: 'FAIL' }); console.error(`FAIL L1 ${stage}: ${String(error.message).replace(/https?:\/\/[^\s]+/g, '[URL]').slice(0, 500)}`); process.exitCode = 1;
} finally {
  if (browser) await browser.close(); await db.end();
  writeFileSync(join(EV, 'lesson-checks-results.json'), JSON.stringify({ results, scope: 'disposable synthetic environment' }, null, 2));
}
console.log(`RESULT L1 ${results.filter(r => r.result === 'PASS').length}/12 PASS`);
if (results.filter(r => r.result === 'PASS').length !== 12) process.exitCode = 1;

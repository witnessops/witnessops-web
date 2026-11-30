import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { parseProgress } from '../../witnessops-academy/public/lesson-progress.mjs';
import { buildAnswer } from '../../witnessops-academy/public/lesson-state.mjs';

const source = readFileSync(new URL('../src/lesson-client.js', import.meta.url), 'utf8')
  .replace(/^import .*;\n/gm, '');
const saved = { claims: [{ label: 'Evidenced', reason: 'Previous learner text' }, {}, {}], limit: '' };
const response = (status, body) => ({ status, ok: status >= 200 && status < 300, json: async () => body });
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function element() {
  const listeners = new Map();
  return { value: '', textContent: '', disabled: false, hidden: false, dataset: {},
    addEventListener(name, fn) { listeners.set(name, [...(listeners.get(name) || []), fn]); },
    fire(name, event = {}) { const results = (listeners.get(name) || []).map(fn => fn(event)); return results.length > 1 ? Promise.all(results) : results[0]; },
    dispatchEvent(event) { return this.fire(event.type, event); },
    setAttribute(name, value) { this[name] = value; }, removeAttribute(name) { delete this[name]; },
    replaceChildren() { this.textContent = ''; }, append(...children) { this.textContent += children.map(child => typeof child === 'string' ? child : child.textContent).join(''); } };
}
function lesson({ lessonId = 'report-or-evidence', draft = () => response(200, { version: 1, content: JSON.stringify(saved) }),
  logout = () => response(200, { idp_logout: 'complete' }),
  put = () => response(200, { version: 2 }) } = {}) {
  const nodes = new Map(['lesson-form', 'progress-status', 'save-progress', 'sign-out', 'sign-in',
    'retry-load', 'other-draft', 'saved-text', 'academy-csrf', 'teacher-reply', 'start-retry',
    'replace-draft', 'reason-1', 'submission-status'].map(id => ['#' + id, element()]));
  const get = id => nodes.get('#' + id);
  get('lesson-form').dataset.draftApi = `/academy/api/lessons/${lessonId}/draft`;
  const calls = [];
  get('academy-csrf').textContent = JSON.stringify('synthetic-csrf');
  get('sign-in').hidden = get('other-draft').hidden = true;
  const window = element();
  const fields = [get('reason-1'), get('teacher-reply'), get('start-retry')];
  const context = { document: { querySelector: key => nodes.get(key), querySelectorAll: () => fields },
    window, TextEncoder, crypto: { randomUUID: () => 'synthetic-save-request' }, confirm: () => true,
    location: { reload() {} }, parseProgress,
    collectProgress: () => ({ ...saved, claims: [{ ...saved.claims[0], reason: get('reason-1').value }, {}, {}] }),
    restoreProgress: progress => { get('reason-1').value = progress.claims[0].reason; },
    clearPageState: () => { fields.forEach(field => { field.value = ''; }); },
    fetch: (url, options = {}) => {
      calls.push({ url, method: options.method || 'GET' });
      return url.endsWith('/logout') ? logout() : options.method === 'PUT' ? put() : draft();
    } };
  const boot = vm.runInNewContext('(async () => {\n' + source + '\n})()', context);
  return { get, window, boot, calls };
}
function cleared(page, expectedStatus) {
  assert.equal(page.get('reason-1').value, '');
  assert.equal(page.get('saved-text').value, '');
  assert.equal(page.get('reason-1').disabled, true);
  assert.equal(page.get('save-progress').hidden, true);
  assert.equal(page.get('sign-in').hidden, false);
  assert.equal(page.get('progress-status').textContent, expectedStatus);
}
for (const end of ['logout', 'pagehide']) {
  for (const outcome of ['saved', 'no-draft', 'failure']) {
    test(`late ${outcome} response cannot update the page after ${end}`, async () => {
      const pending = deferred();
      const page = lesson({ draft: () => pending.promise });
      if (end === 'logout') await page.get('sign-out').fire('click');
      else page.window.fire('pagehide');
      const status = page.get('progress-status').textContent;
      const reply = outcome === 'saved' ? response(200, { version: 1, content: JSON.stringify(saved) })
        : outcome === 'no-draft' ? response(404, { error: 'no_draft' }) : response(503, { error: 'unavailable' });
      pending.resolve(reply);
      await page.boot;
      cleared(page, status);
      assert.equal(page.get('retry-load').hidden, true);
    });
  }
  for (const outcome of ['saved', 'no-draft', 'invalid-json']) {
    test(`late ${outcome} body cannot update the page after ${end}`, async () => {
      const body = deferred(), reading = deferred();
      const reply = response(outcome === 'no-draft' ? 404 : 200, null);
      reply.json = () => { reading.resolve(); return body.promise; };
      const page = lesson({ draft: () => reply });
      await reading.promise;
      if (end === 'logout') await page.get('sign-out').fire('click');
      else page.window.fire('pagehide');
      const status = page.get('progress-status').textContent;
      if (outcome === 'invalid-json') body.reject(new SyntaxError('synthetic malformed JSON'));
      else body.resolve(outcome === 'no-draft' ? { error: 'no_draft' }
        : { version: 1, content: JSON.stringify(saved) });
      await page.boot;
      cleared(page, status);
      assert.equal(page.get('retry-load').hidden, true);
    });
  }
}
for (const report of ['pending', 'failed']) {
  test(`local work clears when the login service logout is ${report}`, async () => {
    const page = lesson({ logout: () => response(502, { idp_logout: report }) });
    await page.boot;
    assert.equal(page.get('reason-1').value, saved.claims[0].reason);
    await page.get('sign-out').fire('click');
    const status = page.get('progress-status').textContent;
    assert.match(status, /Signed out of Academy/);
    assert.match(status, /incomplete/);
    cleared(page, status);
  });
}
test('a late save response cannot unlock a suspended page', async () => {
  const pending = deferred();
  const page = lesson({ put: () => pending.promise });
  await page.boot;
  page.get('reason-1').value = 'Unsaved synthetic edit';
  page.get('lesson-form').fire('input');
  const saving = page.get('save-progress').fire('click');
  page.window.fire('pagehide');
  const status = page.get('progress-status').textContent;
  pending.resolve(response(200, { version: 2 }));
  await saving;
  cleared(page, status);
});

test('second lesson loads and saves through its own draft endpoint', async () => {
  const page = lesson({ lessonId: 'same-scope' });
  await page.boot;
  page.get('reason-1').value = 'Synthetic second-lesson edit';
  page.get('lesson-form').fire('input');
  await page.get('save-progress').fire('click');
  assert.deepEqual(page.calls.map(call => [call.method, call.url]), [
    ['GET', '/academy/api/lessons/same-scope/draft'],
    ['PUT', '/academy/api/lessons/same-scope/draft'],
  ]);
});
test('an unrecognized lesson fails before loading a draft', async () => {
  const page = lesson({ lessonId: '../../someone-else' });
  await assert.rejects(page.boot, /Unsupported lesson/);
  assert.equal(page.calls.length, 0);
});

test('editing or saving clears stale submission status', async () => {
  const page = lesson(); await page.boot;
  page.get('submission-status').textContent = 'Not submitted: incomplete';
  page.get('lesson-form').fire('input');
  assert.equal(page.get('submission-status').textContent, '');
  page.get('submission-status').textContent = 'Save work first, then submit.';
  await page.get('save-progress').fire('click');
  assert.equal(page.get('submission-status').textContent, '');
});

// Exercise the real check-state module with the real authenticated controller.
// Deferred HTTP responses reproduce edits and out-of-order replies without a server or answer key.
function checksLesson({ check = () => response(200, { matched: true }), closing = () => response(200, { submitted: true, satisfied: false }) } = {}) {
  const ids = ['lesson-form', 'progress-status', 'save-progress', 'sign-out', 'sign-in', 'retry-load', 'other-draft', 'saved-text', 'academy-csrf', 'teacher-reply', 'start-retry', 'replace-draft', 'submission-status', 'lesson-submission', 'lesson-completion', 'submit-lesson', 'closing-check', 'closing-answer', 'closing-button', 'closing-result', 'community-share', 'share-community', 'share-text', 'answer-text', 'lesson-status', 'attempt-history', 'attempt-label', 'copy-answer', 'select-answer', 'reflection-demonstrated', 'reflection-revision'];
  const nodes = new Map(ids.map(id => ['#' + id, element()]));
  const get = id => nodes.get('#' + id);
  const fields = new Map(['claim-1', 'claim-2', 'claim-3', 'reason-1', 'reason-2', 'reason-3', 'honest-limit'].map(name => [name, element()]));
  const blocks = new Map(['re-i-1', 're-i-2'].map(id => {
    const parts = new Map(['input, select', '.check-result', '.check-button', 'details'].map(selector => [selector, element()]));
    return [id, { dataset: { checkId: id }, querySelector: selector => parts.get(selector) }];
  }));
  const inputs = [...blocks.values()].map(block => block.querySelector('input, select'));
  const results = [...blocks.values()].map(block => block.querySelector('.check-result'));
  const hints = [...blocks.values()].map(block => block.querySelector('details'));
  const reflections = [get('reflection-demonstrated'), get('reflection-revision')];
  const form = get('lesson-form');
  form.dataset.draftApi = '/academy/api/lessons/report-or-evidence/draft';
  form.elements = { namedItem: name => fields.get(name) };
  form.querySelectorAll = () => [];
  form.querySelector = () => fields.get('reason-1');
  form.reset = () => fields.forEach(field => { field.value = ''; });
  form.reportValidity = () => true;
  get('lesson-submission').querySelectorAll = () => reflections;
  get('academy-csrf').textContent = '"synthetic-csrf"';
  const window = element();
  const calls = [];
  const context = {
    document: {
      documentElement: { hasAttribute: () => true }, createElement: element,
      querySelector: selector => selector === '[data-check-id]' ? blocks.values().next().value : blocks.get(selector.match(/^\[data-check-id="([^"]+)"\]$/)?.[1]) || nodes.get(selector),
      querySelectorAll: selector => ({
        '[data-check-id]': [...blocks.values()], '.check-result': results, '.check-hint': hints,
        '.check-result, #closing-result': [...results, get('closing-result')],
        '#closing-check, #community-share, #lesson-completion': [get('closing-check'), get('community-share'), get('lesson-completion')],
        '.check input, .check select, #reflection-demonstrated, #reflection-revision': [...inputs, ...reflections],
        '#lesson-form input, #lesson-form textarea, #lesson-form button, #teacher-reply, #start-retry': [...fields.values(), get('teacher-reply'), get('start-retry')],
        '.check input, .check select, .check button, #lesson-submission textarea, #lesson-submission input, #lesson-submission button': [...inputs, ...reflections, ...[...blocks.values()].map(block => block.querySelector('.check-button')), get('closing-answer'), get('closing-button'), get('submit-lesson')],
      })[selector] || [],
    },
    window, Event, structuredClone, TextEncoder, buildAnswer, parseProgress, confirm: () => true,
    crypto: { randomUUID: () => 'synthetic-save-request' }, location: { reload() {} },
    fetch: (url, options = {}) => {
      const call = { url, method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : null };
      calls.push(call);
      if (url.endsWith('/checks')) return check(call);
      if (url.endsWith('/closing-check')) return closing(call);
      if (url.endsWith('/submission')) return response(200, { submitted: true });
      if (url.endsWith('/logout')) return response(200, { idp_logout: 'complete' });
      if (options.method === 'PUT') return response(200, { version: call.body.expected_version + 1 });
      return response(404, { error: 'no_draft' });
    },
  };
  const publicSource = readFileSync(new URL('../../witnessops-academy/public/lesson.mjs', import.meta.url), 'utf8')
    .replace(/^import .*;\n/gm, '').replace(/^export \{ clearPageState \};\n/gm, '').replace(/export function/g, 'function');
  const state = vm.runInNewContext(`(() => { ${publicSource}\nreturn { collectProgress, restoreProgress, clearPageState, recordCheck, recordCheckEdit, recordHint }; })()`, context);
  Object.assign(context, state);
  const boot = vm.runInNewContext('(async () => {\n' + source + '\n})()', context);
  const question = id => {
    const block = blocks.get(id);
    return { input: block.querySelector('input, select'), result: block.querySelector('.check-result'),
      click: () => block.querySelector('.check-button').fire('click'),
      edit(value) { const input = block.querySelector('input, select'); input.value = value; input.fire('input'); } };
  };
  return { get, window, boot, calls, state, question };
}

test('a quick-check result belongs to the submitted answer, not an edit made while waiting', async () => {
  const pending = deferred();
  const page = checksLesson({ check: () => pending.promise }); await page.boot;
  const q = page.question('re-i-1'); q.edit('submitted answer');
  const checking = q.click(); q.edit('new unchecked answer');
  pending.resolve(response(200, { matched: true })); await checking;
  assert.equal(page.calls.find(call => call.url.endsWith('/checks')).body.answer, 'submitted answer');
  assert.equal(q.result.textContent, '');
  assert.equal(q.result.dataset.result, undefined);
  const progress = page.state.collectProgress();
  assert.equal(progress.checks['re-i-1'].answer_text, 'new unchecked answer');
  assert.equal(progress.checks['re-i-1'].matched, false);
  assert.equal(progress.checks['re-i-1'].last_checked_at, null);
});

test('editing a checked answer clears its saved result while retaining hint and attempt history', async () => {
  const page = checksLesson(); await page.boot;
  const q = page.question('re-i-1'); q.edit('first answer'); page.state.recordHint('re-i-1'); await q.click();
  assert.equal(q.result.textContent, 'Matches');
  assert.equal(page.state.collectProgress().checks['re-i-1'].attempts, 1);
  q.edit('revised answer');
  assert.equal(q.result.textContent, '');
  assert.equal(q.result.dataset.result, undefined);
  const stored = JSON.stringify(page.state.collectProgress());
  const parsed = parseProgress(stored); assert.ok(parsed);
  assert.deepEqual(parsed.checks['re-i-1'], { answer_text: 'revised answer', matched: false, attempts: 1, hint_used: true, last_checked_at: null });
  page.state.restoreProgress(parsed);
  assert.equal(q.input.value, 'revised answer');
  assert.equal(q.result.textContent, '');
  assert.equal(q.result.dataset.result, undefined);
  await q.click();
  assert.equal(q.result.textContent, 'Matches');
  assert.equal(page.state.collectProgress().checks['re-i-1'].attempts, 2);
});

for (const outcome of [200, 400, 403, 409, 429, 503, 'network-failure']) {
  test(`older quick-check ${outcome} reply cannot replace the latest result`, async () => {
    const first = deferred(); let count = 0;
    const page = checksLesson({ check: () => ++count === 1 ? first.promise : response(200, { matched: false }) }); await page.boot;
    const q = page.question('re-i-1'); q.edit('first answer'); const old = q.click();
    q.edit('latest answer'); await q.click();
    if (outcome === 'network-failure') first.reject(new Error('synthetic network failure'));
    else first.resolve(response(outcome, { matched: true, error: 'checks_unavailable' }));
    await old;
    assert.equal(q.result.textContent, 'Not yet: look again, or open the hint.');
    assert.equal(q.result.dataset.result, 'miss');
    assert.equal(page.state.collectProgress().checks['re-i-1'].answer_text, 'latest answer');
    assert.equal(page.get('save-progress').hidden, false);
  });
}

test('a session-expired quick-check response clears learner state even after the answer changes', async () => {
  const pending = deferred();
  const page = checksLesson({ check: () => pending.promise }); await page.boot;
  const q = page.question('re-i-1'); q.edit('submitted answer'); const checking = q.click(); q.edit('unsaved edit');
  pending.resolve(response(401, { error: 'session_required' })); await checking;
  assert.equal(q.input.value, '');
  assert.equal(q.result.textContent, '');
  assert.equal(page.get('sign-in').hidden, false);
  assert.equal(page.get('save-progress').hidden, true);
  assert.match(page.get('progress-status').textContent, /Your session ended/);
});

for (const status of [200, 400, 409, 503]) {
  test(`quick-check ${status} body cannot paint a result after the answer changes`, async () => {
    const body = deferred(), reading = deferred();
    const reply = response(status, null); reply.json = () => { reading.resolve(); return body.promise; };
    const page = checksLesson({ check: () => reply }); await page.boot;
    const q = page.question('re-i-1'); q.edit('submitted answer'); const checking = q.click();
    await reading.promise; q.edit('edited while reading');
    body.resolve({ matched: true, error: 'checks_unavailable' }); await checking;
    assert.equal(q.result.textContent, '');
    assert.equal(q.result.dataset.result, undefined);
  });
}

test('an older repeated check of the same text cannot replace a newer reply', async () => {
  const first = deferred(); let count = 0;
  const page = checksLesson({ check: () => ++count === 1 ? first.promise : response(200, { matched: false }) }); await page.boot;
  const q = page.question('re-i-1'); q.edit('same exact answer'); const old = q.click(); await q.click();
  first.resolve(response(200, { matched: true })); await old;
  assert.equal(q.result.dataset.result, 'miss');
  assert.equal(page.state.collectProgress().checks['re-i-1'].attempts, 1);
});

test('editing one question does not discard another question’s pending result', async () => {
  const pending = deferred();
  const page = checksLesson({ check: () => pending.promise }); await page.boot;
  const first = page.question('re-i-1'), second = page.question('re-i-2');
  first.edit('first question answer'); const checking = first.click(); second.edit('second question edit');
  pending.resolve(response(200, { matched: true })); await checking;
  assert.equal(first.result.dataset.result, 'match');
  assert.equal(second.result.textContent, '');
});

test('closing completion remains authoritative without labeling an edited answer as matched', async () => {
  const pending = deferred();
  const page = checksLesson({ closing: () => pending.promise }); await page.boot;
  page.get('closing-answer').value = 'submitted evidence';
  const checking = page.get('closing-button').fire('click');
  page.get('closing-answer').value = 'different evidence'; page.get('closing-answer').fire('input');
  pending.resolve(response(200, { submitted: true, satisfied: true, completed_at: '2026-11-30T12:00:00Z' })); await checking;
  assert.equal(page.get('closing-result').textContent, '');
  assert.equal(page.get('closing-result').dataset.result, undefined);
  assert.match(page.get('lesson-completion').textContent, /Lesson 1 complete/);
  assert.equal(page.get('lesson-completion').hidden, false);
});

test('closing checks run one at a time and editing clears prior feedback', async () => {
  const first = deferred(); let count = 0;
  const page = checksLesson({ closing: () => ++count === 1 ? first.promise : response(200, { submitted: true, satisfied: false }) }); await page.boot;
  page.get('closing-answer').value = 'first evidence'; const checking = page.get('closing-button').fire('click');
  assert.equal(page.get('closing-button').disabled, true);
  page.get('closing-answer').value = 'new evidence'; page.get('closing-answer').fire('input');
  await page.get('closing-button').fire('click'); assert.equal(count, 1);
  first.resolve(response(200, { submitted: true, satisfied: false })); await checking;
  assert.equal(page.get('closing-result').textContent, '');
  assert.equal(page.get('closing-button').disabled, false);
  await page.get('closing-button').fire('click');
  assert.equal(page.get('closing-result').dataset.result, 'miss');
  page.get('closing-answer').value = 'another edit'; page.get('closing-answer').fire('input');
  assert.equal(page.get('closing-result').textContent, '');
  assert.equal(page.get('closing-result').dataset.result, undefined);
});

test('a closing error for an edited answer does not restore stale feedback', async () => {
  const body = deferred(), reading = deferred();
  const reply = response(503, null); reply.json = () => { reading.resolve(); return body.promise; };
  const page = checksLesson({ closing: () => reply }); await page.boot;
  page.get('closing-answer').value = 'submitted evidence'; const checking = page.get('closing-button').fire('click');
  await reading.promise; page.get('closing-answer').value = 'new evidence'; page.get('closing-answer').fire('input');
  body.resolve({ error: 'checks_unavailable' }); await checking;
  assert.equal(page.get('closing-result').textContent, '');
  assert.equal(page.get('closing-result').dataset.result, undefined);
  assert.equal(page.get('closing-button').disabled, false);
});

for (const end of ['logout', 'pagehide']) {
  test(`a late closing completion cannot unlock or repaint the page after ${end}`, async () => {
    const pending = deferred();
    const page = checksLesson({ closing: () => pending.promise }); await page.boot;
    page.get('closing-answer').value = 'submitted evidence'; const checking = page.get('closing-button').fire('click');
    if (end === 'logout') await page.get('sign-out').fire('click');
    else page.window.fire('pagehide');
    const status = page.get('progress-status').textContent;
    pending.resolve(response(200, { submitted: true, satisfied: true, completed_at: '2026-11-30T12:00:00Z' })); await checking;
    assert.equal(page.get('lesson-completion').hidden, true);
    assert.equal(page.get('closing-result').dataset.result, undefined);
    assert.equal(page.get('closing-answer').value, '');
    assert.equal(page.get('closing-button').disabled, true);
    assert.equal(page.get('save-progress').hidden, true);
    assert.equal(page.get('progress-status').textContent, status);
  });
}

import { collectProgress, restoreProgress, clearPageState, recordCheck, recordCheckEdit, recordHint } from '/lesson.mjs';
import { parseProgress } from '/lesson-progress.mjs';

const form = document.querySelector('#lesson-form');
const API = form.dataset.draftApi;
if (!['/academy/api/lessons/report-or-evidence/draft', '/academy/api/lessons/same-scope/draft'].includes(API)) throw new Error('Unsupported lesson');
const status = document.querySelector('#progress-status');
const save = document.querySelector('#save-progress');
const logout = document.querySelector('#sign-out');
const login = document.querySelector('#sign-in');
const retry = document.querySelector('#retry-load');
const other = document.querySelector('#other-draft');
const savedText = document.querySelector('#saved-text');
const csrf = JSON.parse(document.querySelector('#academy-csrf')?.textContent || '""');
let signedIn = Boolean(csrf);
let ready = false;
let dirty = false;
let version = 0;
let pending = null;
let differentFormat = false;
let generation = 0;
let lessonCompleted = false;

function lock(locked) {
  document.querySelectorAll('#lesson-form input, #lesson-form textarea, #lesson-form button, #teacher-reply, #start-retry').forEach(el => { el.disabled = locked; });
  document.querySelectorAll('.check input, .check select, .check button, #lesson-submission textarea, #lesson-submission input, #lesson-submission button').forEach(el => { el.disabled = locked; });
  const submit = document.querySelector('#submit-lesson'); if (submit && lessonCompleted) submit.disabled = true;
  save.disabled = locked || (!dirty && !pending);
}
function ended(message) {
  generation += 1;
  lessonCompleted = false;
  const submit = document.querySelector('#submit-lesson'); if (submit) { submit.removeAttribute('aria-disabled'); submit.textContent = 'Submit Lesson 1 for completion'; }
  ready = false;
  signedIn = false;
  dirty = false;
  pending = null;
  clearPageState();
  document.querySelectorAll('.check-result, #closing-result').forEach(el => { delete el.dataset.result; });
  document.querySelectorAll('#closing-check, #community-share, #lesson-completion').forEach(el => { el.hidden = true; });
  for (const id of ['share-text', 'closing-answer']) { const el = document.querySelector(`#${id}`); if (el) el.value = ''; }
  const submissionStatus = document.querySelector('#submission-status'); if (submissionStatus) submissionStatus.textContent = '';
  savedText.value = '';
  other.hidden = true;
  save.hidden = logout.hidden = retry.hidden = true;
  login.hidden = false;
  lock(true);
  status.textContent = message;
}
function changed() {
  if (!ready || differentFormat) return;
  const submissionStatus = document.querySelector('#submission-status'); if (submissionStatus) submissionStatus.textContent = '';
  dirty = true;
  save.disabled = false;
  status.textContent = pending ? 'The previous save is unconfirmed. Save work retries it first.' : 'Unsaved changes. Choose Save work to keep them.';
}
form.addEventListener('input', changed);
document.querySelector('#teacher-reply').addEventListener('input', changed);
window.addEventListener('academy-progress-changed', changed);
window.addEventListener('beforeunload', event => {
  if (dirty || pending) { event.preventDefault(); event.returnValue = ''; }
});
// Cached pages must revalidate the session before exposing an earlier learner's text.
window.addEventListener('pagehide', () => ended('Your session must be checked again before showing saved work.'));
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

async function load() {
  if (!signedIn) return;
  const current = ++generation;
  ready = false;
  lock(true);
  retry.hidden = true;
  status.textContent = 'Loading your saved work…';
  try {
    const response = await fetch(API, { cache: 'no-store', credentials: 'same-origin' });
    if (!signedIn || current !== generation) return;
    if (response.status === 401) return ended('Your session ended. Sign in again to recover your saved work.');
    if (response.status === 403) {
      status.textContent = 'Your Academy access is unavailable. Your saved work is retained; contact the owner.';
      return;
    }
    if (response.status === 404) {
      const body = await response.json();
      if (!signedIn || current !== generation) return;
      if (body.error !== 'no_draft') throw new Error('load');
      clearPageState();
      version = 0;
      status.textContent = 'No saved work yet. Start the lesson, then choose Save work.';
    } else {
      if (!response.ok) throw new Error('load');
      const body = await response.json();
      if (!signedIn || current !== generation) return;
      if (typeof body.content !== 'string' || !Number.isSafeInteger(body.version) || body.version < 1) throw new Error('load');
      version = body.version;
      const progress = parseProgress(body.content);
      differentFormat = !progress;
      if (progress) {
        restoreProgress(progress);
        document.querySelectorAll('.check-result').forEach(el => { if (el.textContent === 'Matches') el.dataset.result = 'match'; else if (el.textContent === 'Not yet: look again, or open the hint.') el.dataset.result = 'miss'; else delete el.dataset.result; });
      }
      else { savedText.value = body.content; other.hidden = false; }
      status.textContent = `Your saved work is loaded (v${version}).`;
    }
    ready = true;
    dirty = false;
    lock(differentFormat);
    if (document.querySelector('#lesson-submission')) await loadSubmission();
  } catch {
    if (!signedIn || current !== generation) return;
    status.textContent = 'Your saved work could not be loaded. Retry loading before editing.';
    retry.hidden = false;
  }
}
retry.addEventListener('click', load);
document.querySelector('#replace-draft').addEventListener('click', () => {
  if (!ready || !differentFormat || !confirm('Replace this saved text with the lesson form when you next save?')) return;
  differentFormat = false;
  other.hidden = true;
  lock(false);
  changed();
});
save.addEventListener('click', async () => {
  if (!ready || differentFormat || (!dirty && !pending)) return;
  const currentGeneration = generation;
  const current = JSON.stringify(collectProgress());
  const request = pending || { content: current, expected_version: version, save_request_id: crypto.randomUUID() };
  if (new TextEncoder().encode(request.content).length > 32768) {
    status.textContent = 'Not saved: this lesson exceeds the 32 KiB limit. Copy your work before reducing it.';
    return;
  }
  if (!parseProgress(request.content)) {
    status.textContent = 'Not saved: a lesson field is too long or invalid. Copy your work before correcting it.';
    return;
  }
  pending = request;
  lock(true);
  logout.disabled = true;
  status.textContent = 'Saving…';
  try {
    const response = await fetch(API, {
      method: 'PUT', credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
      body: JSON.stringify(request),
    });
    if (!signedIn || currentGeneration !== generation) return;
    if (response.status === 401) return ended('Your session ended. Sign in again to recover your saved work.');
    if (response.status === 403) {
      ready = false;
      pending = null;
      status.textContent = 'Your session changed. Copy your unsaved work, then reload and sign in before saving.';
      return;
    }
    if (response.status === 409) {
      ready = false;
      pending = null;
      status.textContent = 'Saved elsewhere. Your edits are still here to copy. Reload to load the saved version before saving again.';
      return;
    }
    if (!response.ok) {
      if (response.status < 500) pending = null;
      throw new Error('save');
    }
    const body = await response.json();
    if (!signedIn || currentGeneration !== generation) return;
    if (!Number.isSafeInteger(body.version) || body.version !== request.expected_version + 1) throw new Error('save');
    version = body.version;
    const submissionStatus = document.querySelector('#submission-status'); if (submissionStatus) submissionStatus.textContent = '';
    pending = null;
    dirty = current !== request.content;
    status.textContent = dirty ? `Earlier save confirmed (v${version}). Your newer edits still need saving.` : `Saved (v${version}). You can close this page and return.`;
  } catch {
    if (!signedIn || currentGeneration !== generation) return;
    status.textContent = pending ? 'Save not confirmed. Your edits remain here. Choose Save work to retry the same save.' : 'Not saved. Your edits remain here. Try again or copy your work.';
  } finally {
    // A conflict leaves edits available for copying, but saving stays blocked.
    if (signedIn && currentGeneration === generation) {
      logout.disabled = false;
      lock(false);
      save.disabled = !ready || (!dirty && !pending);
    }
  }
});
logout.addEventListener('click', async () => {
  if ((dirty || pending) && !confirm('Sign out and discard unsaved changes? Saved work stays in your account.')) return;
  // Invalidate loads immediately, before waiting for either logout response read.
  const current = ++generation;
  lock(true);
  logout.disabled = true;
  try {
    const response = await fetch('/academy/auth/logout', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': csrf } });
    if (!signedIn || current !== generation) return;
    const body = await response.json();
    if (!signedIn || current !== generation) return;
    const incomplete = body.idp_logout === 'pending' || body.idp_logout === 'failed';
    if (response.ok || response.status === 401 || (response.status === 502 && incomplete)) {
      ended(incomplete ? 'Signed out of Academy. Sign-out at the login service is incomplete; close this browser on a shared device.' : 'Signed out. Sign in again to recover your saved work.');
    } else throw new Error('logout');
  } catch {
    if (!signedIn || current !== generation) return;
    ready = false;
    status.textContent = 'Sign-out could not be confirmed. Retry Sign out before leaving a shared device.';
    lock(true);
  } finally { if (signedIn && current === generation) logout.disabled = false; }
});
lock(true);


const submissionSection = document.querySelector('#lesson-submission');
let renderLessonSubmission;
if (submissionSection) {
  const base = '/academy/api/lessons/report-or-evidence/';
  const submissionStatus = document.querySelector('#submission-status');
  const completion = document.querySelector('#lesson-completion');
  renderLessonSubmission = body => {
    lessonCompleted = Boolean(body.completed_at);
    document.querySelector('#closing-check').hidden = !body.submitted || lessonCompleted;
    const submit = document.querySelector('#submit-lesson'); submit.disabled = lessonCompleted;
    if (lessonCompleted) submit.setAttribute('aria-disabled', 'true'); else submit.removeAttribute('aria-disabled');
    submit.textContent = lessonCompleted ? 'Lesson 1 submitted' : 'Submit Lesson 1 for completion';
    if (body.completed_at) submissionStatus.textContent = 'Lesson 1 is already complete. Your completed submission is kept.';
    document.querySelector('#community-share').hidden = !body.submitted;
    completion.hidden = !body.completed_at;
    completion.replaceChildren();
    if (body.completed_at) { const date = document.createElement('span'); date.className = 'mono-date'; date.textContent = new Date(body.completed_at).toISOString().slice(0, 10) + ' UTC'; completion.append('Lesson 1 complete · ', date); }
  };
  async function request(path, body, result, isCurrent = () => true) {
    const current = generation;
    const active = () => signedIn && current === generation && isCurrent();
    delete result.dataset.result;
    try {
      const response = await fetch(base + path, { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf }, body: JSON.stringify(body) });
      if (!signedIn || current !== generation) return null;
      if (response.status === 401) { ended('Your session ended. Sign in again to recover your saved work.'); return null; }
      if (!isCurrent()) return null;
      if (response.status === 403) { result.textContent = 'Your Academy access is unavailable. Your saved work is retained; contact the owner.'; return null; }
      if (response.status === 503) { const data = await response.json(); if (!active()) return null; if (data.error === 'checks_unavailable') { result.textContent = 'Checks are unavailable right now. Your saved work is kept.'; return null; } throw new Error('request'); }
      if (response.status === 429) { result.textContent = 'Slow down, try again in a minute'; return null; }
      if (response.status === 409) { const data = await response.json(); if (!active()) return null; result.textContent = data.error === 'already_completed' ? 'Lesson 1 is already complete. Your completed submission is kept.' : data.error === 'submission_changed' ? 'Your submission changed. Reload, then try the closing check again.' : 'Saved elsewhere. Reload to load the saved version before submitting.'; return null; }
      if (response.status === 400) { const data = await response.json(); if (!active()) return null; result.textContent = data.error === 'submission_incomplete' ? 'Not submitted: complete all three labels, reasons, the limit and both reflections.' : 'Not checked: this answer is too long or invalid.'; return null; }
      if (!response.ok) throw new Error('request');
      const data = await response.json();
      return active() ? data : null;
    } catch { if (active()) result.textContent = 'Not checked: try again'; return null; }
  }
  document.querySelectorAll('[data-check-id]').forEach(block => {
    const id = block.dataset.checkId; const input = block.querySelector('input, select'); const result = block.querySelector('.check-result');
    let revision = 0;
    input.addEventListener('input', () => {
      revision += 1;
      delete result.dataset.result;
      result.textContent = '';
      if (ready && signedIn && !differentFormat) recordCheckEdit(id, input.value);
    });
    block.querySelector('details').addEventListener('toggle', e => { if (e.target.open && ready) recordHint(id); });
    block.querySelector('.check-button').addEventListener('click', async () => {
      if (!ready || !signedIn) return;
      const answer = input.value; const current = ++revision; const currentGeneration = generation;
      const isCurrent = () => current === revision && currentGeneration === generation && input.value === answer;
      if (!answer.trim()) { delete result.dataset.result; result.textContent = 'Not checked: enter an answer first.'; return; }
      result.textContent = 'Checking…';
      const data = await request('checks', { question_id: id, answer }, result, isCurrent);
      if (data && isCurrent()) { result.dataset.result = data.matched ? 'match' : 'miss'; result.textContent = data.matched ? 'Matches' : 'Not yet: look again, or open the hint.'; recordCheck(id, answer, data.matched); }
    });
  });
  submissionSection.querySelectorAll('textarea:not([readonly])').forEach(el => el.addEventListener('input', changed));
  document.querySelector('#submit-lesson').addEventListener('click', async () => {
    if (!ready || !signedIn) return;
    if (dirty || pending) { submissionStatus.textContent = 'Save work first, then submit.'; return; }
    const d = collectProgress();
    if (d.claims.some(c => !c.label || !c.reason.trim()) || !d.limit.trim() || !d.demonstrated.trim() || !d.revision.trim()) { submissionStatus.textContent = 'Not submitted: complete all three labels, reasons, the limit and both reflections.'; return; }
    if (!confirm("Submitting keeps a frozen copy of this attempt and your two reflections with your account. Only the pilot owner can read it. Docs and other agents can't. Nothing is sent to Community; after submission you can prepare text to copy there yourself.")) return;
    const data = await request('submission', { draft_version: version }, submissionStatus);
    if (data) { renderLessonSubmission(data); submissionStatus.textContent = 'Submitted. Now answer the closing evidence check.'; }
  });
  const closingInput = document.querySelector('#closing-answer'); const closingResult = document.querySelector('#closing-result'); const closingButton = document.querySelector('#closing-button');
  let closingRevision = 0; let closingPending = false;
  closingInput.addEventListener('input', () => { closingRevision += 1; delete closingResult.dataset.result; closingResult.textContent = ''; });
  closingButton.addEventListener('click', async () => {
    if (!ready || !signedIn || closingPending) return;
    const answer = closingInput.value; const current = ++closingRevision; const currentGeneration = generation;
    delete closingResult.dataset.result;
    if (!answer.trim()) { closingResult.textContent = 'Not checked: enter an answer first.'; return; }
    closingPending = true; closingButton.disabled = true; closingResult.textContent = 'Checking…';
    // Completion belongs to the submitted answer even if the learner edits while waiting.
    // Keep its authoritative response, but paint feedback only beside that exact answer.
    const feedback = { dataset: {}, textContent: '' };
    try {
      const data = await request('closing-check', { answer }, feedback);
      if (!signedIn || currentGeneration !== generation) return;
      if (data) renderLessonSubmission(data);
      if (current === closingRevision && closingInput.value === answer) {
        if (data) closingResult.dataset.result = data.satisfied ? 'match' : 'miss';
        closingResult.textContent = data ? (data.satisfied ? 'Matches' : 'Not yet: look again, or open the hint.') : feedback.textContent;
      }
    } finally {
      closingPending = false;
      if (signedIn && currentGeneration === generation) closingButton.disabled = !ready || differentFormat || lessonCompleted;
    }
  });
  document.querySelector('#share-community').addEventListener('change', e => {
    const text = document.querySelector('#share-text'); text.hidden = !e.target.checked;
    text.value = e.target.checked ? `${document.querySelector('#answer-text').value}\nWhat I can now show: ${document.querySelector('#reflection-demonstrated').value}\nWhat I changed after feedback: ${document.querySelector('#reflection-revision').value}` : '';
  });
}
async function loadSubmission() {
  const current = generation;
  try {
    const response = await fetch('/academy/api/lessons/report-or-evidence/submission', { credentials: 'same-origin', cache: 'no-store' });
    if (!signedIn || current !== generation) return;
    if (response.status === 401) return ended('Your session ended. Sign in again to recover your saved work.');
    if (response.status === 403) { document.querySelector('#submission-status').textContent = 'Your Academy access is unavailable. Your saved work is retained; contact the owner.'; return; }
    if (response.ok) { const data = await response.json(); if (signedIn && current === generation) renderLessonSubmission(data); }
  } catch { /* The draft remains available; retry after reload. */ }
}

if (signedIn) await load();

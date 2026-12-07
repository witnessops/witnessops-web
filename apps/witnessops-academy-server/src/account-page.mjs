import { supportLinks } from './invitation-page.mjs';

export const ACCOUNT_ROUTE = '/academy/account';
const escape = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
const jsonText = value => JSON.stringify(value).replaceAll('<', String.fromCharCode(92) + 'u003c');

// The operator enables this only after the identity provider's verification and
// recovery mail have been accepted. Unknown values must not open registration.
export function registrationEnabled(value = 'false') {
  if (!['true', 'false'].includes(value)) throw new Error('Invalid Academy self-service registration setting');
  return value === 'true';
}

// No name, email, subject, invitation bearer or lesson draft enters this shell.
export function accountPage(session, { registration = false, admitted = false, communityUrl = null, completion = null } = {}) {
  const signIn = '/academy/auth/login?return=account';
  const entry = session
    ? '<p class="account-intro">Your WitnessOps account is ready.</p>'
    : `<p>Sign in with your WitnessOps account to continue.</p>
<p class="academy-actions"><a class="btn" id="sign-in" href="${signIn}">Sign in</a>${registration ? ' <a class="btn ghost" id="create-account" href="/academy/auth/register">Create account</a>' : ''}</p>
${registration ? '<p class="meta">Verify your email to finish creating your account.</p>' : '<p class="meta" id="registration-status">Account creation is not open yet. Use an existing account or ask for help below.</p>'}`;
  const community = session && communityUrl
    ? `<section class="academy-secondary"><h2>Community</h2><p>Private rooms have their own access rules.</p><p><a id="community-link" href="${escape(communityUrl)}" target="_blank" rel="noopener noreferrer">Open Community (opens in a new tab)</a> with your WitnessOps account.</p></section>` : '';
  const lessons = session && admitted
    ? `<p id="lesson-access">Your pilot place is active.</p>${completion?.completed_at
      ? '<p><a class="btn" href="/academy/learn/same-scope">Lesson 2: Same record, wrong scope?</a></p><p><a href="/academy/learn/report-or-evidence">Revisit Lesson 1: Report or evidence?</a></p>'
      : '<p><a class="btn" href="/academy/learn/report-or-evidence">Lesson 1: Report or evidence?</a></p><p><a href="/academy/learn/same-scope">Lesson 2: Same record, wrong scope?</a></p>'}`
    : '<p id="lesson-access">Saved lessons need an owner-approved pilot place. Creating an account does not enrol you in the pilot.</p><p>Have an invitation? Open its original link with the invited account. <a href="/academy/invitation">Invitation help</a>.</p>';
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Your account · WitnessOps Academy</title><link rel="icon" type="image/png" href="/assets/control-256.png"><link rel="stylesheet" href="/chron.css"><link rel="stylesheet" href="/academy.css"></head>
<body><header class="site"><a href="/">WitnessOps Academy</a></header><main class="col academy-page" id="main-content">
<h1>Your WitnessOps account</h1><p id="account-status" role="status" aria-live="polite"></p>
<div id="account-actions">${entry}<section class="academy-entry"><h2>Your lessons</h2>${completion?.completed_at ? `<p id="lesson-completion">Lesson 1 complete · <time datetime="${escape(new Date(completion.completed_at).toISOString())}">${escape(new Date(completion.completed_at).toISOString().slice(0, 10))} UTC</time></p>` : ''}${lessons}
</section>${community}<details class="academy-details"><summary>Try a public preview</summary><div class="in"><p><a href="/lessons/reported-versus-saved/">Prepared Lesson 1</a> and the <a href="/workbook/">workbook</a> need no account. These previews do not save your work.</p></div></details></div>
${session ? `<p><button class="btn ghost" type="button" id="sign-out">Sign out</button></p><p id="signed-out-entry" hidden><a href="${signIn}">Sign in again</a></p>` : ''}
<section class="academy-help"><h2>Need help?</h2><p>Tell support where you got stuck. Never send passwords, verification links or recovery codes.</p>${supportLinks()}</section>
</main>${session ? `<script type="application/json" id="academy-csrf">${jsonText(session.csrf_token)}</script><script type="module" src="/academy/static/account.js"></script>` : ''}</body></html>`;
}

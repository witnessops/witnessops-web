import assert from 'node:assert/strict';
import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const PUBLIC_ROOT = fileURLToPath(new URL('../public/', import.meta.url));
const LESSON = 'lessons/reported-versus-saved/index.html';
const WORKBOOK = 'workbook/index.html';
const PILOT = 'lessons/report-or-evidence/index.html';
const LABEL_LINES = [
  'The AI says what it plans or wants to do. No request has been made yet.',
  "You can see a request was made. That doesn't mean it finished.",
  'The AI says what happened. What it says is not the saved record.',
  'You opened the record, response or destination yourself and read it.',
  'The record you read matches exactly what was claimed. It proves that, and nothing more.',
];
const LOCAL_SCRIPTS = new Set(['/academy.mjs', '/lesson.mjs', '/workbook.mjs']);
// These exact homepage links enter the hosted account flow or the public WitnessOps website.
// They are not files served by the standalone static preview.
const HOME_ENTRY_LINKS = new Set([
  '/academy/auth/login',
  '/academy/account',
  'https://witnessops.com/',
  'https://witnessops.com/support#support-request',
  'mailto:engage@mail.witnessops.com?subject=Academy%20help',
]);
const BANNED_WORDING = /certif|accredit/i;
const PILOT_LABELS = /\bEvidenced\b|\bOnly claimed\b|\bContradicted\b/;

async function htmlFiles(directory, prefix = '') {
  const found = [];
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue;
    const relative = prefix ? `${prefix}/${entry.name}` : entry.name;
    if (entry.isDirectory()) found.push(...await htmlFiles(path.join(directory, entry.name), relative));
    else if (entry.isFile() && entry.name.endsWith('.html')) found.push(relative);
  }
  return found.sort();
}

async function readPublic(relative) {
  const file = path.resolve(PUBLIC_ROOT, relative);
  assert.equal(file.startsWith(PUBLIC_ROOT), true, relative);
  return readFile(file, 'utf8');
}

function splitReference(reference) {
  const hashAt = reference.indexOf('#');
  const hash = hashAt >= 0 ? decodeURIComponent(reference.slice(hashAt + 1)) : '';
  const beforeHash = hashAt >= 0 ? reference.slice(0, hashAt) : reference;
  const pathPart = beforeHash.split('?')[0];
  return { pathPart, hash };
}

async function resolvePublicFile(urlPath) {
  const decoded = decodeURIComponent(urlPath);
  assert.equal(decoded.startsWith('/'), true, urlPath);
  assert.equal(decoded.includes('\\'), false, urlPath);
  assert.equal(decoded.split('/').some((part) => part === '..' || part.startsWith('.')), false, urlPath);
  const relative = decoded.replace(/^\/+/, '');
  const candidates = relative === ''
    ? ['index.html']
    : [relative.replace(/\/$/, ''), `${relative.replace(/\/$/, '')}/index.html`];
  for (const candidate of candidates) {
    const file = path.resolve(PUBLIC_ROOT, candidate);
    assert.equal(file.startsWith(PUBLIC_ROOT), true, candidate);
    try {
      if ((await stat(file)).isFile()) return candidate;
    } catch {
      // Try the directory index alias next.
    }
  }
  assert.fail(`missing public target for ${urlPath}`);
}

test('prepared lesson and workbook share one exercise and one label set', async () => {
  const lesson = await readPublic(LESSON);
  const workbook = await readPublic(WORKBOOK);
  const pilot = await readPublic(PILOT);
  for (const marker of ['Case A', 'Case B', 'Case C', 'Case D', ...LABEL_LINES]) {
    assert.equal(lesson.includes(marker), true, marker);
    assert.equal(workbook.includes(marker), true, marker);
  }
  for (const page of [await readPublic('index.html'), lesson, workbook]) {
    assert.doesNotMatch(page, /PROPOSED title|PROPOSED syllabus|not yet tried with a learner|class="(?:specbar|meta status-note)"/);
  }
  assert.equal(PILOT_LABELS.test(lesson), false);
  assert.equal(PILOT_LABELS.test(workbook), false);
  assert.match(pilot, /The 02:00 backup run completed/);
  assert.match(pilot, PILOT_LABELS);
  assert.match(pilot, /href="\/lessons\/reported-versus-saved\/"/);
  assert.doesNotMatch(lesson, /<form\b/i);
  assert.doesNotMatch(workbook, /<form\b/i);
  assert.match(workbook, /Nothing on this page is sent or stored/);
  assert.match(lesson, /This page has no save and no send/);
});

test('workbook print styles darken the light foreground tokens', async () => {
  const css = await readFile(new URL('../public/academy.css', import.meta.url), 'utf8');
  const printBlock = css.slice(css.indexOf('@media print'));
  assert.notEqual(printBlock.indexOf('@media print'), -1);
  for (const token of ['--t1:#111', '--t2:#222', '--mute:#333', '--brass:#3d3112']) {
    assert.equal(printBlock.includes(token), true, token);
  }
  assert.match(printBlock, /body\.workbook\{[^}]*--t1:#111/);
});

test('academy pages keep links local apart from exact homepage account, login and help links', async () => {
  const pages = await htmlFiles(PUBLIC_ROOT);
  assert.deepEqual(pages.filter((file) => file.startsWith('lessons/')).sort(), [
    'lessons/failed-or-unknown/index.html',
    'lessons/how-much-access/index.html',
    'lessons/is-it-really-done/index.html',
    PILOT,
    LESSON,
    'lessons/same-scope/index.html',
  ]);
  assert.equal(pages.includes(WORKBOOK), true);
  const readme = await readFile(new URL('../README.md', import.meta.url), 'utf8');
  const curriculum = await readFile(new URL('../../witnessops-academy-mcp/curriculum/report-or-evidence.json', import.meta.url), 'utf8');
  assert.doesNotMatch(readme, BANNED_WORDING);
  assert.doesNotMatch(curriculum, BANNED_WORDING);
  assert.doesNotMatch(curriculum, /No formal award is issued/);

  for (const relative of ['lessons/how-much-access/index.html', 'lessons/is-it-really-done/index.html', 'lessons/failed-or-unknown/index.html']) {
    const html = await readPublic(relative);
    assert.match(html, /Draft v0\.2 · 2026-12-04/);
    assert.equal((html.match(/No formal award is issued/g) || []).length, 1);
  }

  for (const relative of pages) {
    const html = await readPublic(relative);
    assert.doesNotMatch(html, BANNED_WORDING, relative);
    assert.doesNotMatch(html, /[€$£]\s*\d|\b(?:EUR|PLN|USD|GBP)\s*\d|\bprice hypothesis\b/i, `${relative} must not publish a price`);
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(ids, [...new Set(ids)], relative);
    const scripts = [...html.matchAll(/<script\b([^>]*)>/gi)].map((match) => match[1]);
    assert.ok(scripts.length > 0, relative);
    for (const script of scripts) {
      const source = script.match(/\ssrc="([^"]+)"/);
      assert.ok(source, `${relative} has an inline script`);
      assert.equal(LOCAL_SCRIPTS.has(source[1]), true, source[1]);
      assert.equal(html.includes(`src="${source[1]}"`), true);
    }
    if (relative === LESSON || relative === WORKBOOK) {
      assert.deepEqual(scripts.map((script) => script.match(/\ssrc="([^"]+)"/)[1]), relative === WORKBOOK ? ['/academy.mjs', '/workbook.mjs'] : ['/academy.mjs']);
      assert.doesNotMatch(html, /https?:\/\/|javascript:|data:/i, relative);
    }
    for (const match of html.matchAll(/\s(href|src)="([^"]+)"/g)) {
      const reference = match[2];
      if (match[1] === 'href' && ((relative === 'index.html' && (HOME_ENTRY_LINKS.has(reference) || reference === 'https://community.witnessops.com/')) || (relative.startsWith('lessons/') && ['/academy/account', '/academy/auth/login'].includes(reference)))) continue;
      assert.doesNotMatch(reference, /^(?:https?:|\/\/|javascript:|data:|mailto:)/i, `${relative} ${reference}`);
      const { pathPart, hash } = splitReference(reference);
      const target = pathPart === '' ? relative : await resolvePublicFile(pathPart);
      if (hash !== '') {
        const targetHtml = target === relative ? html : await readPublic(target);
        assert.equal(targetHtml.includes(`id="${hash}"`), true, `${relative} -> ${reference}`);
      }
    }
  }
});

test('homepage account and login links bind to exact hosted routes and help links carry only fixed data', async () => {
  const home = await readPublic('index.html');
  for (const reference of HOME_ENTRY_LINKS) assert.ok(home.includes(`href="${reference}"`), reference);
  const proxy = await readFile(new URL('../../../deploy/academy/Caddyfile.academy', import.meta.url), 'utf8');
  const loginMatcher = proxy.match(/@academyLogin\s*\{([^}]+)\}/)[1];
  assert.deepEqual(loginMatcher.match(/\bmethod\s+([^\n]+)/)[1].trim().split(/\s+/), ['GET']);
  assert.deepEqual(loginMatcher.match(/\bpath\s+([^\n]+)/)[1].trim().split(/\s+/), ['/academy/auth/login', '/academy/auth/callback', '/academy/auth/register']);
  assert.match(proxy, /handle @academyLogin\s*\{\s*reverse_proxy 127\.0\.0\.1:18300\s*\{/);
  const server = await readFile(new URL('../../witnessops-academy-server/src/server.mjs', import.meta.url), 'utf8');
  assert.match(server, /if \(p === '\/academy\/auth\/login' && req\.method === 'GET'\)\s*\{\s*return startLogin\(req, res,/);
  const accountMatcher = proxy.match(/@academyRead\s*\{([^}]+)\}/)[1];
  assert.deepEqual(accountMatcher.match(/\bmethod\s+([^\n]+)/)[1].trim().split(/\s+/), ['GET', 'HEAD']);
  assert.ok(accountMatcher.match(/\bpath\s+([^\n]+)/)[1].trim().split(/\s+/).includes('/academy/account'));
  assert.match(server, /if \(p === ACCOUNT_ROUTE && read\)/);
  assert.doesNotMatch(home, /type="password"/);
  assert.match(home, /href="https:\/\/witnessops\.com\/support#support-request" target="_blank" rel="noopener noreferrer"/);
  const mailto = new URL(home.match(/href="(mailto:[^"]+)"/)[1]);
  assert.equal(mailto.pathname, 'engage@mail.witnessops.com');
  assert.deepEqual([...mailto.searchParams], [['subject', 'Academy help']]);
});

test('preview answers and workbook controls stay local', async () => {
  const lesson = await readPublic(LESSON);
  for (const letter of 'abcd') {
    assert.match(lesson, new RegExp(`<label for="answer-${letter}">Your answer to Case ${letter.toUpperCase()}</label><textarea id="answer-${letter}" rows="4" maxlength="2000"></textarea>`));
  }
  assert.match(lesson, /Nothing you type here is sent or saved/);
  const workbook = await readPublic(WORKBOOK);
  assert.match(workbook, /id="save-copy"/);
  assert.match(workbook, /id="start-again"/);
  assert.match(workbook, /Reloading or closing the page clears your work/);
  const template = workbook.split('<pre class="copy">')[1].split('</pre>')[0];
  for (const marker of [
    'Lesson 1 — reported or saved?',
    'Lesson 2 — How much access?',
    'Lesson 3 — Is it really done?',
    'Lesson 4 — Failed, or just unknown?',
    'What would you check or change next?',
  ]) {
    assert.equal(template.includes(marker), true, marker);
  }
});

test('lesson 3 fresh-read evidence includes the destination and revision', async () => {
  const lesson = await readPublic('lessons/is-it-really-done/index.html');
  const readback = lesson.split('Sovereign opens DOC-30 and reads:')[1].split('</pre>')[0];
  assert.match(readback, /Location:\s*TEST-FOLDER/);
  assert.match(readback, /Revision:\s*1/);
  assert.match(readback, /\(no Limit line\)/);
});

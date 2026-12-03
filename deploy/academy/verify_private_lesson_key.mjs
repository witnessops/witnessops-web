// Private, read-only release check. Supply both --key and --cases explicitly.
// The separate cases file must be prepared from the lesson evidence, not copied
// mechanically from the key. Its shape is { schema: 1, lesson_version, checks:
// { [questionId]: { accepted: [...], rejected: [...] } }, closing: { accepted:
// [...], rejected: [...] } }. Both files contain answers and stay outside Git.
// PASS verifies the matcher against those cases; it does not accept their
// semantics, historical exposure, runtime custody or production enablement.
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync,
  readSync, realpathSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseLessonKey, matchCheck, matchClosing, normalise } from
  '../../apps/witnessops-academy-server/src/lesson-check-key.mjs';
import { CHECK_IDS, LESSON_CHECK_VERSION } from
  '../../apps/witnessops-academy-server/src/lesson-checks.mjs';

const repository = realpathSync(fileURLToPath(new URL('../../', import.meta.url)));
const maximumBytes = 128 * 1024;
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const exactKeys = (value, names) => object(value) && Object.keys(value).length === names.length
  && names.every(name => Object.hasOwn(value, name));
const validForms = (values, maximum) => Array.isArray(values) && values.length >= 1
  && values.length <= maximum && values.every(value => typeof value === 'string'
    && value.length >= 1 && value.length <= 120 && value.trim()
    && !/[\r\n\0\u2028\u2029]/.test(value));

class RejectedInput extends Error {
  constructor(code) { super(code); this.code = code; }
}

function readPrivateJson(path, input) {
  if (typeof path !== 'string' || path.trim() === '') throw new RejectedInput(`${input}_path_required`);
  let descriptor;
  try {
    const stat = lstatSync(path);
    if (!stat.isFile() || stat.isSymbolicLink()) throw new RejectedInput(`${input}_regular_file_required`);
    const location = relative(repository, realpathSync(path));
    if (!(location === '..' || location.startsWith(`..${process.platform === 'win32' ? '\\' : '/'}`)
      || isAbsolute(location))) throw new RejectedInput(`${input}_outside_repository_required`);
    descriptor = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    const opened = fstatSync(descriptor);
    if (!opened.isFile()) throw new RejectedInput(`${input}_regular_file_required`);
    if (![0o400, 0o600].includes(opened.mode & 0o777)) throw new RejectedInput(`${input}_private_permissions_required`);
    if (opened.size > maximumBytes) throw new RejectedInput(`${input}_too_large`);
    const bytes = Buffer.alloc(maximumBytes + 1);
    let length = 0;
    while (length < bytes.length) {
      const read = readSync(descriptor, bytes, length, bytes.length - length, length);
      if (read === 0) break;
      length += read;
    }
    if (length > maximumBytes) throw new RejectedInput(`${input}_too_large`);
    try { return { data: JSON.parse(bytes.toString('utf8', 0, length)),
      sha256: createHash('sha256').update(bytes.subarray(0, length)).digest('hex') }; }
    catch { throw new RejectedInput(`${input}_invalid_json`); }
  } catch (error) {
    if (error instanceof RejectedInput) throw error;
    // Filesystem errors include private paths. Never forward their messages.
    throw new RejectedInput(`${input}_unreadable`);
  } finally {
    if (descriptor !== undefined) closeSync(descriptor);
  }
}

function receipt(failures, counts, inputs) {
  return { schema: 1, result: failures.length ? 'FAIL' : 'PASS',
    scope: 'private-key-and-supplied-cases', lesson_version: LESSON_CHECK_VERSION,
    semantic_acceptance: 'NOT_ESTABLISHED', production_inspected: false,
    ...(counts ? { counts } : {}), ...(!failures.length && inputs ? { inputs } : {}), failures };
}

export function verifyPrivateLessonKey({ keyPath, casesPath } = {}) {
  const failures = [];
  try {
    const keyInput = readPrivateJson(keyPath, 'key');
    const raw = keyInput.data;
    if (!object(raw) || raw.kind !== 'real') throw new RejectedInput('real_key_required');
    if (raw.lesson_version !== LESSON_CHECK_VERSION) throw new RejectedInput('key_version_mismatch');
    const key = parseLessonKey(raw);
    if (!key) throw new RejectedInput('invalid_key');
    if (!exactKeys(raw.not_yet, [...CHECK_IDS, 'closing'])) throw new RejectedInput('key_rejection_coverage_incomplete');

    const casesInput = readPrivateJson(casesPath, 'cases');
    const cases = casesInput.data;
    if (!exactKeys(cases, ['schema', 'lesson_version', 'checks', 'closing']) || cases.schema !== 1)
      throw new RejectedInput('invalid_cases');
    if (cases.lesson_version !== LESSON_CHECK_VERSION) throw new RejectedInput('cases_version_mismatch');
    if (!exactKeys(cases.checks, CHECK_IDS)) throw new RejectedInput('case_coverage_incomplete');
    for (const id of [...CHECK_IDS, 'closing']) {
      const group = id === 'closing' ? cases.closing : cases.checks[id];
      const maximum = id === 'closing' ? 40 : 20;
      if (!exactKeys(group, ['accepted', 'rejected']) || !validForms(group.accepted, maximum)
        || !validForms(group.rejected, maximum)) failures.push({ code: 'invalid_case_forms', id });
    }
    if (failures.length) return receipt(failures);

    // Preserve the existing real-vs-synthetic-key separation check.
    let synthetic;
    try {
      synthetic = parseLessonKey(readFileSync(new URL(
        '../../apps/witnessops-academy-server/test/fixtures/lesson1-key.synthetic.json', import.meta.url), 'utf8'));
    } catch { /* Report only the fixed code below. */ }
    if (!synthetic || synthetic.kind !== 'synthetic') throw new RejectedInput('synthetic_reference_unavailable');
    const syntheticForms = new Set([...synthetic.checks.values()].flatMap(values => [...values])
      .concat([...synthetic.closing]));
    const counts = { checks: CHECK_IDS.length, closing: 1, accepted: 0, rejected: 0, key_rejections: 0 };

    for (const id of [...CHECK_IDS, 'closing']) {
      const group = id === 'closing' ? cases.closing : cases.checks[id];
      const accepted = id === 'closing' ? raw.closing : raw.checks[id];
      const match = answer => id === 'closing' ? matchClosing(key, answer) : matchCheck(key, id, answer);
      const reviewedAccepted = new Set(group.accepted.map(normalise));
      const reviewedRejected = new Set(group.rejected.map(normalise));
      group.accepted.forEach((form, index) => {
        counts.accepted++;
        if (!match(form)) failures.push({ code: 'accepted_case_rejected', id, form_index: index });
      });
      group.rejected.forEach((form, index) => {
        counts.rejected++;
        if (match(form)) failures.push({ code: 'rejected_case_accepted', id, form_index: index });
      });
      accepted.forEach((form, index) => {
        if (!reviewedAccepted.has(normalise(form))) failures.push({ code: 'unreviewed_key_acceptance', id, form_index: index });
        if (syntheticForms.has(normalise(form))) failures.push({ code: 'synthetic_key_overlap', id, form_index: index });
      });
      raw.not_yet[id].forEach((form, index) => {
        counts.key_rejections++;
        if (match(form)) failures.push({ code: 'key_rejection_accepted', id, form_index: index });
        if (!reviewedRejected.has(normalise(form))) failures.push({ code: 'unreviewed_key_rejection', id, form_index: index });
      });
    }
    return receipt(failures, counts, { key_sha256: keyInput.sha256, cases_sha256: casesInput.sha256 });
  } catch (error) {
    return receipt([{ code: error instanceof RejectedInput ? error.code : 'validation_failed' }]);
  }
}

function commandLine(args) {
  if (args.length !== 4 || !['--key', '--cases'].includes(args[0])
    || !['--key', '--cases'].includes(args[2]) || args[0] === args[2])
    return receipt([{ code: 'explicit_key_and_cases_paths_required' }]);
  const values = { [args[0]]: args[1], [args[2]]: args[3] };
  return verifyPrivateLessonKey({ keyPath: values['--key'], casesPath: values['--cases'] });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const result = commandLine(process.argv.slice(2));
  process.stdout.write(`${JSON.stringify(result)}\n`);
  process.exitCode = result.result === 'PASS' ? 0 : 1;
}

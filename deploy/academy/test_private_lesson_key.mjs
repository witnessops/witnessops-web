import test from 'node:test';
import assert from 'node:assert/strict';
import { chmodSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { verifyPrivateLessonKey } from './verify_private_lesson_key.mjs';
import { CHECK_IDS, LESSON_CHECK_VERSION } from
  '../../apps/witnessops-academy-server/src/lesson-checks.mjs';

const verifier = fileURLToPath(new URL('./verify_private_lesson_key.mjs', import.meta.url));
const syntheticPath = fileURLToPath(new URL(
  '../../apps/witnessops-academy-server/test/fixtures/lesson1-key.synthetic.json', import.meta.url));
const forms = id => ({ accepted: [`synthetic-validator ${id} · accepted`],
  rejected: [`synthetic-validator ${id} · rejected`] });
function fixtures() {
  // Deliberately artificial strings, independent of all real lesson answers.
  const cases = { schema: 1, lesson_version: LESSON_CHECK_VERSION,
    checks: Object.fromEntries(CHECK_IDS.map(id => [id, forms(id)])), closing: forms('closing') };
  const key = { schema: 1, kind: 'real', lesson_version: LESSON_CHECK_VERSION,
    source: 'SYNTHETIC validator test; never a production key',
    checks: Object.fromEntries(CHECK_IDS.map(id => [id, [...forms(id).accepted]])),
    closing: [...forms('closing').accepted],
    not_yet: Object.fromEntries([...CHECK_IDS, 'closing'].map(id => [id, [...forms(id).rejected]])) };
  return { key, cases };
}
function setup(t, change = () => {}) {
  const directory = mkdtempSync(join(tmpdir(), 'academy-private-validation-'));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const { key, cases } = fixtures();
  change(key, cases);
  const keyPath = join(directory, 'private-key-path-do-not-emit.json');
  const casesPath = join(directory, 'private-cases-path-do-not-emit.json');
  writeFileSync(keyPath, JSON.stringify(key), { mode: 0o600 });
  writeFileSync(casesPath, JSON.stringify(cases), { mode: 0o600 });
  return { keyPath, casesPath, directory, key, cases };
}
const codes = result => result.failures.map(failure => failure.code);
function fail(result, expected) {
  assert.equal(result.result, 'FAIL');
  assert.ok(codes(result).includes(expected), expected);
}
function privateCliOutput(result, input) {
  // The cloud test harness can preload a proxy agent before this CLI starts.
  // Permit only its exact harmless warning; reject every other diagnostic.
  const bootstrapWarning = /^\(node:\d+\) \[UNDICI-EHPA\] Warning: EnvHttpProxyAgent is experimental, expect them to change at any time\.\n\(Use `node --trace-warnings \.\.\.` to show where the warning was created\)\n/gm;
  assert.equal(result.stderr.replace(bootstrapWarning, ''), '');
  const output = result.stdout + result.stderr;
  for (const secret of [input.directory, input.key.source, ...Object.values(input.key.checks).flat(),
    ...input.key.closing, ...Object.values(input.key.not_yet).flat()]) assert.ok(!output.includes(secret));
}

test('complete independent cases pass and report only bounded metadata', t => {
  const input = setup(t);
  const result = verifyPrivateLessonKey(input);
  assert.equal(result.result, 'PASS');
  assert.deepEqual(result.counts, { checks: 10, closing: 1, accepted: 11, rejected: 11, key_rejections: 11 });
  assert.equal(result.semantic_acceptance, 'NOT_ESTABLISHED');
  assert.equal(result.production_inspected, false);
  const output = JSON.stringify(result);
  for (const secret of [input.directory, input.key.source, ...Object.values(input.key.checks).flat(),
    ...input.key.closing, ...Object.values(input.key.not_yet).flat()]) assert.ok(!output.includes(secret));
});

test('successful receipt binds exact private bytes, including insignificant whitespace', t => {
  const input = setup(t);
  const first = verifyPrivateLessonKey(input);
  assert.equal(first.result, 'PASS');
  const hash = path => createHash('sha256').update(readFileSync(path)).digest('hex');
  assert.deepEqual(first.inputs, { key_sha256: hash(input.keyPath), cases_sha256: hash(input.casesPath) });
  writeFileSync(input.keyPath, Buffer.concat([readFileSync(input.keyPath), Buffer.from('\n')]));
  const keyChanged = verifyPrivateLessonKey(input);
  assert.equal(keyChanged.result, 'PASS');
  assert.notEqual(keyChanged.inputs.key_sha256, first.inputs.key_sha256);
  assert.equal(keyChanged.inputs.cases_sha256, first.inputs.cases_sha256);
  writeFileSync(input.casesPath, Buffer.concat([readFileSync(input.casesPath), Buffer.from(' ')]));
  const casesChanged = verifyPrivateLessonKey(input);
  assert.equal(casesChanged.result, 'PASS');
  assert.equal(casesChanged.inputs.key_sha256, keyChanged.inputs.key_sha256);
  assert.notEqual(casesChanged.inputs.cases_sha256, keyChanged.inputs.cases_sha256);
  assert.deepEqual(casesChanged.inputs, { key_sha256: hash(input.keyPath), cases_sha256: hash(input.casesPath) });
});

test('required private inputs never skip or pass when absent', t => {
  const input = setup(t);
  fail(verifyPrivateLessonKey(), 'key_path_required');
  fail(verifyPrivateLessonKey({ casesPath: input.casesPath }), 'key_path_required');
  fail(verifyPrivateLessonKey({ keyPath: input.keyPath }), 'cases_path_required');
  fail(verifyPrivateLessonKey({ ...input, keyPath: join(input.directory, 'absent') }), 'key_unreadable');
});

test('key kind, version and complete acceptance shape are mandatory', async t => {
  for (const [name, change, reason] of [
    ['synthetic kind', key => { key.kind = 'synthetic'; }, 'real_key_required'],
    ['wrong version', key => { key.lesson_version = 'different-version'; }, 'key_version_mismatch'],
    ['missing question', key => { delete key.checks[CHECK_IDS[0]]; }, 'invalid_key'],
    ['empty accepted forms', key => { key.checks[CHECK_IDS[0]] = []; }, 'invalid_key'],
    ['missing closing forms', key => { key.closing = []; }, 'invalid_key'],
  ]) await t.test(name, t => fail(verifyPrivateLessonKey(setup(t, change)), reason));
});

test('key rejection coverage is mandatory for every question and closing', async t => {
  await t.test('missing whole map', t => fail(verifyPrivateLessonKey(setup(t, key => {
    delete key.not_yet;
  })), 'key_rejection_coverage_incomplete'));
  for (const id of [...CHECK_IDS, 'closing']) await t.test(id, t => fail(verifyPrivateLessonKey(setup(t, key => {
    delete key.not_yet[id];
  })), 'key_rejection_coverage_incomplete'));
});

test('independent cases require the current version and complete positive/negative coverage', async t => {
  const scenarios = [
    ['wrong version', cases => { cases.lesson_version = 'different-version'; }, 'cases_version_mismatch'],
    ['missing question', cases => { delete cases.checks[CHECK_IDS[0]]; }, 'case_coverage_incomplete'],
    ['extra question', cases => { cases.checks['untrusted-private-id'] = forms('extra'); }, 'case_coverage_incomplete'],
    ['missing accepted', cases => { cases.checks[CHECK_IDS[0]].accepted = []; }, 'invalid_case_forms'],
    ['missing rejected', cases => { cases.checks[CHECK_IDS[0]].rejected = []; }, 'invalid_case_forms'],
    ['missing closing rejected', cases => { delete cases.closing.rejected; }, 'invalid_case_forms'],
  ];
  for (const [name, change, reason] of scenarios) await t.test(name, t => {
    const result = verifyPrivateLessonKey(setup(t, (_key, cases) => change(cases)));
    fail(result, reason);
    assert.ok(!JSON.stringify(result).includes('untrusted-private-id'));
  });
});

test('an incorrect positive key mapping fails independent accepted cases', t => {
  const result = verifyPrivateLessonKey(setup(t, key => {
    key.checks[CHECK_IDS[0]][0] = 'incorrect-private-answer-do-not-emit';
  }));
  fail(result, 'accepted_case_rejected');
  fail(result, 'unreviewed_key_acceptance');
  assert.ok(!JSON.stringify(result).includes('incorrect-private-answer-do-not-emit'));
  assert.ok(result.failures.some(failure => failure.id === CHECK_IDS[0] && failure.form_index === 0));
});

test('a closing key mapping must pass independent closing cases', t => {
  const result = verifyPrivateLessonKey(setup(t, key => { key.closing = ['incorrect-private-closing']; }));
  fail(result, 'accepted_case_rejected');
  assert.ok(result.failures.some(failure => failure.id === 'closing' && failure.form_index === 0));
});

test('a negative example that matches after normalization fails', t => {
  const result = verifyPrivateLessonKey(setup(t, (key, cases) => {
    const wrong = `  ${key.checks[CHECK_IDS[0]][0].toUpperCase().replace(' · ', '|')}  `;
    key.not_yet[CHECK_IDS[0]] = [wrong];
    cases.checks[CHECK_IDS[0]].rejected = [wrong];
  }));
  fail(result, 'rejected_case_accepted');
  fail(result, 'key_rejection_accepted');
});

test('extra unreviewed accepted and rejected key forms cannot pass', t => {
  const result = verifyPrivateLessonKey(setup(t, key => {
    key.checks[CHECK_IDS[0]].push('unreviewed-private-acceptance');
    key.not_yet[CHECK_IDS[0]].push('unreviewed-private-rejection');
  }));
  fail(result, 'unreviewed_key_acceptance');
  fail(result, 'unreviewed_key_rejection');
});

test('matching uses the production normalizer rather than a second evaluator', t => {
  const result = verifyPrivateLessonKey(setup(t, (_key, cases) => {
    for (const group of [...Object.values(cases.checks), cases.closing]) {
      group.accepted = group.accepted.map(value => ` ${value.toUpperCase().replace(' · ', ' | ')} `);
      group.rejected = group.rejected.map(value => ` ${value.toUpperCase().replace(' · ', ' | ')} `);
    }
  }));
  assert.equal(result.result, 'PASS');
});

test('a relabelled public synthetic answer cannot pass as a real key', t => {
  const synthetic = JSON.parse(readFileSync(syntheticPath, 'utf8'));
  const result = verifyPrivateLessonKey(setup(t, (key, cases) => {
    key.checks[CHECK_IDS[0]] = [...synthetic.checks[CHECK_IDS[0]]];
    cases.checks[CHECK_IDS[0]].accepted = [...synthetic.checks[CHECK_IDS[0]]];
  }));
  fail(result, 'synthetic_key_overlap');
});

test('private input handling rejects public files, links, wide permissions and oversized data', async t => {
  await t.test('repository file', t => {
    const input = setup(t);
    fail(verifyPrivateLessonKey({ ...input, keyPath: syntheticPath }), 'key_outside_repository_required');
  });
  await t.test('symlink', t => {
    const input = setup(t); const link = join(input.directory, 'private-link'); symlinkSync(input.keyPath, link);
    fail(verifyPrivateLessonKey({ ...input, keyPath: link }), 'key_regular_file_required');
  });
  await t.test('directory', t => {
    const input = setup(t);
    fail(verifyPrivateLessonKey({ ...input, keyPath: input.directory }), 'key_regular_file_required');
  });
  await t.test('wide permissions', t => {
    const input = setup(t); chmodSync(input.casesPath, 0o644);
    fail(verifyPrivateLessonKey(input), 'cases_private_permissions_required');
  });
  await t.test('oversized file', t => {
    const input = setup(t); writeFileSync(input.keyPath, 'x'.repeat(128 * 1024 + 1));
    fail(verifyPrivateLessonKey(input), 'key_too_large');
  });
});

test('CLI fails closed and never prints answer content, parser errors or private paths', t => {
  const input = setup(t);
  writeFileSync(input.keyPath, '{invalid-private-json-do-not-emit');
  const result = spawnSync(process.execPath, [verifier, '--key', input.keyPath, '--cases', input.casesPath], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  privateCliOutput(result, input);
  fail(JSON.parse(result.stdout), 'key_invalid_json');
  assert.ok(!result.stdout.includes(input.directory));
  assert.ok(!result.stdout.includes('invalid-private-json-do-not-emit'));
  for (const args of [[], ['--key', input.keyPath], ['--key', input.keyPath, '--key', input.casesPath]]) {
    const missing = spawnSync(process.execPath, [verifier, ...args], { encoding: 'utf8' });
    assert.equal(missing.status, 1);
    privateCliOutput(missing, input);
    fail(JSON.parse(missing.stdout), 'explicit_key_and_cases_paths_required');
  }
});

test('CLI succeeds only for the complete two-file input', t => {
  const input = setup(t);
  const result = spawnSync(process.execPath, [verifier, '--cases', input.casesPath, '--key', input.keyPath], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  privateCliOutput(result, input);
  assert.equal(JSON.parse(result.stdout).result, 'PASS');
  assert.ok(!result.stdout.includes(input.directory));
  assert.ok(!result.stdout.includes(input.key.checks[CHECK_IDS[0]][0]));
});

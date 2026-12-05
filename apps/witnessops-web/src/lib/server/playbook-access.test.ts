import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkPlaybookMounts } from "./playbook-storage";
import { accessSeconds, challengeSeconds, hasBookAccess, makeChallenge, redeemChallenge } from "./playbook-access";

test("playbook codes are bound to the challenge, time limited, attempt limited and single use", t => {
  const dir = mkdtempSync(join(tmpdir(), "book-access-"));
  const path = join(dir, "access.sqlite");
  writeFileSync(path, "", { mode: 0o600 });
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const a = makeChallenge(path);
  const b = makeChallenge(path, a.id);
  assert.equal(redeemChallenge(path, a.id, a.code), null);
  const wrong = b.code === "00000000" ? "00000001" : "00000000";
  for (let i = 0; i < 5; i++) assert.equal(redeemChallenge(path, b.id, wrong), null);
  assert.equal(redeemChallenge(path, b.id, b.code), null);
  const c = makeChallenge(path);
  assert.equal(redeemChallenge(path, undefined, c.code), null);
  const token = redeemChallenge(path, c.id, c.code);
  assert.ok(token && hasBookAccess(path, token));
  assert.equal(redeemChallenge(path, c.id, c.code), null);
  const d = makeChallenge(path);
  const now = Date.now();
  const clock = t.mock.method(Date, "now", () => now + (challengeSeconds + 1) * 1000);
  assert.equal(redeemChallenge(path, d.id, d.code), null);
  clock.mock.mockImplementation(() => now + (accessSeconds + 1) * 1000);
  assert.equal(hasBookAccess(path, token), false);
});

test("opening absent Playbook state never creates it", t => {
  const dir = mkdtempSync(join(tmpdir(), "book-absent-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  assert.throws(() => makeChallenge(join(dir, "absent.sqlite")));
  assert.deepEqual(readdirSync(dir), []);
});

test("requires distinct directory binds on one disk with the intended modes", () => {
  const valid = "41 20 8:16 /private-books /data/private-books ro - ext4 /dev/x rw\n" +
    "42 20 8:16 /playbook-access /data/playbook-access rw - ext4 /dev/x rw";
  checkPlaybookMounts(valid);
  for (const invalid of ["", valid.split("\n")[0], valid + "\n" + valid,
    valid.replace("books ro", "books rw"), valid.replace("access rw", "access ro"),
    valid.replace("8:16", "8:32"), valid.replace("/private-books ", "/ "),
    valid.replace("ext4", "overlay")]) assert.throws(() => checkPlaybookMounts(invalid));
});

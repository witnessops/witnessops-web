import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

test("former homepage book anchors switch to dedicated English and Polish reading pages", () => {
  const script = readFileSync(resolve(__dirname, "../../../public/wo-v7/ui.js"), "utf8");
  assert.ok(script.includes("#book-heading"));
  for (const prefix of ["", "/pl"]) {
    assert.ok(script.includes("'" + prefix + "/books/sovereign-human-playbook'"));
  }
  const page = readFileSync(resolve(__dirname, "playbook-page.tsx"), "utf8");
  assert.equal((page.match(/<h1/g) || []).length, 1);
  assert.match(page, /<PlaybookGate polish=\{polish\}/);
  assert.match(page, /playbook-cover-v7b-decf4f59\.png/);
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const source = (name: string) => readFileSync(resolve(__dirname, name), "utf8");

test("home leads with the assessment and offers a localized Playbook link after the deliverables", () => {
  const home = source("simple-homepage.tsx");
  assert.ok(home.indexOf("<h1") < home.indexOf("<h2"));
  assert.ok(home.indexOf("home-get-heading") < home.indexOf("playbook-teaser-heading"));
  assert.match(home, /\/pl\/books\/sovereign-human-playbook/);
  assert.match(home, /\/books\/sovereign-human-playbook/);
  assert.doesNotMatch(home, /PlaybookGate/);
});

test("Playbook page retains the gate (which carries the privacy line) and existing cover", () => {
  const page = source("playbook-page.tsx");
  assert.equal((page.match(/<h1/g) || []).length, 1);
  assert.match(page, /<PlaybookGate polish=\{polish\}/);
  assert.match(page, /playbook-cover-v7b-decf4f59\.png/);
});

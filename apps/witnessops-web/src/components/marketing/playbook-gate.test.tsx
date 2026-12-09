import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlaybookField, PlaybookGate, playbookErrorMessage } from "./playbook-gate";

test("email and code fields have associated labels, identity and mobile sizing", () => {
  for (const sent of [false, true]) {
    const name = sent ? "code" : "email";
    const html = renderToStaticMarkup(createElement(PlaybookField, {
      id: `test-${name}`, sent, polish: false, value: "", onChange() {},
    }));
    assert.match(html, new RegExp(`for="test-${name}"`));
    assert.match(html, new RegExp(`id="test-${name}"`));
    assert.match(html, new RegExp(`name="${name}"`));
    assert.match(html, /min-h-11 w-full/);
    assert.match(html, /text-base/);
  }
  assert.match(renderToStaticMarkup(createElement(PlaybookGate)), /aria-busy="false"/);
});

test("errors use safe server messages or status-specific localized fallbacks", () => {
  assert.equal(playbookErrorMessage(400, false, false, "Enter a valid email address."), "Enter a valid email address.");
  assert.equal(playbookErrorMessage(400, false, false, "unsafe server detail"), "Enter a valid email address.");
  assert.match(playbookErrorMessage(400, true, true), /Kod jest błędny/);
  assert.match(playbookErrorMessage(429, false, false), /Too many attempts/);
  assert.match(playbookErrorMessage(429, false, true), /Zbyt wiele prób/);
  assert.equal(playbookErrorMessage(503, false, false, "We couldn’t send the code. Please try again later."), "We couldn’t send the code. Please try again later.");
  assert.match(playbookErrorMessage(503, false, true, "unsafe server detail"), /tymczasowo niedostępny/);
});

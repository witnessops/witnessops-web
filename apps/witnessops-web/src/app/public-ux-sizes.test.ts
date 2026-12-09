import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const read = (path: string) => readFileSync(resolve(__dirname, path), "utf8");

test("public information links have inline and standalone target sizes", () => {
  const css = read("globals.css");
  assert.match(css, /p a[^}]+min-height: 24px; padding-block: 2px/);
  assert.match(css, /\.sized-link-row a[^}]+inline-flex[^}]+align-items: center[^}]+min-height: 44px/);
});

test("mobile labels, docs toolbar, placeholders and sample video retain their bounds", () => {
  const docs = read("../components/docs/docs-chrome.module.css");
  assert.match(docs, /\.searchButton, \.browseButton[^}]+min-height: 44px/);
  // Below 1024px the utility links collapse, but full docs search stays reachable from the toolbar.
  assert.match(docs, /\.utilityLinks, \.searchButton kbd \{ display: none; \}/);
  assert.doesNotMatch(docs, /\.searchButton \{ display: none; \}|\.utilityLinks, \.searchButton \{ display: none; \}/);
  assert.match(docs, /text-\[10px\][\s\S]*font-size: 12px/);
  const library = read("(library)/library/skill-library.module.css");
  assert.match(library, /\.cardTop[^}]+\.cardCta[^}]+font-size: 12px/);
  const research = read("research/research-home.module.css");
  assert.match(research, /\.diagramLabel[^}]+font: 400 12px/);
  const form = read("(marketing)/contact/contact-form.tsx");
  assert.match(form, /placeholder:text-text-muted/);
  assert.doesNotMatch(form, /placeholder:text-text-secondary/);
  const video = read("../components/marketing/sample-cases-header-animation.tsx");
  assert.match(video, /h-full w-full max-w-full object-cover/);
  assert.doesNotMatch(video, /translate-x-\[22%\]/);
});

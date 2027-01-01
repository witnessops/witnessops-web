import assert from "node:assert/strict";
import test from "node:test";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PathnameContext } from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";

import { Navbar } from "./navbar";

const router = { back() {}, forward() {}, refresh() {}, push() {}, replace() {}, prefetch() {} };

function renderNavbar(pathname: string, appUrl: string | null): string {
  return renderToStaticMarkup(
    createElement(AppRouterContext.Provider, { value: router },
      createElement(PathnameContext.Provider, { value: pathname },
        createElement(Navbar, {
          appUrl,
          links: [],
          cta: { label: "Unused", href: "/contact", variant: "primary" },
          announcement: { enabled: false, text: "", href: "" },
        }) as ReactNode,
      ),
    ),
  );
}

function mobileMenu(html: string): string {
  const start = html.indexOf('id="witnessops-mobile-menu"');
  assert.notEqual(start, -1, "mobile menu is rendered");
  return html.slice(start);
}

function accountActions(html: string): string {
  const match = html.match(/<div data-mobile-account-actions[^>]*>([\s\S]*?)<\/div>/);
  assert.ok(match, "mobile account actions are rendered");
  return match[1];
}

test("Polish mobile menu exposes the existing configured login and keeps one review CTA", () => {
  const html = renderNavbar("/pl", "https://app.example.test/");
  const mobile = mobileMenu(html);
  assert.equal((mobile.match(/data-mobile-login/g) ?? []).length, 1);
  assert.match(mobile, /<a(?=[^>]*href="https:\/\/app\.example\.test\/login")(?=[^>]*data-mobile-login)[^>]*>Zaloguj się<\/a>/);
  assert.equal((accountActions(mobile).match(/Zapytaj o ocenę bezpieczeństwa/g) ?? []).length, 1);
  assert.match(html.slice(0, html.indexOf('id="witnessops-mobile-menu"')), /href="https:\/\/app\.example\.test\/login"[^>]*>Zaloguj się<\/a>/);
});

test("Polish mobile menu keeps login absent without a configured app", () => {
  const mobile = mobileMenu(renderNavbar("/pl", null));
  assert.doesNotMatch(mobile, /data-mobile-login|Zaloguj się|\/login/);
  assert.equal((accountActions(mobile).match(/Zapytaj o ocenę bezpieczeństwa/g) ?? []).length, 1);
});

test("English mobile navigation keeps login in the panel footer below the single CTA", () => {
  const mobile = mobileMenu(renderNavbar("/", "https://app.example.test/"));
  assert.doesNotMatch(mobile, /Zaloguj się/);
  assert.equal((mobile.match(/data-mobile-login/g) ?? []).length, 1);
  assert.match(mobile, /<a(?=[^>]*href="https:\/\/app\.example\.test\/login")[^>]*>Log in<\/a>/);
  assert.equal((accountActions(mobile).match(/Request a security assessment/g) ?? []).length, 1);
  assert.doesNotMatch(accountActions(mobile), /data-mobile-login/);
  assert.ok(mobile.indexOf("data-mobile-login") > mobile.indexOf("data-mobile-language-link"));
  assert.doesNotMatch(mobile, /href="\/pricing"|href="\/check"|href="\/early-access"|href="\/about"/);
  // About became Docs (footer bundle B, Design 2026-11-13); the site is dark only, so no theme control.
  assert.match(mobile, /href="\/docs"[^>]*><span[^>]*>Docs<\/span>/);
  assert.doesNotMatch(mobile, /data-theme-toggle|data-theme-choice/);
});

for (const [locale, academy, playbook, description] of [
  ["/", "WitnessOps Academy", "/books/sovereign-human-playbook", "Explore ideas for working with AI."],
  ["/pl", "WitnessOps Academy (EN)", "/pl/books/sovereign-human-playbook", "Poznaj idee dotyczące pracy z AI."],
]) {
  test(`mobile education links are top-level for ${locale}`, () => {
    const mobile = mobileMenu(renderNavbar(locale, null));
    assert.equal((mobile.match(/https:\/\/academy\.witnessops\.com\//g) ?? []).length, 1);
    assert.ok(mobile.includes(academy));
    assert.equal(mobile.split(`href="${playbook}"`).length - 1, 1);
    assert.ok(mobile.includes(description));
    assert.ok(mobile.indexOf(`href="${playbook}"`) > mobile.indexOf('id="witnessops-mobile-menu-explore"'));
  });
}

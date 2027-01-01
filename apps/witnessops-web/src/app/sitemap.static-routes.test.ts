import assert from "node:assert/strict";
import test from "node:test";

import sitemap from "./sitemap";
import { canonicalUrl } from "@/lib/public-seo";
import { WITHDRAWN_OFFER_PATHS, WITHDRAWN_SAMPLE_PATHS } from "@/lib/withdrawn-offer-routes";

const REQUIRED_PUBLIC_SITEMAP_ROUTES = [
  "/automation",
  "/pl/automatyzacja",
  "/catalog",
  "/pl/catalog",
  "/pl/reviews",
  "/pl/reviews/agent-action-security-review",
  "/reviews/agent-action-security-review",
  "/how-it-works",
  "/about",
  "/chronicles",
  "/chronicles/001-the-unauthorized-feline",
  "/chronicles/002-sir-whiskers-opens-a-pull-request",
  "/chronicles/003-the-meeting-nobody-authorized",
  "/chronicles/004-the-agent-who-scheduled-a-meeting-with-himself",
  "/chronicles/005-the-dashboard-that-never-was",
  "/chronicles/006-before-the-cut",
  "/chronicles/007-the-agent-was-debugging",
  "/chronicles/2040-the-scope-escalation",
  "/contact",
  "/pl/contact",
  "/library",
  "/media-kit",
  "/review/sample-cases",
  "/review/sample-cases/ai-agent-action-proof-run",
  "/review/sample-cases/witnessed-crm-status-change",
  "/pl/library",
  "/review/sample-cases/approval-gated-containment",
  "/review/sample-cases/privileged-access-grant",
] as const;

const EXCLUDED_SITEMAP_ROUTES = [
  // 301 to /reviews/agent-action-security-review (2026-11-13 cleanup).
  "/reviews",
  "/pricing",
  "/review/withdrawn-sample",
  "/pl/review/withdrawn-sample",
  "/pl/catalog/offsec-external-exposure",
  "/catalog/offsec-external-exposure",
  "/reviews/external-attack-surface-review",
  "/pl/reviews/external-attack-surface-review",
  "/review/sample-cases/external-exposure-assessment",
  "/catalog/offsec",
  "/catalog/operator-platform",
  "/access-change-proof-run",
  "/pl/catalog/offsec-pilot",
  "/catalog/sbom-min-elements",
  "/verify/skill",
  "/catalog/workflows",
  "/catalog/professional-public-footprint-audit",
  "/pl/catalog/professional-public-footprint-audit",
  "/customer-security-review",
  "/pl/customer-security-review",
  "/catalog/automation-repair",
  "/pl/catalog/automation-repair",
  "/catalog/offsec-local-audit",
  "/catalog/offsec-launch-ready",
  "/catalog/offsec-custody-ops",
  "/catalog/offsec-incident-ready",
  "/pl/catalog/offsec-local-audit",
  "/pl/catalog/offsec-launch-ready",
  "/pl/catalog/offsec-custody-ops",
  "/pl/catalog/offsec-incident-ready",
  "/review/sample-cases/local-server-security-review",
  "/review/sample-cases/launch-readiness-review",
  "/review/sample-cases/custody-wallet-ops-review",
  "/review/sample-cases/incident-readiness-review",
  "/review/sample-cases/customer-security-review-sprint",
  "/review/request",
  "/pl/review/request",
] as const;

test("sitemap includes both Playbook pages with language alternates", async () => {
  const entries = await sitemap();
  for (const path of ["/books/sovereign-human-playbook", "/pl/books/sovereign-human-playbook"]) {
    const entry = entries.find(item => item.url === `https://witnessops.com${path}`);
    assert.ok(entry);
    assert.equal(entry.alternates?.languages?.pl, "https://witnessops.com/pl/books/sovereign-human-playbook");
  }
});

test("sitemap includes canonical public buyer routes", async () => {
  const entries = await sitemap();
  const urls = new Set(entries.map(({ url }) => url));

  for (const route of REQUIRED_PUBLIC_SITEMAP_ROUTES) {
    assert.ok(
      urls.has(canonicalUrl(route)),
      `Expected sitemap to include ${route}`,
    );
  }
});

test("sitemap excludes redirects, private previews, and unresolved commercial routes", async () => {
  const entries = await sitemap();
  const urls = new Set(entries.map(({ url }) => url));

  for (const route of EXCLUDED_SITEMAP_ROUTES) {
    assert.ok(
      !urls.has(canonicalUrl(route)),
      `Expected sitemap to exclude ${route}`,
    );
  }

  for (const route of [...WITHDRAWN_OFFER_PATHS, ...WITHDRAWN_SAMPLE_PATHS]) {
    assert.ok(
      !urls.has(canonicalUrl(route)),
      `Expected sitemap to omit retired route ${route}`,
    );
  }
});

test("sitemap URLs and reciprocal language targets stay on the canonical apex", async () => {
  const entries = await sitemap();
  const byUrl = new Map(entries.map((entry) => [entry.url, entry]));

  assert.equal(byUrl.size, entries.length, "Sitemap must not contain duplicate URLs");

  for (const entry of entries) {
    assert.match(entry.url, /^https:\/\/witnessops\.com(?:\/|$)/);
    assert.doesNotMatch(entry.url, /[?#]/);

    const languages = entry.alternates?.languages;
    if (!languages) continue;

    assert.deepEqual(Object.keys(languages).sort(), ["en", "pl", "x-default"]);
    for (const target of [languages.en, languages.pl]) {
      assert.equal(typeof target, "string");
      const reciprocal = byUrl.get(String(target));
      assert.ok(reciprocal, `Missing sitemap hreflang target ${String(target)}`);
      assert.deepEqual(reciprocal.alternates?.languages, languages);
    }
    assert.equal(languages["x-default"], languages.en);
  }
});

test("sitemap carries no essay author data", async () => {
  const entries = await sitemap();
  const serialized = JSON.stringify(entries);
  assert.equal(serialized.includes("Karol"), false);
  assert.equal(serialized.includes("Stefański"), false);
  assert.ok(entries.some((entry) => entry.url.endsWith("/articles/when-civilization-can-no-longer-understand-itself")));
});

test("sitemap omits freshness dates without an explicit modification contract", async () => {
  const entries = await sitemap();

  assert.ok(entries.length > 0, "Sitemap must remain populated");
  for (const entry of entries) {
    assert.equal(
      Object.hasOwn(entry, "lastModified"),
      false,
      `${entry.url} must not expose a filesystem or build timestamp as page freshness`,
    );
  }
});

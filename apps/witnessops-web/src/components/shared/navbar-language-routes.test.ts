import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";
import { PRIMARY_OFFER } from "@/lib/commercial-truth";
import { localizedHref, localizedPath, POLISH_PUBLIC_NAV } from "@/lib/public-i18n";
import {
  ACADEMY_PUBLIC_HREF, COMMUNITY_PUBLIC_HREF, PUBLIC_SERVICE_DISCOVERY_ENABLED, publicServiceLinks,
  PUBLIC_NAV_LINKS, PUBLIC_NAV_GROUPS, POLISH_NAV_LINKS, POLISH_NAV_GROUPS,
} from "./public-nav-groups";

const navbar = readFileSync(resolve(__dirname, "navbar.tsx"), "utf-8");
test("primary navigation exposes the service catalogue and exploration groups with direct Research and Docs", () => {
  assert.equal(PUBLIC_SERVICE_DISCOVERY_ENABLED, true);
  for (const groups of [PUBLIC_NAV_GROUPS, POLISH_NAV_GROUPS]) {
    const destinations = groups.flatMap((group) => group.links.map((link) => link.href));
    assert.ok(destinations.includes(ACADEMY_PUBLIC_HREF));
    assert.ok(destinations.includes(COMMUNITY_PUBLIC_HREF));
  }
  assert.deepEqual(PUBLIC_NAV_LINKS.map((link) => [link.label, link.href]), [["Research", "/research"], ["Docs", "/docs"]]);
  assert.deepEqual(PUBLIC_NAV_GROUPS.map((group) => [group.label, group.links.map((link) => link.href)]), [
    ["Services", ["/catalog", "/reviews/agent-action-security-review", "/how-it-works", "/review/sample-cases", "/review/request"]],
    ["Explore", [ACADEMY_PUBLIC_HREF, COMMUNITY_PUBLIC_HREF, "/chronicles", "/company", "/security"]],
  ]);
  const destinations = PUBLIC_NAV_GROUPS.flatMap((group) => group.links.map((link) => link.href));
  for (const href of ["/early-access", "/reviews", "/pricing", "/check", "/about", "/verify", "/docs/assistant"]) {
    assert.ok(!destinations.includes(href), `Retired destination still in navigation: ${href}`);
  }
  assert.doesNotMatch(navbar, /ThemeToggle/);
  assert.match(navbar, /DesktopNavbarMenu/);
  assert.equal(PRIMARY_OFFER.name.en, "AI Agent Tools & Access Review");
  assert.match(navbar, /POLISH_PUBLIC_NAV\.cta\.label/);
  assert.equal(POLISH_PUBLIC_NAV.cta.label, "Zapytaj o ocenę bezpieczeństwa");
  assert.equal(POLISH_PUBLIC_NAV.cta.href, "/pl/review/request");
});

test("service discovery links target the two public entrances with localized access guidance", () => {
  for (const locale of ["en", "pl"] as const) {
    assert.deepEqual(publicServiceLinks(locale, false), []);
    assert.deepEqual(publicServiceLinks(locale, true).map((link) => link.href), [
      "https://academy.witnessops.com/", "https://community.witnessops.com/",
    ]);
  }
  assert.match(publicServiceLinks("en", true)[0].description, /approved pilot place/);
  assert.match(publicServiceLinks("en", true)[1].description, /Private rooms require membership/);
  assert.match(publicServiceLinks("pl", true)[0].label, /\(EN\)$/);
  assert.equal(publicServiceLinks("pl", true)[1].label, "Społeczność WitnessOps");
});

test("shared navigation preserves Polish destinations and labels English-only content", () => {
  assert.match(navbar, /POLISH_NAV_GROUPS/);
  assert.match(navbar, /href: POLISH_PUBLIC_NAV\.cta\.href/);
  assert.deepEqual(POLISH_NAV_LINKS.map((link) => link.href), ["/research", "/pl/docs"]);
  assert.deepEqual(POLISH_NAV_GROUPS.flatMap((group) => group.links.map((link) => link.href)), [
    "/pl/catalog", "/pl/reviews/agent-action-security-review", "/pl/why-witnessops", "/review/sample-cases", "/pl/review/request",
    ACADEMY_PUBLIC_HREF, COMMUNITY_PUBLIC_HREF, "/chronicles", "/pl/company", "/pl/security",
  ]);
  for (const group of POLISH_NAV_GROUPS) {
    for (const link of group.links) {
      if (!link.href.startsWith("/pl/") && link.href !== COMMUNITY_PUBLIC_HREF) assert.match(link.label, /\(EN\)$/);
    }
  }
});

test("Check a Skill remains absent from shared navigation", () => {
  assert.doesNotMatch(navbar, /\/verify\/skill/);
  assert.doesNotMatch(navbar, /Check a skill/i);
  assert.doesNotMatch(navbar, /productJourneyNav/);
});

test("language switch preserves every approved paired buyer route", () => {
  for (const [english, polish] of [
    ["/", "/pl"],
    ["/catalog", "/pl/catalog"],
    ["/customer-security-review", "/pl/customer-security-review"],
    ["/library", "/pl/library"],
    ["/why-witnessops", "/pl/why-witnessops"],
    ["/review/request", "/pl/review/request"],
    ["/privacy", "/pl/privacy"],
    ["/terms", "/pl/terms"],
    ["/security", "/pl/security"],
  ]) {
    assert.equal(localizedPath(english, "pl"), polish);
    assert.equal(localizedPath(polish, "en"), english);
  }
  assert.equal(localizedPath("/how-it-works", "pl"), "/pl", "Unpaired pages fall back to the other locale's home.");
});

test("request language switch preserves current and historical offer queries", () => {
  for (const offerQuery of [
    "offerId=agent-tools-access-review&offer=AI+Agent+Tools+%26+Access+Review",
    "offerId=bounded-workflow-review&offer=Agent+Action+Security+Review",
  ]) {
    assert.equal(
      localizedHref("/review/request", offerQuery, "pl"),
      `/pl/review/request?${offerQuery}`,
    );
    assert.equal(
      localizedHref("/pl/review/request", offerQuery, "en"),
      `/review/request?${offerQuery}`,
    );
  }
});

test("PL-only docs leaves switch to real English routes", () => {
  for (const slug of [
    "understand-the-service",
    "how-witnessops-works",
    "what-you-receive",
    "how-receipts-work",
    "evidence-and-limitations",
    "buyer-approver-guide",
    "is-witnessops-right-for-this",
    "what-you-need-to-provide",
  ]) {
    assert.equal(
      localizedPath(`/pl/docs/${slug}`, "en"),
      "/docs",
      `${slug} must fall back to the real English docs hub`,
    );
    assert.equal(
      localizedHref(`/pl/docs/${slug}`, "source=pl-leaf", "en"),
      "/docs",
      `${slug} fallback must not carry leaf-only query context`,
    );
  }

  for (const slug of ["faq", "glossary"]) {
    assert.equal(localizedPath(`/pl/docs/${slug}`, "en"), `/docs/${slug}`);
    assert.equal(localizedPath(`/docs/${slug}`, "pl"), `/pl/docs/${slug}`);
  }
});

test("Polish chrome keeps its logo on the Polish home route", () => {
  assert.match(navbar, /const logoHref = polish \? "\/pl" : "\/"/);
});

test("tablet uses the compact navigation instead of overflowing desktop links", () => {
  const mobileNavbar = readFileSync(
    resolve(__dirname, "mobile-navbar-menu.tsx"),
    "utf-8",
  );

  assert.match(navbar, /hidden items-center gap-4 lg:flex/);
  assert.match(mobileNavbar, /lg:hidden/);
});

test("mobile header uses the canonical horizontal lockup without a live wordmark", () => {
  assert.match(navbar, /alt="WitnessOps"/);
  assert.match(navbar, /witnessops-horizontal-black\.svg/);
  assert.match(navbar, /witnessops-horizontal-white\.svg/);
  assert.match(navbar, /aria-label=\{polish \? "WitnessOps: strona główna" : "WitnessOps home"\}/);
  assert.match(navbar, /mobile-brand-navbar/);
  assert.doesNotMatch(navbar, /WitnessOpsMark/);
  assert.doesNotMatch(navbar, /HOME_BRAND_LINE/);
  assert.doesNotMatch(navbar, />\s*WitnessOps\s*</);
});

test("mobile menu is a viewport-bounded scrolling sheet with one primary action", () => {
  const mobileNavbar = readFileSync(
    resolve(__dirname, "mobile-navbar-menu.tsx"),
    "utf-8",
  );

  assert.match(mobileNavbar, /className="contents"/);
  assert.match(mobileNavbar, /absolute inset-x-0 top-full/);
  assert.match(
    mobileNavbar,
    /max-h-\[calc\(100dvh-var\(--app-navbar-height,72px\)\)\]/,
  );
  assert.match(mobileNavbar, /overflow-y-auto overscroll-contain/);
  assert.match(mobileNavbar, /env\(safe-area-inset-bottom\)/);
  assert.match(mobileNavbar, /acquireBodyScrollLock/);
  assert.match(mobileNavbar, /releaseBodyScrollLock\(\)/);
  assert.match(mobileNavbar, /inline-flex h-12 items-center border-l-2/);
  assert.match(mobileNavbar, /inline-flex h-12 items-center border-t/);
  assert.doesNotMatch(navbar, /assistantLink=/);
  assert.equal(
    mobileNavbar.match(/<CtaButton/g)?.length,
    1,
    "The mobile sheet must contain exactly one primary action",
  );
  assert.doesNotMatch(mobileNavbar, /\/pricing/);
  assert.doesNotMatch(mobileNavbar, /ThemeToggle/, "The site is dark only; the mobile menu has no theme toggle.");
  assert.match(mobileNavbar, /data-mobile-language-link/);
  assert.match(mobileNavbar, /labelClassName="inline-block -translate-y-px"/);
});

test("English public navigation uses Request a security assessment as the primary action", () => {
  assert.doesNotMatch(navbar, /homepageNativeChrome/);
  assert.match(navbar, /getDesktopCtaClassName/);
  assert.match(navbar, /label: "Request a security assessment",\s+href: "\/review\/request",\s+variant: "primary"/);
  assert.doesNotMatch(navbar, /label: "Discuss a review"/);
  assert.doesNotMatch(navbar, /bg-text-primary text-surface-bg/);
  assert.doesNotMatch(navbar, /#2b2b25|#37372f/);
});

test("grouped navigation keeps the single primary review action", () => {
  const mobile = readFileSync(resolve(__dirname, "mobile-navbar-menu.tsx"), "utf-8");
  assert.match(mobile, /variant=\{\(cta.variant as/);
  assert.doesNotMatch(mobile, /rounded-md bg-text-primary/);
  assert.match(navbar, /label: "Request a security assessment"/);
  assert.doesNotMatch(navbar, /label: "Discuss a review"/);
  assert.doesNotMatch(navbar, /label: "Start a free check"/);
});

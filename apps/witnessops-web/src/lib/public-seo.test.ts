import assert from "node:assert/strict";
import test from "node:test";

import {
  CANONICAL_ORIGIN,
  PUBLIC_LANGUAGE_PAIRS,
  canonicalUrl,
  languageAlternates,
  languagePairForPath,
  homepageReviewsJsonLd,
  agentActionServiceJsonLd,
  organizationJsonLd,
  publicExposureBreadcrumbJsonLd,
  publicExposureServiceJsonLd,
  websiteJsonLd,
} from "./public-seo";
import { WITHDRAWN_OFFER_PATHS, WITHDRAWN_SAMPLE_PATHS } from "./withdrawn-offer-routes";

test("canonical URLs always use the HTTPS apex and drop query tracking", () => {
  assert.equal(CANONICAL_ORIGIN, "https://witnessops.com");
  assert.equal(canonicalUrl("/"), "https://witnessops.com");
  assert.equal(canonicalUrl("/catalog?utm_source=test"), "https://witnessops.com/catalog");
  assert.equal(canonicalUrl("https://www.witnessops.com/pl#offer"), "https://witnessops.com/pl");
});

test("language pairs are unique, reciprocal, self-referencing, and absolute", () => {
  const seen = new Set<string>();

  for (const pair of PUBLIC_LANGUAGE_PAIRS) {
    assert.equal(seen.has(pair.en), false, `duplicate EN path ${pair.en}`);
    assert.equal(seen.has(pair.pl), false, `duplicate PL path ${pair.pl}`);
    seen.add(pair.en);
    seen.add(pair.pl);

    assert.deepEqual(languagePairForPath(pair.en), pair);
    assert.deepEqual(languagePairForPath(pair.pl), pair);
    assert.deepEqual(languageAlternates(pair.en, pair), {
      canonical: canonicalUrl(pair.en),
      languages: {
        en: canonicalUrl(pair.en),
        pl: canonicalUrl(pair.pl),
        "x-default": canonicalUrl(pair.en),
      },
    });
  }
});

test("homepage review data describes agreed scope without a schema price field", () => {
  const data = homepageReviewsJsonLd();
  const offers = data.itemListElement.map((entry) => entry.item.offers);
  assert.deepEqual(offers.map((offer) => offer.description), ["Scope and fee are agreed in writing before any testing starts."]);
  assert.equal(data.itemListElement[0]?.item.name, "AI Agent Red Teaming");
  assert.ok(offers.every((offer) => !Object.hasOwn(offer, "price") && !Object.hasOwn(offer, "priceCurrency")));
});

test("active detail structured data keeps scope, the public fee and agreed timing", () => {
  for (const locale of ["en", "pl"] as const) {
    const service = agentActionServiceJsonLd(locale);
    assert.equal(service.name, locale === "pl" ? "Red teaming agentów AI" : "AI Agent Red Teaming");
    assert.equal(service.serviceType, locale === "pl" ? "Testy bezpieczeństwa agentów AI" : "AI Agent Security Testing");
    assert.equal(service.url, canonicalUrl(`${locale === "pl" ? "/pl" : ""}/reviews/agent-action-security-review`));
    assert.deepEqual(service.offers, {
      "@type": "Offer",
      url: service.url,
      description: locale === "en"
        ? "Scope and fee are agreed in writing before any testing starts. Scope, fee, capacity and timing are confirmed in the signed statement of work. Testing requires written authorisation."
        : "Zakres i wynagrodzenie uzgadniamy pisemnie przed rozpoczęciem testów. Zakres, cenę, dostępność i termin potwierdzamy w podpisanej umowie o zakresie prac (SOW). Testy wymagają pisemnego upoważnienia.",
    });
    assert.equal(Object.hasOwn(service.offers, "price"), false);
    assert.doesNotMatch(JSON.stringify(service), /AggregateOffer|lowPrice|1900|10 working days|agent-tools-access-review/);
  }
});

test("paired pages keep en, pl and x-default, and withdrawn pages have none", () => {
  assert.deepEqual(languagePairForPath("/contact"), {
    en: "/contact",
    pl: "/pl/contact",
  });
  assert.equal(languagePairForPath("/review/request"), undefined);
  for (const path of [...WITHDRAWN_OFFER_PATHS, ...WITHDRAWN_SAMPLE_PATHS]) {
    assert.equal(languagePairForPath(path), undefined, path);
  }
});

test("structured trust data is factual and syntactically serializable", () => {
  const service = publicExposureServiceJsonLd("en");
  const breadcrumbs = publicExposureBreadcrumbJsonLd("en");
  const documents = [organizationJsonLd, websiteJsonLd, service, breadcrumbs];

  for (const document of documents) {
    assert.doesNotThrow(() => JSON.parse(JSON.stringify(document)));
  }
  assert.equal(organizationJsonLd.name, "WitnessOps");
  assert.equal("legalName" in organizationJsonLd, false);
  assert.equal(service.name, "External Attack Surface Review");
  assert.match(service.description, /no longer available for new engagements/i);
  assert.match(service.description, /not a penetration test/i);
  assert.equal(service.offers.availability, "https://schema.org/Discontinued");
  assert.match(service.offers.description, /No longer available for new engagements/);
  assert.equal("price" in service.offers, false);
  assert.doesNotMatch(JSON.stringify(service.offers), /1900|€1,900/);
  assert.match(
    publicExposureServiceJsonLd("pl").description,
    /nie jest już dostępny dla nowych zleceń/,
  );
  assert.equal("inLanguage" in service, false);
  assert.equal(breadcrumbs.itemListElement.length, 3);
});

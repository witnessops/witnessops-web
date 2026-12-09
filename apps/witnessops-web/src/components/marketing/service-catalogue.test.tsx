import { PUBLIC_CONTACT_EMAIL } from "@/lib/public-contact";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { ServiceCatalogue } from "./service-catalogue";
import { metadata as englishMetadata } from "@/app/(marketing)/catalog/page";
import { metadata as polishMetadata } from "@/app/pl/catalog/page";
import { PUBLIC_AGENT_ACTION_OFFER } from "@/lib/commercial-truth";
import { buyerServiceFromRequestOffer } from "@/lib/buyer-services";

const approvedOffers = [
  ["ai-agent-architecture-review", "AI Agent Architecture Review", "€750", "1–2 working days", "1–2 dni robocze"],
  ["ai-agent-implementation-sprint", "AI Agent Implementation Sprint", "€1,500", "5 working days · proposed scope", "5 dni roboczych · proponowany zakres"],
  ["ai-agent-infrastructure", "AI Agent Infrastructure", "€5,000+", "Individually scoped", "Zakres ustalany indywidualnie"],
] as const;

for (const locale of ["en", "pl"] as const) {
  test(`${locale} catalogue shows scope and links to a quote request`, () => {
    const html = renderToStaticMarkup(createElement(ServiceCatalogue, { locale }));
    const cards = [...html.matchAll(/<article\b[^>]*data-engineering-offer="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
    assert.deepEqual(cards.map((card) => card[1]), approvedOffers.map(([id]) => id));
    assert.ok(html.includes(locale === "en" ? "Scope and fee are agreed in writing before any testing starts." : "Zakres i wynagrodzenie uzgadniamy pisemnie przed rozpoczęciem testów."));

    for (const [index, [id, name, price, englishTiming, polishTiming]] of approvedOffers.entries()) {
      const card = cards[index][2];
      assert.ok(card.includes(name));
      assert.ok(!card.includes(price));
      assert.ok(card.includes(locale === "en" ? englishTiming : polishTiming));
      const links = [...card.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>/g)];
      assert.equal(links.length, 1);
      const enquiry = new URL(links[0][1].replaceAll("&amp;", "&"));
      assert.equal(enquiry.protocol, "mailto:");
      assert.equal(enquiry.pathname, PUBLIC_CONTACT_EMAIL);
      assert.equal(enquiry.searchParams.get("subject"), `WitnessOps request — ${name}`);
      assert.equal(enquiry.searchParams.has("body"), false);
      const label = locale === "en" ? "Request a scoped quote" : "Poproś o wycenę zakresu";
      assert.ok(links[0][0].includes(`aria-label="${label}: ${name}"`));
      assert.equal(buyerServiceFromRequestOffer(id, name), undefined, "An engineering anchor must not select the security-review intake");
    }
    assert.doesNotMatch(html, /buy\.stripe\.com|checkout\.stripe\.com|<form\b/);
  });

  test(`${locale} catalogue keeps the existing security review and request identity separate`, () => {
    const html = renderToStaticMarkup(createElement(ServiceCatalogue, { locale }));
    const review = html.match(/<article\b[^>]*data-buyer-service="agent-action-security-review"[^>]*>([\s\S]*?)<\/article>/)?.[1];
    assert.ok(review);
    assert.ok(review.includes(PUBLIC_AGENT_ACTION_OFFER.name[locale]));
    assert.ok(review.includes(PUBLIC_AGENT_ACTION_OFFER.price[locale]));
    assert.ok(review.includes(`${locale === "pl" ? "/pl" : ""}/review/request?offerId=agent-action-security-review`));
    assert.ok(review.includes(`${locale === "pl" ? "/pl" : ""}/reviews/agent-action-security-review`));
    assert.doesNotMatch(review, /AI Agent Architecture Review|€750|€1,500|mailto:/);
    assert.equal([...html.matchAll(/data-buyer-service=/g)].length, 1);
    assert.doesNotMatch(html, /External Attack Surface Review|One Server Security Check|€950|offerId=agent-tools-access-review/);
  });
}

test("catalogue metadata has reciprocal canonical English and Polish destinations", () => {
  const languages = {
    en: "https://witnessops.com/catalog",
    pl: "https://witnessops.com/pl/catalog",
    "x-default": "https://witnessops.com/catalog",
  };
  assert.deepEqual(englishMetadata.alternates, { canonical: languages.en, languages });
  assert.deepEqual(polishMetadata.alternates, { canonical: languages.pl, languages });
});

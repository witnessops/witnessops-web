import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BuyerCatalogue } from "@/components/marketing/buyer-catalogue";
import PricingPage from "@/app/(marketing)/pricing/page";
import { BUYER_SERVICES, buyerServiceRequestHref } from "@/lib/buyer-services";
import { PUBLIC_AGENT_ACTION_REVIEW_ID, publicPaidReviews } from "./public-paid-reviews";

for (const locale of ["en", "pl"] as const) {
  test(`${locale} catalogue renders only the agent review, preserving source terms and the request identity`, () => {
    const html = renderToStaticMarkup(createElement(BuyerCatalogue, { locale }));
    const ids = [...html.matchAll(/data-buyer-service="([^"]+)"/g)].map((match) => match[1]);
    assert.deepEqual(ids, [PUBLIC_AGENT_ACTION_REVIEW_ID]);
    for (const service of publicPaidReviews(BUYER_SERVICES)) {
      assert.ok(html.includes(service.price[locale]));
      assert.ok(html.includes(buyerServiceRequestHref(locale, service).replaceAll("&", "&amp;")));
    }
    assert.match(html, /offerId=agent-action-security-review/);
    assert.doesNotMatch(html, /data-buyer-service="external-exposure-assessment"/);
    assert.doesNotMatch(html, /href="\/catalog\/workflows"/);
    assert.doesNotMatch(html, /offerId=agent-tools-access-review/);
    assert.doesNotMatch(html, /Early Bird|Internet Footprint Review|€500|€250 diagnosis|One Server Security Check|Customer Security Review Sprint|Professional Public Footprint Audit|Request an external review/);
    assert.doesNotMatch(html, /buy\.stripe\.com|checkout\.stripe\.com/);
  });
}

test("pricing renders the same agent review through shared catalogue presentation", () => {
  const html = renderToStaticMarkup(createElement(PricingPage));
  assert.deepEqual(
    [...html.matchAll(/data-pricing-service="([^"]+)"/g)].map((match) => match[1]),
    [PUBLIC_AGENT_ACTION_REVIEW_ID],
  );
  assert.deepEqual(
    [...html.matchAll(/data-pricing-review="([^"]+)"/g)].map((match) => match[1]),
    ["agent-action"],
  );
  assert.match(html, /Scope and fee are agreed in writing/i);
  assert.doesNotMatch(html, /€1,900\u00A0excl.\u00A0VAT/);
  assert.doesNotMatch(html, /enquiryPath=early-bird|Internet Footprint Review|€500|offerId=agent-tools-access-review/);
  assert.match(html, /does not authorise collection or start a review/);
});

test("both catalogue and pricing introductions describe active testing without stale read-only exclusions", () => {
  for (const locale of ["en", "pl"] as const) {
    for (const surface of ["catalogue", "pricing"] as const) {
      const html = renderToStaticMarkup(createElement(BuyerCatalogue, { locale, surface }));
      assert.match(html, locale === "en" ? /Active adversarial testing of one consequential action/ : /Aktywnie testujemy jedno istotne działanie/);
      assert.match(html, locale === "en" ? /Authorization must be enforced before the system changes/ : /upoważnienie przed zmianą/);
      assert.doesNotMatch(html, /Nie wykonujemy (?:tego|badanego) działania|Nie wykonujemy go|No execution of the reviewed action|read, inspect, reconstruct and report only/);
      assert.match(html, locale === "en" ? /Scope and fee are agreed in writing/i : /Zakres i wynagrodzenie uzgadniamy pisemnie/i);
      assert.doesNotMatch(html, /Starting at €2,500|€2,500 fixed/);
    }
  }
});

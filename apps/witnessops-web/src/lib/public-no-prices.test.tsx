import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import OperatorPlatformPage from "@/app/(marketing)/catalog/operator-platform/page";
import { classifyCommercialFit } from "@/lib/server/ask-witnessops/commercial-fit-classifier";
import { ServiceCatalogue } from "@/components/marketing/service-catalogue";
import { AppPricing, PricingQuestions } from "@/components/marketing/app-pricing";
import { sovereignAnswer } from "@/components/ask-sovereign/ask-sovereign-answers";
import { homepageReviewsJsonLd, agentActionServiceJsonLd, publicExposureServiceJsonLd } from "@/lib/public-seo";

const pricePattern = /[€$£]\s?\d|\d\s?(€|zł|PLN|EUR)|excl\.? VAT|\/mo\b|per month/i;

test("public catalogue, plan preview and assistant answers do not publish prices", () => {
  for (const locale of ["en", "pl"] as const) {
    const surfaces = [
      renderToStaticMarkup(createElement(ServiceCatalogue, { locale })),
      sovereignAnswer("What does the Agent Action Security Review cover?", locale).text,
    ];
    surfaces.push(JSON.stringify([homepageReviewsJsonLd(), agentActionServiceJsonLd(locale), publicExposureServiceJsonLd(locale)]));
    for (const surface of surfaces) assert.doesNotMatch(surface, pricePattern);
  }
  for (const component of [AppPricing, PricingQuestions]) {
    assert.doesNotMatch(renderToStaticMarkup(createElement(component)), pricePattern);
  }
});


test("public copy sources and operator platform contain no price amounts", () => {
  const files = [
    "src/components/marketing/homepage-cut-copy.ts",
    "src/components/marketing/service-catalogue.tsx",
    "src/lib/service-landings.ts",
    "src/content/chronicles/chapter-004.md",
    "../../content/witnessops/landing/home.yaml",
    "../../content/witnessops/docs/faq.mdx",
    "../../content/witnessops/docs/getting-started/review-workflow.mdx",
    "../../content/witnessops/docs/getting-started/proof-run-buyer-path.mdx",
  ];
  for (const file of files) assert.doesNotMatch(readFileSync(resolve(process.cwd(), file), "utf8"), pricePattern, file);
  assert.doesNotMatch(renderToStaticMarkup(createElement(OperatorPlatformPage)), pricePattern);
});


test("assistant commercial fit never exposes a historical price", () => {
  for (const question of ["How much is the External Attack Surface Review?", "How much is AI Agent Red Teaming?"]) {
    const result = classifyCommercialFit({ question, authorityQuestionClassId: "outside_approved_public_context" });
    assert.doesNotMatch(JSON.stringify(result), pricePattern);
  }
});

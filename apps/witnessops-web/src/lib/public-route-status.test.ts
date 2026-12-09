import assert from "node:assert/strict";
import test from "node:test";

import { WITHDRAWN_OFFER_PATHS, WITHDRAWN_SAMPLE_PATHS, isWithdrawnSamplePath } from "./withdrawn-offer-routes";

const CANONICAL_CONTACT = "https://witnessops.com/contact";
const CANONICAL_PL_CONTACT = "https://witnessops.com/pl/contact";

function canonicalHref(html: string): string | null {
  return html.match(/<link rel="canonical" href="([^"]+)"/)?.[1] ?? null;
}

test(
  "withdrawn offer and sample URLs return 410 inside the site shell",
  { skip: process.env.PUBLIC_ROUTE_BASE_URL ? false : "PUBLIC_ROUTE_BASE_URL is not set" },
  async () => {
    const base = process.env.PUBLIC_ROUTE_BASE_URL;
    assert.ok(base);
    const mismatches: string[] = [];

    async function read(path: string, redirect: RequestRedirect = "manual") {
      const response = await fetch(new URL(path, base), {
        redirect,
        headers: { accept: "text/html" },
      });
      const html = await response.text();
      return { response, html };
    }

    for (const path of [...WITHDRAWN_OFFER_PATHS, ...WITHDRAWN_SAMPLE_PATHS]) {
      const { response, html } = await read(path);
      if (response.status !== 410) {
        mismatches.push(`${path}: expected 410, got ${response.status}`);
        continue;
      }
      const polish = path.startsWith("/pl/");
      const sample = isWithdrawnSamplePath(path);
      const title = sample
        ? (polish ? "Ten przykład został wycofany" : "This sample has been retired")
        : (polish ? "Ta oferta została wycofana" : "This offer has been withdrawn");
      const nextLink = sample
        ? 'href="/review/sample-cases"'
        : (polish ? 'href="/pl/contact"' : 'href="/contact"');
      if (!html.includes(title)) mismatches.push(`${path}: missing withdrawn heading`);
      if (!html.includes(polish ? "Red teaming agentów AI" : "AI Agent Red Teaming")) {
        mismatches.push(`${path}: missing current review link`);
      }
      if (!html.includes(nextLink)) mismatches.push(`${path}: missing sample or contact link`);
      if (!html.includes("site-footer") || !html.includes("WitnessOps")) {
        mismatches.push(`${path}: 410 page is outside the site shell`);
      }
      if (html.includes("hreflang")) mismatches.push(`${path}: withdrawn page emitted hreflang`);
      if (/Karol|Stefański|€/.test(html)) mismatches.push(`${path}: withdrawn page includes a name or price`);
    }

    const slashed = await fetch(new URL("/catalog/offsec-local-audit/", base), {
      redirect: "manual",
      headers: { accept: "text/html" },
    });
    if (slashed.status === 410) {
      await slashed.body?.cancel();
    } else if (slashed.status === 308) {
      const next = await fetch(new URL(slashed.headers.get("location") ?? "", base), {
        redirect: "manual",
        headers: { accept: "text/html" },
      });
      if (next.status !== 410) {
        mismatches.push(`trailing slash second hop ${next.status}`);
      }
      await next.body?.cancel();
    } else {
      mismatches.push(`trailing slash expected 410 or 308, got ${slashed.status}`);
    }

    const contact = await read("/contact");
    if (contact.response.status !== 200) mismatches.push(`/contact status ${contact.response.status}`);
    if (contact.response.headers.get("location")) mismatches.push("/contact redirected");
    if (canonicalHref(contact.html) !== CANONICAL_CONTACT) {
      mismatches.push("/contact missing canonical");
    }
    if (contact.html.includes('name="name"') || contact.html.includes("Your name")) {
      mismatches.push("/contact still asks for a name");
    }

    const polishContact = await read("/pl/contact");
    if (polishContact.response.status !== 200 || polishContact.response.headers.get("location") || canonicalHref(polishContact.html) !== CANONICAL_PL_CONTACT) {
      mismatches.push("/pl/contact is not a canonical direct 200");
    }
    for (const [source, destination] of [["/review/request", "/contact"], ["/pl/review/request", "/pl/contact"]]) {
      const query = "?offerId=agent-action-security-review&fitCall=1";
      const { response } = await read(source + query);
      const location = new URL(response.headers.get("location") ?? "/", base);
      if (response.status !== 308 || location.pathname !== destination || location.search !== query) {
        mismatches.push(`${source}: expected 308 to ${destination}${query}`);
      }
    }

    assert.deepEqual(mismatches, []);
  },
);

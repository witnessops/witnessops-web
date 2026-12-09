import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime";
import {
  PathnameContext,
  SearchParamsContext,
} from "next/dist/shared/lib/hooks-client-context.shared-runtime";
import assert from "node:assert/strict";
import test from "node:test";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { Footer } from "@/components/marketing/footer";
import { EXTERNAL_ATTACK_SURFACE_OFFER, PUBLIC_AGENT_ACTION_OFFER } from "@/lib/commercial-truth";
import { loadHomeContent } from "@/lib/content";
const appDir = resolve(__dirname, "../../app");

function render(node: ReactNode, pathname: string, search = "") {
  return renderToStaticMarkup(
    createElement(
      AppRouterContext.Provider,
      {
        value: {
          back() {},
          forward() {},
          refresh() {},
          push() {},
          replace() {},
          prefetch() {},
        },
      },
      createElement(
        PathnameContext.Provider,
        { value: pathname },
        createElement(SearchParamsContext.Provider, { value: new URLSearchParams(search) }, node),
      ),
    ),
  );
}

function renderFooter(pathname: string, search = "") {
  const footer = loadHomeContent().footer;
  return render(
    createElement(Footer, {
      brand_line: footer.brand_line,
      subline: footer.subline,
      links: footer.links,
      legal_links: footer.legal_links,
      build_label: footer.build_label,
      copyright: footer.copyright,
    }),
    pathname,
    search,
  );
}

function hrefs(html: string): string[] {
  return [...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1].replaceAll("&amp;", "&"));
}

function routeFileExists(href: string): boolean {
  const pathname = href.split(/[?#]/)[0] || "/";
  if (pathname.startsWith("/catalog/")) {
    return existsSync(resolve(appDir, "(marketing)/catalog/[skuId]/page.tsx"))
      || existsSync(resolve(appDir, `(marketing)${pathname}/page.tsx`));
  }
  if (pathname.startsWith("/pl/catalog/")) {
    return existsSync(resolve(appDir, "pl/catalog/[skuId]/page.tsx"));
  }
  if (pathname === "/docs" || pathname.startsWith("/docs/")) {
    return existsSync(resolve(appDir, "docs/page.tsx"));
  }
  if (pathname === "/pl/docs" || pathname.startsWith("/pl/docs/")) {
    return existsSync(resolve(appDir, "pl/docs/page.tsx"));
  }
  const direct = pathname === "/" ? resolve(appDir, "page.tsx") : resolve(appDir, `${pathname.slice(1)}/page.tsx`);
  return existsSync(direct)
    || existsSync(resolve(appDir, `(marketing)${pathname}/page.tsx`))
    || existsSync(resolve(appDir, `(library)${pathname}/page.tsx`));
}

test("English and Polish footers list the agent review and the footer-linked pages", () => {
  const en = renderFooter("/catalog");
  const pl = renderFooter("/pl/catalog");
  const enHrefs = hrefs(en);
  const plHrefs = hrefs(pl);

  assert.ok(en.includes(`>${PUBLIC_AGENT_ACTION_OFFER.name.en}<`));
  assert.ok(pl.includes(`>${PUBLIC_AGENT_ACTION_OFFER.name.pl}<`));
  assert.ok(enHrefs.includes("/reviews/agent-action-security-review"));
  assert.ok(plHrefs.includes("/pl/reviews/agent-action-security-review"));
  assert.ok(enHrefs.includes("/catalog"));
  assert.ok(plHrefs.includes("/pl/catalog"));
  // Exactly one link to the request form per footer: the brand CTA.
  assert.equal(enHrefs.filter((href) => href.split("?")[0] === "/review/request").length, 1);
  assert.equal(plHrefs.filter((href) => href.split("?")[0] === "/pl/review/request").length, 1);
  assert.equal(enHrefs.includes("/reviews/external-attack-surface-review"), false);
  assert.equal(plHrefs.includes("/pl/reviews/external-attack-surface-review"), false);
  assert.equal(enHrefs.includes(EXTERNAL_ATTACK_SURFACE_OFFER.route.en), false);
  assert.equal(enHrefs.filter(href => href === "/research").length, 1);
  assert.equal(plHrefs.filter(href => href === "/research").length, 1);
  assert.ok(enHrefs.includes("/review/sample-cases"));
  assert.ok(plHrefs.includes("/review/sample-cases"));
  for (const retired of ["/verify", "/pl/verify", "/pricing", "/reviews", "/about", "/docs/assistant", "/media-kit", "/pl/media-kit", "/check", "/early-access"]) {
    assert.equal([...enHrefs, ...plHrefs].includes(retired), false, `footer must not link ${retired}`);
  }

  for (const href of ["/privacy", "/terms", "/security", "/company", "/docs", "/how-it-works"]) {
    assert.ok(enHrefs.includes(href), `missing EN footer href ${href}`);
  }
  for (const href of ["/pl/privacy", "/pl/terms", "/pl/security", "/pl/company", "/pl/docs", "/pl/why-witnessops"]) {
    assert.ok(plHrefs.includes(href), `missing PL footer href ${href}`);
  }
  assert.ok(enHrefs.includes("/pl/catalog"), "EN footer links the Polish page");
  assert.ok(plHrefs.includes("/catalog"), "PL footer links the English page");
  assert.ok(enHrefs.some((href) => href === "https://github.com/witnessops"));
  assert.ok(plHrefs.some((href) => href === "https://github.com/witnessops"));
  assert.ok(enHrefs.includes("/docs") && !enHrefs.includes("/pl/docs"), "EN Docs links /docs");
  assert.ok(!plHrefs.includes("/docs"), "PL Dokumentacja links /pl/docs, not /docs");
  for (const hrefs of [enHrefs, plHrefs]) {
    assert.ok(hrefs.some((href) => href === "https://x.ai"), "footer links the xAI mark");
    assert.ok(hrefs.some((href) => href === "https://openai.com/codex/"), "footer links the Codex mark");
    assert.equal(hrefs.some((href) => /x\.com|twitter/i.test(href)), false, "no X profile link");
  }
  assert.match(en, /engage@mail\.witnessops\.com/);
  assert.match(pl, /engage@mail\.witnessops\.com/);
  assert.doesNotMatch(en, /Karol|Stefańsk|stefanski/i);
  assert.doesNotMatch(pl, /Karol|Stefańsk|stefanski/i);
  assert.doesNotMatch(`${en}\n${pl}`, /AI Agent Tools|Automation Repair|€250|€750|HubSpot|Notion|Google Drive/);

  for (const href of [...enHrefs, ...plHrefs]) {
    if (href.startsWith("mailto:") || href.startsWith("http") || href.startsWith("/brand/") || /\.(?:svg|png|ico|woff2)$/.test(href)) continue;
    assert.equal(routeFileExists(href), true, `footer href has no page: ${href}`);
  }
});

test("footer language switch keeps the request query on paired pages", () => {
  const html = renderFooter("/review/request", "offerId=agent-action-security-review&fitCall=1");
  const links = hrefs(html);
  assert.ok(links.includes("/pl/review/request?offerId=agent-action-security-review&fitCall=1"), links.join("\n"));
  const plHtml = renderFooter("/pl/review/request", "offerId=agent-action-security-review");
  assert.ok(hrefs(plHtml).includes("/review/request?offerId=agent-action-security-review"));
});


test("footer omits the repeated request and email on form pages only", () => {
  for (const path of ["/", "/pl", "/contact", "/pl/contact", "/review/request", "/pl/review/request"]) {
    const html = renderFooter(path);
    assert.doesNotMatch(html, /data-footer-review-cta|data-footer-email/);
    assert.match(html, /footer-subline/);
  }
  for (const path of ["/catalog", "/pl/catalog", "/review/request/confirmed"]) {
    const html = renderFooter(path);
    assert.match(html, /data-footer-review-cta/);
    assert.match(html, /data-footer-email/);
    assert.match(html, /mailto:engage@mail\.witnessops\.com/);
    assert.match(html, path.startsWith("/pl") ? /<span>Lub napisz:<\/span>/ : /<span>Or email<\/span>/);
  }
});

test("footer exposes named tested marks, non-draggable logos, and language state", () => {
  for (const path of ["/catalog", "/pl/catalog"]) {
    const html = renderFooter(path);
    assert.match(html, /aria-label="xAI"[^>]*data-footer-tested-mark="xai"[^>]*>.*?<span>xAI<\/span>/);
    assert.match(html, /aria-label="OpenAI Codex"[^>]*data-footer-tested-mark="codex"[^>]*>.*?<span>OpenAI Codex<\/span>/);
    assert.equal((html.match(/draggable="false"/g) ?? []).length, 2);
    assert.match(html, /KRS 0001271405<\/span><span><br\/>NIP 8262233962/);
    assert.match(html, path.startsWith("/pl") ? /aria-current="true" lang="pl"/ : /aria-current="true" lang="en"/);
  }
});

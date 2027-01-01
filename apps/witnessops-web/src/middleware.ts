import documents from "@/lib/v7-documents.json";
import { v7Path } from "@/lib/v7-path";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { getSurface } from "@witnessops/config";
import {
  buildAdminPublicUrl,
  isTrustedAdminMutationOrigin,
} from "@/lib/admin-auth-origin";

import {
  isTestAdminRequest,
  verifyAdminSessionCookie,
} from "@/lib/server/admin-session-cookie";
import {
  legacyDocsHostRedirectLocation,
  normalizeHost,
} from "@/lib/docs-host-routing";
import {
  DOCUMENT_LANGUAGE_HEADER,
  documentLanguageForPathname,
} from "@/lib/request-language";
import {
  isPolishOfferPath,
  isWithdrawnOfferPath,
  isWithdrawnSamplePath,
  withdrawnSampleCopy,
} from "@/lib/withdrawn-offer-routes";

const surface = getSurface("witnessops");
const primaryHost = surface?.hostname ?? "witnessops.com";
const docsHost = surface?.docsHost ?? "docs.witnessops.com";
const OIDC_FORM_POST_CALLBACKS = new Set([
  "/api/admin/google/callback",
  "/api/admin/entra/callback",
]);
const SAFE_REQUEST_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

function isAdminApiMutation(request: NextRequest): boolean {
  return (
    request.nextUrl.pathname.startsWith("/api/admin/") &&
    !OIDC_FORM_POST_CALLBACKS.has(request.nextUrl.pathname) &&
    !SAFE_REQUEST_METHODS.has(request.method.toUpperCase())
  );
}

const WITHDRAWN_SHELL_HEADER = "x-witnessops-withdrawn-shell";
const WITHDRAWN_FALLBACK_HTML = `<!doctype html><html lang="en"><meta charset="utf-8"><title>This offer has been withdrawn</title><body><p>This offer has been withdrawn.</p><p>Ta oferta została wycofana.</p><p><a href="/reviews">Reviews</a></p></body></html>`;

function withdrawnFallback(sample = false, polish = false) {
  const copy = withdrawnSampleCopy(polish);
  const html = sample
    ? `<!doctype html><html lang="${polish ? "pl" : "en"}"><meta charset="utf-8"><title>${copy.title}</title><body><h1>${copy.title}</h1><p>${copy.body}</p>${copy.links.map(([href, label]) => `<p><a href="${href}">${label}</a></p>`).join("")}</body></html>`
    : WITHDRAWN_FALLBACK_HTML;
  return new NextResponse(html, {
    status: 410,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
      "x-robots-tag": "noindex",
    },
  });
}

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Withdrawn offer and sample URLs remain recognized even when their page source is
  // retired. The public response is 410 and reuses the rendered site shell
  // from the matching offer or sample notice.
  if (
    isWithdrawnOfferPath(pathname) &&
    request.headers.get(WITHDRAWN_SHELL_HEADER) !== "1"
  ) {
    const headers = {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "public, max-age=3600",
      "x-robots-tag": "noindex",
    };
    if (request.method === "HEAD") {
      return new NextResponse(null, { status: 410, headers });
    }
    const sample = isWithdrawnSamplePath(pathname);
    const polish = isPolishOfferPath(pathname);
    const shell = request.nextUrl.clone();
    const shellPath = sample ? "/review/withdrawn-sample" : "/withdrawn-offer";
    shell.pathname = `${polish ? "/pl" : ""}${shellPath}`;
    shell.search = "";
    try {
      const rendered = await fetch(shell, {
        method: "GET",
        redirect: "manual",
        headers: {
          accept: "text/html",
          [WITHDRAWN_SHELL_HEADER]: "1",
        },
        signal: AbortSignal.timeout(8000),
      });
      if (!rendered.ok) return withdrawnFallback(sample, polish);
      return new NextResponse(await rendered.arrayBuffer(), {
        status: 410,
        headers: {
          ...headers,
          "content-type":
            rendered.headers.get("content-type") ?? headers["content-type"],
        },
      });
    } catch {
      return withdrawnFallback(sample, polish);
    }
  }

  // Cookie-authenticated admin mutations must originate from the exact admin
  // origin. Federated OIDC callbacks are independently protected by their
  // signed transaction cookies, state, nonce, and PKCE and must accept the
  // identity provider's cross-origin POST.
  if (
    isAdminApiMutation(request) &&
    !isTrustedAdminMutationOrigin(request)
  ) {
    return NextResponse.json(
      { ok: false, error: "Invalid request origin." },
      {
        status: 403,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }

  // Edge prefilter only. Admin server pages and APIs enforce durable revocation.
  // Skip the public login page.
  if (pathname.startsWith("/admin") && pathname !== "/admin/login") {
    if (!isTestAdminRequest()) {
      const sessionCookie = request.cookies.get(
        "witnessops-admin-session",
      )?.value;

      if (!sessionCookie || !(await verifyAdminSessionCookie(sessionCookie))) {
        const loginUrl = buildAdminPublicUrl("/admin/login", request);
        loginUrl.searchParams.set("returnTo", pathname);
        return NextResponse.redirect(loginUrl);
      }
    }
  }

  const host = normalizeHost(
    request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
  );
  const { search } = request.nextUrl;

  // Legacy docs subdomain: permanent redirect to apex /docs (how-to path).
  if (host && host === normalizeHost(docsHost)) {
    const location = legacyDocsHostRedirectLocation(
      pathname,
      search,
      primaryHost,
    );
    return NextResponse.redirect(location, 308);
  }

  const requestHeaders = new Headers(request.headers);
  // Always overwrite the client value; this selects a minimal isolated workspace shell.
  requestHeaders.set("x-witnessops-local-workspace", pathname === "/proofpack" ? "proofpack" : pathname === "/check" ? "external-check" : "none");
  requestHeaders.set(
    DOCUMENT_LANGUAGE_HEADER,
    documentLanguageForPathname(pathname),
  );

  // Serve the four static buyer pages through the existing trusted host router.
  // Leave API routes, mutations, other hosts and legacy links to their current owners.
  // The trusted edge supplies the host. A private deployment may opt in to one
  // explicit test origin. Disabled unless its own verification origin agrees.
  const stage = process.env.WITNESSOPS_V7_STAGE_ORIGIN;
  const isStage = !!stage && stage === process.env.WITNESSOPS_VERIFY_BASE_URL &&
    (stage === "http://" + request.headers.get("host") ||
     stage === "https://" + request.headers.get("host")) &&
    host === normalizeHost(request.headers.get("host")) &&
    (stage.startsWith("https://") || /^http:\/\/127\.0\.0\.1:[0-9]+$/.test(stage));
  const key = v7Path(request.method, isStage ? "witnessops.com" : host, pathname);
  if (key) {
    return new NextResponse(request.method === "HEAD" ? null : documents[key], {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Language": key.endsWith("-pl") ? "pl" : "en",
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
        ...(isStage ? { "X-Robots-Tag": "noindex, nofollow" } : {}),
      },
    });
  }

  // The edge proxy owns apex/www canonicalization. The app supplies the
  // initial-document language before React renders.
  return NextResponse.next({ request: { headers: requestHeaders } });
}

export const config = {
  matcher: [
    // Central request-origin gate for cookie-authenticated admin mutations.
    // The OIDC callback stays matched and is explicitly exempted above.
    "/api/admin/:path*",
    // Admin paths must never inherit the public static-file exclusion below:
    // receipt identifiers are external values and may legitimately contain a
    // period. API routes keep their own route-level session checks.
    "/admin/:path*",
    "/((?!api|_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\..*).*)",
  ],
};

// Re-export pure helpers for tests that import from middleware historically.
export {
  apexDocsRedirectLocation,
  isApexMarketingHost,
  legacyDocsHostRedirectLocation,
  normalizeHost,
  stripDocsPrefix,
} from "@/lib/docs-host-routing";

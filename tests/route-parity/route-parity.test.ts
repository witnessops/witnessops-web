import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import test from "node:test";

const repoRoot = resolve(__dirname, "../..");
const baselineRoot = __dirname;

// Reopen only the existing EN/PL catalogue index routes. All other redirects
// remain bound to the frozen baseline, including historical offer redirects.
const allowedRemovedRedirects = [
  {
    source: "/catalog",
    destination: "/reviews/agent-action-security-review",
    statusCode: 308,
    regex: "^(?!/_next)/catalog(?:/)?$",
  },
  {
    source: "/pl/catalog",
    destination: "/pl/reviews",
    statusCode: 308,
    regex: "^(?!/_next)/pl/catalog(?:/)?$",
  },
] as const;

const addedOfferRoutes = ["/check", "/early-access", "/pl/review/withdrawn-sample", "/proofpack", "/research", "/research/document-trust-boundary", "/research/reading-a-public-exposure-snapshot", "/review/withdrawn-sample"] as const;
const localPreviewRoutes = ["/research/agent-said-it-succeeded", "/research/agent-said-it-succeeded/evidence"] as const;
const retiredRoutes = [
  { publicPath: "/catalog/workflows", appPath: "/(marketing)/catalog/workflows/page" },
  { publicPath: "/catalog/professional-public-footprint-audit", appPath: "/(marketing)/catalog/professional-public-footprint-audit/page" },
  { publicPath: "/pl/catalog/professional-public-footprint-audit", appPath: "/pl/catalog/professional-public-footprint-audit/page" },
  { publicPath: "/customer-security-review", appPath: "/customer-security-review/page" },
  { publicPath: "/pl/customer-security-review", appPath: "/pl/customer-security-review/page" },
  { publicPath: "/review/sample-cases/access-removed-proof", appPath: "/review/sample-cases/access-removed-proof/page" },
  { publicPath: "/review/sample-cases/customer-security-review-sprint", appPath: "/review/sample-cases/customer-security-review-sprint/page" },
  { publicPath: "/review/sample-cases/custody-wallet-ops-review", appPath: "/review/sample-cases/custody-wallet-ops-review/page" },
  { publicPath: "/review/sample-cases/external-exposure-assessment", appPath: "/review/sample-cases/external-exposure-assessment/page" },
  { publicPath: "/review/sample-cases/incident-readiness-review", appPath: "/review/sample-cases/incident-readiness-review/page" },
  { publicPath: "/review/sample-cases/launch-readiness-review", appPath: "/review/sample-cases/launch-readiness-review/page" },
  { publicPath: "/review/sample-cases/local-server-security-review", appPath: "/review/sample-cases/local-server-security-review/page" },
  { publicPath: "/review/sample-cases/sbom-cisa-2026-minimum-elements", appPath: "/review/sample-cases/sbom-cisa-2026-minimum-elements/page" },
] as const;

function loadJson(path: string) {
  return JSON.parse(readFileSync(path, "utf-8")) as unknown;
}

async function checkCsp(mode: "development" | "production"): Promise<string> {
  const priorMode = process.env.NODE_ENV;
  const configPath = resolve(repoRoot, "apps/witnessops-web/next.config.js");
  const sharedHeadersPath = resolve(repoRoot, "packages/config/next/security-headers.js");
  try {
    process.env.NODE_ENV = mode;
    delete require.cache[configPath];
    delete require.cache[sharedHeadersPath];
    const config = require(configPath) as { headers: () => Promise<{ source: string; headers: { key: string; value: string }[] }[]> };
    const routes = await config.headers();
    const check = routes.find(route => route.source === "/check");
    assert.ok(check);
    const csp = check.headers.find(header => header.key === "Content-Security-Policy");
    assert.ok(csp);
    return csp.value;
  } finally {
    if (priorMode === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = priorMode;
    delete require.cache[configPath];
    delete require.cache[sharedHeadersPath];
  }
}

test("/check permits development scripts without changing its production CSP", async () => {
  const production = await checkCsp("production");
  const development = await checkCsp("development");
  assert.equal(production.includes("'unsafe-eval'"), false);
  assert.equal(development, production.replace(
    "script-src 'self' 'unsafe-inline'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  ));
});

test("routes-manifest matches the frozen baseline", () => {
  const actual = loadJson(
    resolve(repoRoot, "apps/witnessops-web/.next/routes-manifest.json"),
  );
  const expected = loadJson(
    resolve(baselineRoot, "routes-manifest.baseline.json"),
  );

  const manifest = actual as { redirects: { source: string; destination: string; statusCode: number; regex: string }[]; staticRoutes: { page: string; regex: string; namedRegex: string; routeKeys: object }[]; headers: {source:string; headers:{key:string;value:string}[];regex:string}[] };
  const expectedManifest = expected as typeof manifest;
  for (const redirect of allowedRemovedRedirects) {
    assert.deepEqual(expectedManifest.redirects.filter(route => route.source === redirect.source), [redirect]);
    assert.deepEqual(manifest.redirects.filter(route => route.source === redirect.source), []);
  }
  for (const { publicPath } of retiredRoutes) {
    assert.equal(expectedManifest.staticRoutes.filter(route => route.page === publicPath).length, 1);
    assert.equal(manifest.staticRoutes.filter(route => route.page === publicPath).length, 0);
  }
  const additions = manifest.staticRoutes.filter(route => addedOfferRoutes.some(path => path === route.page));
  assert.deepEqual(additions.map(route => route.page), [...addedOfferRoutes]);
  for (const route of additions) {
    const pattern = `^${route.page.replaceAll("-", "\\-")}(?:/)?$`;
    assert.deepEqual(route, { page: route.page, regex: pattern, routeKeys: {}, namedRegex: pattern });
  }
  const previews = manifest.staticRoutes.filter(route => localPreviewRoutes.some(path => path === route.page));
  assert.deepEqual(previews.map(route => route.page), [...localPreviewRoutes]);
  for (const route of previews) {
    const pattern = `^${route.page.replaceAll("-", "\\-")}(?:/)?$`;
    assert.deepEqual(route, { page: route.page, regex: pattern, routeKeys: {}, namedRegex: pattern });
  }
  const proofpackHeaders = manifest.headers.filter(header => header.source === "/proofpack");
  assert.equal(proofpackHeaders.length, 1);
  assert.deepEqual(proofpackHeaders[0], {
    source: "/proofpack", regex: "^/proofpack(?:/)?$", headers: [
      { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self' 'unsafe-inline'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "Cache-Control", value: "no-store" },
    ],
  });
  const checkHeaders = manifest.headers.filter(header => header.source === "/check");
  assert.deepEqual(checkHeaders, [{
    source: "/check", regex: "^/check(?:/)?$", headers: [
      { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self' 'unsafe-inline'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "Cache-Control", value: "no-store" },
    ],
  }]);
  const matrixDiscoveryPath = "/.well-known/matrix/client";
  const matrixDiscoveryHeaders = manifest.headers.filter(header => header.source === matrixDiscoveryPath);
  assert.deepEqual(matrixDiscoveryHeaders, [{
    source: matrixDiscoveryPath, regex: "^/\\.well-known/matrix/client(?:/)?$", headers: [
      { key: "Content-Type", value: "application/json; charset=utf-8" },
      { key: "Access-Control-Allow-Origin", value: "*" },
      { key: "Cache-Control", value: "public, max-age=300, must-revalidate" },
    ],
  }]);
  const analyticsSources = ["/", "/:section(pricing|privacy|terms|security|media-kit|why|support|review|docs|articles|research|services|catalog|library|why-witnessops)/:path*"];
  const analyticsHeaders = manifest.headers.filter(header => analyticsSources.includes(header.source));
  assert.equal(analyticsHeaders.length, 2);
  const baseCsp = manifest.headers.find(header => header.source === "/:path*")!.headers.find(header => header.key === "Content-Security-Policy")!.value;
  for (const header of analyticsHeaders) {
    assert.deepEqual(header.headers, [{ key: "Content-Security-Policy", value: baseCsp.replace("script-src 'self'", "script-src 'self' https://static.cloudflareinsights.com/beacon.min.js").replace("connect-src 'self'", "connect-src 'self' https://cloudflareinsights.com/cdn-cgi/rum") }]);
    for (const excluded of ["/admin", "/api/admin/workos/callback", "/check", "/proofpack", "/package/private", "/assessment/private", "/verify-token"]) assert.equal(new RegExp(header.regex).test(excluded), false);
  }
  assert.deepEqual(
    { ...manifest, headers: manifest.headers.filter(header => !["/proofpack", "/check", matrixDiscoveryPath, ...analyticsSources].includes(header.source)), staticRoutes: manifest.staticRoutes.filter(route => !addedOfferRoutes.some(path => path === route.page) && !localPreviewRoutes.some(path => path === route.page)) },
    { ...expectedManifest, redirects: expectedManifest.redirects.filter(route => !allowedRemovedRedirects.some(({ source }) => source === route.source)), staticRoutes: expectedManifest.staticRoutes.filter(route => !retiredRoutes.some(({ publicPath }) => publicPath === route.page)) },
  );
});

test("app-paths-manifest matches the frozen baseline", () => {
  const actual = loadJson(
    resolve(repoRoot, "apps/witnessops-web/.next/server/app-paths-manifest.json"),
  );
  const expected = loadJson(
    resolve(baselineRoot, "app-paths-manifest.baseline.json"),
  );

  const manifest = { ...(actual as Record<string, string>) };
  const expectedManifest = { ...(expected as Record<string, string>) };
  for (const { appPath } of retiredRoutes) {
    assert.equal(expectedManifest[appPath], `app${appPath}.js`);
    assert.equal(Object.hasOwn(manifest, appPath), false);
    delete expectedManifest[appPath];
  }
  for (const route of ["/proofpack/page", "/check/page", "/early-access/page", "/api/external-exposure/route", "/api/sovereign-booking/route", "/research/page", "/research/document-trust-boundary/page", "/research/reading-a-public-exposure-snapshot/page", "/review/withdrawn-sample/page", "/pl/review/withdrawn-sample/page"]) {
    assert.equal(manifest[route], `app${route}.js`);
    delete manifest[route];
  }
  for (const path of localPreviewRoutes) {
    const route = path + (path.endsWith("/evidence") ? "/route" : "/page");
    assert.equal(manifest[route], `app${route}.js`);
    delete manifest[route];
  }
  assert.deepEqual(manifest, expectedManifest);
});

test("retired /review/request redirects are permanent, relative and keep the query string", async () => {
  const configPath = resolve(repoRoot, "apps/witnessops-web/next.config.js");
  delete require.cache[configPath];
  const config = require(configPath) as { redirects: () => Promise<{ source: string; destination: string; permanent?: boolean; statusCode?: number }[]> };
  const redirects = await config.redirects();
  for (const [source, destination] of [["/review/request", "/contact"], ["/pl/review/request", "/pl/contact"]] as const) {
    const rule = redirects.find(item => item.source === source);
    assert.ok(rule, `${source}: redirect rule missing`);
    assert.equal(rule.destination, destination, `${source}: wrong target`);
    assert.equal(rule.permanent, true, `${source}: must be permanent (308)`);
    assert.equal(rule.statusCode, undefined, `${source}: use permanent, not statusCode`);
    // Relative path only: no scheme, no protocol-relative, no host, and no :param/query capture that could be abused.
    assert.match(rule.destination, /^\/(?!\/)[a-z/]+$/, `${source}: target must be a relative path`);
    // Next.js forwards the incoming query string on redirects unless the destination sets its own, so none may be set.
    assert.equal(rule.destination.includes("?"), false, `${source}: destination must not override the query string`);
  }
});

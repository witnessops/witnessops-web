import { defineConfig } from "@playwright/test";
import { tmpdir } from "node:os";
import { join } from "node:path";
export default defineConfig({
  testDir: ".", testMatch: "*.spec.ts", outputDir: join(tmpdir(), "wops-app-foundation-browser"),
  forbidOnly: Boolean(process.env.CI), retries: 0, workers: 1, timeout: 45_000, reporter: process.env.APP_CI_TIMINGS === "1" ? [["list"], ["./safe-timing-reporter.ts"]] : "list",
  use: { baseURL: "http://127.0.0.1:3022", trace: "retain-on-failure", screenshot: "only-on-failure" },
  projects: [{ name: "chromium", use: { browserName: "chromium", ...(process.env.WITNESSOPS_APP_TEST_SYSTEM_CHROME === "1" ? { channel: "chrome" } : {}) } }, { name: "webkit", testIgnore: "report-pdf.spec.ts", use: { browserName: "webkit" } }],
  webServer: {
    command: "pnpm --filter @witnessops/app exec next dev --hostname 127.0.0.1 --port 3022",
    env: { WITNESSOPS_APP_BROWSER_TEST: "1", WITNESSOPS_KEYCLOAK_LINK_ENABLED: "1", WITNESSOPS_REPORT_HOST_SUFFIX: "proof.example.test", WORKOS_API_KEY: "test-only-no-network", WORKOS_CLIENT_ID: "client_browser_fixture", WORKOS_COOKIE_PASSWORD: "test-only-cookie-material-not-a-real-secret", NEXT_PUBLIC_WORKOS_REDIRECT_URI: "http://127.0.0.1:3022/callback", WORKOS_COOKIE_DOMAIN: "", WORKOS_COOKIE_SAMESITE: "lax" },
    url: "http://127.0.0.1:3022", reuseExistingServer: false, timeout: 90_000,
  },
});

import { expect, test } from "@playwright/test";

const publicPrices = /[€$£]\s?\d|\d\s?(€|zł|PLN|EUR)|excl\.? VAT|\/mo\b|per month/i;
const paths = ["/", "/catalog", "/pl", "/pl/catalog", "/review/request", "/pl/review/request", "/contact", "/pl/contact", "/support", "/reviews/agent-action-security-review", "/early-access", "/catalog/offsec", "/catalog/operator-platform"];

for (const width of [390, 1440]) {
  test(`public routes and structured data omit prices at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      await page.goto(path);
      await expect(page.locator("body"), path).not.toContainText(publicPrices);
      for (const json of await page.locator('script[type="application/ld+json"]').allTextContents()) {
        expect(json, path).not.toMatch(publicPrices);
      }
    }
  });
}

import { expect, test } from "@playwright/test";

const workspace = { id: "fixture-workspace", name: "Browser workspace", slug: "browser", role: "owner", members: [], assets: [], runs: [], linuxRuns: [] };

test.beforeEach(async ({ page }) => {
  // Only the workspace display is synthetic. The app still has no authenticated session.
  await page.route("**/api/workspace", route => route.fulfill({ json: {
    user: { id: "fixture-user", displayName: "Fixture owner" }, workspaces: [workspace], workspace,
  } }));
});

test("the Settings click passes the real origin check and still requires a WorkOS session", async ({ page }) => {
  const settings = await page.goto("/settings");
  expect(await settings?.headerValue("referrer-policy")).toBe("no-referrer");
  const response = page.waitForResponse(res => new URL(res.url()).pathname === "/account/link-keycloak");
  await page.getByRole("button", { name: "Link Academy account" }).click();
  const denied = await response;
  expect(denied.status()).toBe(401);
  expect(await denied.json()).toEqual({ error: "Sign in to WitnessOps." });
  await expect(page.getByRole("alert").filter({ hasText: "Sign in to WitnessOps." })).toBeVisible();
  await expect(page).toHaveURL(/\/settings$/);
});

test("Settings starts linking privately and navigates the top-level tab to the provider", async ({ page, baseURL }) => {
  const provider = "https://academy.example.test/realms/fixture/protocol/openid-connect/auth";
  await page.route("**/account/link-keycloak", async route => {
    const request = route.request();
    expect(request.method()).toBe("POST");
    expect(request.isNavigationRequest()).toBe(false);
    expect(await request.headerValue("origin")).toBe(baseURL);
    expect(await request.headerValue("referer")).toBeNull();
    expect(await request.headerValue("accept")).toBe("application/json");
    await route.fulfill({ json: { authorizationUrl: provider } });
  });
  await page.route(provider, async route => {
    expect(route.request().method()).toBe("GET");
    expect(route.request().isNavigationRequest()).toBe(true);
    expect(await route.request().headerValue("referer")).toBeNull();
    await route.fulfill({ contentType: "text/plain", body: "Synthetic Academy sign-in" });
  });
  await page.goto("/settings");
  await page.getByRole("button", { name: "Link Academy account" }).click();
  await expect(page).toHaveURL(provider);
  await expect(page.locator("body")).toHaveText("Synthetic Academy sign-in");
});

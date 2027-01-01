import { expect, test, type Page } from "@playwright/test";

async function controlledPanel(page: Page, button: ReturnType<Page["getByRole"]>) {
  return page.locator(`#${await button.getAttribute("aria-controls")}`);
}

for (const locale of [
  { route: "/", nav: "Primary navigation", review: "Services", explore: "Explore", docs: "Docs", docsPath: "/docs", academy: "WitnessOps Academy", community: "WitnessOps Community", chronicles: "The Sovereign Chronicles" },
  { route: "/pl", nav: "Nawigacja główna", review: "Usługi", explore: "Odkrywaj", docs: "Dokumentacja", docsPath: "/pl/docs", academy: "WitnessOps Academy (EN)", community: "Społeczność WitnessOps", chronicles: "The Sovereign Chronicles (EN)" },
]) {
  test(`desktop dropdown navigation works on ${locale.route}`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(locale.route);
    const nav = page.getByRole("navigation", { name: locale.nav, exact: true });
    const review = nav.getByRole("button", { name: locale.review, exact: true });
    const explore = nav.getByRole("button", { name: locale.explore, exact: true });
    await expect(nav.getByRole("link", { name: locale.docs, exact: true }).filter({ visible: true })).toHaveAttribute("href", locale.docsPath);
    await expect(review).toHaveAttribute("aria-expanded", "false");
    await review.click();
    const reviewPanel = await controlledPanel(page, review);
    await expect(reviewPanel).toBeVisible();
    expect((await reviewPanel.boundingBox())!.width).toBeGreaterThanOrEqual(1000);
    await explore.click();
    await expect(reviewPanel).toBeHidden();
    const explorePanel = await controlledPanel(page, explore);
    await expect(explorePanel).toBeVisible();
    const footer = page.locator("footer");
    await expect(explorePanel.getByRole("link", { name: locale.academy })).toHaveAttribute("href", "https://academy.witnessops.com/");
    await expect(footer.getByRole("link", { name: locale.academy, exact: true })).toHaveAttribute("href", "https://academy.witnessops.com/");
    await expect(page.getByRole("link", { name: locale.community })).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(explorePanel).toBeHidden();
    await expect(explore).toBeFocused();
    await explore.click();
    await page.mouse.click(20, 700);
    await expect(explorePanel).toBeHidden();
    await explore.click();
    await explorePanel.getByRole("link", { name: new RegExp(locale.chronicles.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }).click();
    await expect(page).toHaveURL(/\/chronicles$/);
    await expect(page.locator("section[id^=public-nav-group-]:visible")).toHaveCount(0);
  });
}

test("desktop keyboard navigation and a short window keep the dropdown usable", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 400 });
  await page.goto("/", { waitUntil: "networkidle" });
  // WebKit can reserve scrollbar space inside the viewport. Exercise the same
  // 1024px of usable desktop width, including the keyboard and clipping checks.
  const gutter = await page.evaluate(() => innerWidth - document.documentElement.clientWidth);
  if (gutter && !(await page.evaluate(() => matchMedia("(min-width: 1024px)").matches))) {
    await expect(page.getByRole("button", { name: "Open primary navigation" })).toBeVisible();
    await page.setViewportSize({ width: 1024 + gutter, height: 400 });
  }
  const review = page.getByRole("button", { name: "Services", exact: true });
  await review.focus();
  await page.keyboard.press("ArrowDown");
  const panel = await controlledPanel(page, review);
  await expect(panel.locator("a").first()).toBeFocused();
  const bounds = (await panel.boundingBox())!;
  expect(bounds.x).toBeGreaterThanOrEqual(0);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(1024);
  expect(bounds.y + bounds.height).toBeLessThanOrEqual(400);
  await panel.locator("a").last().focus();
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(panel).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const viewport of [{ width: 320, height: 740 }, { width: 390, height: 844 }, { width: 740, height: 320 }]) {
  test(`mobile grouped navigation at ${viewport.width}x${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const toggle = page.getByRole("button", { name: "Open primary navigation" });
    const menu = page.locator("#witnessops-mobile-menu");
    await expect(menu).toHaveAttribute("inert", "");
    await toggle.click();
    await expect(menu).not.toHaveAttribute("inert", "");
    await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
    await expect(menu.locator("[data-mobile-account-actions] a").first()).toBeFocused();
    for (const { name, href } of [{ name: /WitnessOps Academy/, href: "https://academy.witnessops.com/" }, { name: /The Playbook/, href: "/books/sovereign-human-playbook" }]) {
      const link = menu.getByRole("link", { name });
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", href);
      await expect(link.locator("span").first()).toHaveCSS("font-size", "16px");
      expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(56);
    }
    for (const row of await menu.locator(":scope > div > a, :scope > div > div > button").all()) {
      if (!(await row.isVisible())) continue;
      await expect(row).toHaveCSS("font-size", "16px");
      expect((await row.boundingBox())!.height).toBeGreaterThanOrEqual(56);
    }
    const review = menu.getByRole("button", { name: "Services", exact: true });
    const explore = menu.getByRole("button", { name: "Explore", exact: true });
    await expect(review).toHaveAttribute("aria-expanded", "false");
    await explore.click();
    const explorePanel = await controlledPanel(page, explore);
    await expect(explorePanel).toBeVisible();
    await expect(explorePanel.getByRole("link", { name: /WitnessOps Academy/ })).toHaveCount(0);
    await expect(explorePanel.getByRole("link", { name: /The Playbook/ })).toHaveCount(0);
    await expect(explorePanel.getByRole("link", { name: /WitnessOps Community/ })).toHaveCount(0);
    await review.click();
    await expect(explorePanel).toBeHidden();
    const reviewPanel = await controlledPanel(page, review);
    await expect(reviewPanel.getByRole("link", { name: /How it works/ })).toBeVisible();
    const login = menu.locator("[data-mobile-login]");
    await (await login.count() ? login : menu.locator("[data-mobile-language-link]")).focus();
    await page.keyboard.press("Tab");
    await expect(menu.locator("[data-mobile-account-actions] a").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("button", { name: "Open primary navigation" })).toBeFocused();
    await expect(menu).toHaveAttribute("inert", "");
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
    await toggle.click();
    await menu.getByRole("button", { name: "Explore", exact: true }).click();
    await menu.getByRole("link", { name: /The Sovereign Chronicles/ }).click();
    await expect(page).toHaveURL(/\/chronicles$/);
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  });
}

test("Polish mobile groups use Polish destinations and label English content", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pl");
  await page.getByRole("button", { name: "Otwórz główną nawigację" }).click();
  const menu = page.locator("#witnessops-mobile-menu");
  await expect(menu.getByRole("link", { name: /WitnessOps Academy \(EN\)/ })).toBeVisible();
  await expect(menu.getByRole("link", { name: /The Playbook/ })).toHaveAttribute("href", "/pl/books/sovereign-human-playbook");
  await menu.getByRole("button", { name: "Usługi", exact: true }).click();
  await expect(menu.getByRole("link", { name: /Red teaming agentów AI/ })).toHaveAttribute("href", "/pl/reviews/agent-action-security-review");
  await menu.getByRole("button", { name: "Odkrywaj", exact: true }).click();
  await expect(menu.getByRole("link", { name: /WitnessOps Academy \(EN\)/ })).toHaveAttribute("href", "https://academy.witnessops.com/");
  await expect(menu.getByRole("link", { name: /Społeczność WitnessOps/ })).toHaveCount(0);
  await expect(menu.getByRole("link", { name: /The Sovereign Chronicles \(EN\)/ })).toHaveAttribute("href", "/chronicles");
  await expect(menu.getByRole("link", { name: /Dane firmy/ })).toHaveAttribute("href", "/pl/company");
  await expect(menu.getByRole("link", { name: "Dokumentacja", exact: true })).toHaveAttribute("href", "/pl/docs");
});

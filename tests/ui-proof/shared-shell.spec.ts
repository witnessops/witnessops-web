import { createHash } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

import { getWorkspaceAppUrl } from "../../apps/witnessops-web/src/lib/workspace-access";

const signupUrl = getWorkspaceAppUrl("/signup");

const acceptedRoutes = [
  "/",
  "/pl",
  "/catalog",
  "/pl/catalog",
  "/catalog/workflows",
  "/customer-security-review",
  "/pl/customer-security-review",
  "/review/request",
  "/pl/review/request",
  "/library",
  "/pl/library",
  "/docs",
  "/pl/docs",
  "/verify",
  "/pl/verify",
  "/why-witnessops",
  "/pl/why-witnessops",
  "/support",
  "/pl/support",
  "/review",
  "/media-kit",
] as const;

const viewports = [
  { name: "desktop", width: 1440, height: 1100 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "mobile", width: 390, height: 844 },
  { name: "narrow-mobile", width: 320, height: 740 },
] as const;

const languagePairs = [
  ["/", "/pl"],
  ["/catalog", "/pl/catalog"],
  ["/customer-security-review", "/pl/customer-security-review"],
  ["/review/request", "/pl/review/request"],
  ["/library", "/pl/library"],
  ["/docs", "/pl/docs"],
  ["/verify", "/pl/verify"],
  ["/why-witnessops", "/pl/why-witnessops"],
  ["/support", "/pl/support"],
] as const;

const routesWithSecondaryNavigation = new Set<string>(["/docs", "/pl/docs"]);
const withdrawnShellRoutes = new Set<string>([
  "/catalog/workflows",
  "/customer-security-review",
  "/pl/customer-security-review",
]);

// Dark only (footer bundle B, Design 2026-11-13): the shared shell always renders the dark palette.
const canonicalChrome = {
  background: "rgb(11, 12, 11)",
  header: "color(srgb 0.0431373 0.0470588 0.0431373 / 0.92)",
  footer: "rgb(11, 12, 11)",
  primary: "rgb(245, 241, 232)",
  accent: "rgb(184, 155, 98)",
  actionFill: "rgb(184, 155, 98)",
  inverse: "rgb(11, 12, 11)",
  tokens: {
    background: "#0b0c0b",
    primary: "#f5f1e8",
    accent: "#b89b62",
    inverse: "#0b0c0b",
  },
} as const;

// Direct links and grouped destinations preserve the current route highlight.
const activeNavigationHref = new Map<string, string>([
  ["/catalog", "/catalog"],
  ["/pl/catalog", "/pl/catalog"],
  ["/docs", "/docs"], // Docs is a header item again (footer bundle B, Design 2026-11-13).
  ["/pl/docs", "/pl/docs"], // PL Dokumentacja points at the Polish docs.
  ["/review/request", "/review/request"],
  ["/pl/why-witnessops", "/pl/why-witnessops"],
  ["/pl/review/request", "/pl/review/request"],
]);

function parseRgb(value: string): [number, number, number] {
  const srgb = value.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/);
  if (srgb) {
    return srgb.slice(1, 4).map((channel) => Math.round(Number(channel) * 255)) as [number, number, number];
  }
  const channels = value.match(/[\d.]+/g)?.slice(0, 3).map(Number);
  if (!channels || channels.length !== 3) {
    throw new Error(`Expected a computed RGB color, received ${value}`);
  }
  return channels as [number, number, number];
}

function relativeLuminance(value: string): number {
  const channels = parseRgb(value).map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.04045
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722;
}

function contrastRatio(foreground: string, background: string): number {
  const foregroundLuminance = relativeLuminance(foreground);
  const backgroundLuminance = relativeLuminance(background);
  const lighter = Math.max(foregroundLuminance, backgroundLuminance);
  const darker = Math.min(foregroundLuminance, backgroundLuminance);
  return (lighter + 0.05) / (darker + 0.05);
}

async function openMobileMenu(page: Page) {
  const toggle = page.locator('button[aria-controls="witnessops-mobile-menu"]');
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");
  return toggle;
}

test("accepted public routes retain one consistent, accessible shared shell", async ({
  browser,
}) => {
  test.setTimeout(360_000);

  for (const viewport of viewports) {
    const context = await browser.newContext({ viewport });
    const page = await context.newPage();
    let expectedNavHeight: number | null = null;

    for (const route of acceptedRoutes) {
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      const onConsole = (message: { type(): string; text(): string; location(): { url: string } }) => {
        if (message.type() !== "error") return;
        const documentGone =
          withdrawnShellRoutes.has(route) &&
          new URL(message.location().url || "about:blank").pathname === route &&
          message.text() === "Failed to load resource: the server responded with a status of 410 (Gone)";
        if (!documentGone) consoleErrors.push(message.text());
      };
      const onPageError = (error: Error) => pageErrors.push(error.message);
      page.on("console", onConsole);
      page.on("pageerror", onPageError);

      const response = await page.goto(route, { waitUntil: "networkidle" });
      expect(response?.status(), `${route} ${viewport.name} status`).toBe(withdrawnShellRoutes.has(route) ? 410 : 200);
      await expect(page.locator("main h1").first()).toBeVisible();
      await expect(page.locator("nav.public-shell")).toHaveCount(1);
      await expect(page.locator("nav.public-shell")).toBeVisible();
      await expect(page.locator("footer[data-brand-footer]")).toHaveCount(1);
      await expect(page.locator("footer[data-brand-footer]")).toBeVisible();

      const shell = await page.evaluate(() => {
        const navElement = document.querySelector<HTMLElement>("nav.public-shell");
        const footerElement = document.querySelector<HTMLElement>(
          "footer[data-brand-footer]",
        );
        const mainElement = document.querySelector<HTMLElement>("main");
        if (!navElement || !footerElement || !mainElement) {
          throw new Error("Expected the shared navigation, footer and main landmarks");
        }

        const nav = navElement.getBoundingClientRect();
        const main = mainElement.getBoundingClientRect();
        const navStyle = getComputedStyle(navElement);
        const footerStyle = getComputedStyle(footerElement);
        const mainStyle = getComputedStyle(mainElement);
        const visibleNavTargets = Array.from(
          document.querySelectorAll<HTMLElement>(
            "nav.public-shell a, nav.public-shell button",
          ),
        ).filter((element) => {
          const box = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return (
            box.width > 0 &&
            box.height > 0 &&
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            !element.closest("[inert]") &&
            box.bottom > nav.top &&
            box.top < nav.bottom
          );
        });
        // Links hidden by design at this width (for example the footer lockup below 1024px) are not targets.
        const footerLinks = Array.from(
          footerElement.querySelectorAll<HTMLAnchorElement>("a"),
        ).filter((element) => element.getBoundingClientRect().width > 0);
        const visibleDesktopCta = Array.from(
          navElement.querySelectorAll<HTMLAnchorElement>(
            "[data-public-primary-cta]",
          ),
        ).find((element) => {
          const box = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return box.width > 0 && box.height > 0 && style.display !== "none";
        });
        const desktopCtaStyle = visibleDesktopCta
          ? getComputedStyle(visibleDesktopCta)
          : null;
        const tokens = (style: CSSStyleDeclaration) => ({
          background: style.getPropertyValue("--color-surface-bg").trim().toLowerCase(),
          primary: style.getPropertyValue("--color-text-primary").trim().toLowerCase(),
          accent: style.getPropertyValue("--color-brand-accent").trim().toLowerCase(),
          inverse: style.getPropertyValue("--color-text-inverse").trim().toLowerCase(),
        });
        return {
          navHeight: nav.height,
          navBottom: nav.bottom,
          mainTop: main.top,
          reviewTagHeight: document.querySelector<HTMLElement>(".pl-copy-review")?.getBoundingClientRect().height ?? 0,
          clientWidth: document.documentElement.clientWidth,
          scrollWidth: document.documentElement.scrollWidth,
          minNavTarget: Math.min(
            ...visibleNavTargets.map((element) => element.getBoundingClientRect().height),
          ),
          minFooterTarget: Math.min(
            ...footerLinks.map((element) => element.getBoundingClientRect().height),
          ),
          clippedFooterLinks: footerLinks.filter((element) => {
            const box = element.getBoundingClientRect();
            return box.left < -1 || box.right > document.documentElement.clientWidth + 1;
          }).length,
          footerFontSizes: footerLinks.map((element) =>
            Number.parseFloat(getComputedStyle(element).fontSize),
          ),
          navBackground: navStyle.backgroundColor,
          navColor: navStyle.color,
          footerBackground: footerStyle.backgroundColor,
          footerColor: footerStyle.color,
          bodyBackground: getComputedStyle(document.body).backgroundColor,
          navTokens: tokens(navStyle),
          footerTokens: tokens(footerStyle),
          mainTokens: tokens(mainStyle),
          desktopCtaLabel: visibleDesktopCta?.textContent?.trim() ?? null,
          desktopCtaHref: visibleDesktopCta?.getAttribute("href") ?? null,
          desktopCtaBorder: desktopCtaStyle?.borderTopColor ?? null,
          desktopCtaBorderWidth: desktopCtaStyle?.borderTopWidth ?? null,
          desktopCtaBackground: desktopCtaStyle?.backgroundColor ?? null,
          desktopCtaColor: desktopCtaStyle?.color ?? null,
        };
      });

      expectedNavHeight ??= shell.navHeight;
      expect(shell.navHeight, `${route} ${viewport.name} header height`).toBe(
        expectedNavHeight,
      );
      if (route === "/pl") {
        await expect(page.locator(".pl-copy-review")).toHaveCount(0);
        expect(shell.reviewTagHeight, `${route} omits the homepage review tag`).toBe(0);
      } else if (route.startsWith("/pl/")) {
        expect(shell.reviewTagHeight, `${route} PL copy review tag`).toBeGreaterThan(0);
      }
      if (!routesWithSecondaryNavigation.has(route)) {
        expect(
          Math.abs(shell.mainTop - shell.navBottom - shell.reviewTagHeight),
          `${route} main offset`,
        ).toBeLessThanOrEqual(1);
      }
      expect(shell.scrollWidth, `${route} ${viewport.name} horizontal overflow`).toBeLessThanOrEqual(
        shell.clientWidth + 1,
      );
      expect(shell.minNavTarget, `${route} ${viewport.name} nav target`).toBeGreaterThanOrEqual(44);
      expect(shell.minFooterTarget, `${route} ${viewport.name} footer target`).toBeGreaterThanOrEqual(44);
      expect(Math.min(...shell.footerFontSizes), `${route} footer font size`).toBeGreaterThanOrEqual(12);
      expect(shell.clippedFooterLinks, `${route} clipped footer links`).toBe(0);
      expect(shell.bodyBackground, `${route} page background`).toBe(
        canonicalChrome.background,
      );
      expect(shell.navBackground, `${route} navigation background`).toBe(
        canonicalChrome.header,
      );
      expect(shell.navColor, `${route} navigation foreground`).toBe(
        canonicalChrome.primary,
      );
      expect(shell.footerBackground, `${route} footer background`).toBe(
        canonicalChrome.footer,
      );
      expect(shell.footerColor, `${route} footer foreground`).toBe(
        canonicalChrome.primary,
      );
      for (const [surface, tokens] of [
        ["navigation", shell.navTokens],
        ["footer", shell.footerTokens],
        ["main", shell.mainTokens],
      ] as const) {
        expect(tokens, `${route} ${viewport.name} ${surface} tokens`).toEqual(
          canonicalChrome.tokens,
        );
      }
      expect(
        contrastRatio(shell.navColor, shell.navBackground),
        `${route} navigation contrast`,
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        contrastRatio(shell.footerColor, shell.footerBackground),
        `${route} footer contrast`,
      ).toBeGreaterThanOrEqual(4.5);
      if (viewport.width >= 1024 && !route.startsWith("/pl")) {
        expect(shell.desktopCtaLabel, `${route} desktop CTA label`).toBe("Request a security assessment");
        expect(shell.desktopCtaHref, `${route} desktop CTA destination`).toBe("/review/request");
        if (signupUrl) {
          expect(shell.desktopCtaHref, `${route} signup is not the header action`).not.toBe(signupUrl);
        }
        expect(contrastRatio(shell.desktopCtaColor!, shell.desktopCtaBackground!), `${route} CTA text contrast`).toBeGreaterThanOrEqual(4.5);
      } else if (viewport.width >= 1024) {
        expect(shell.desktopCtaBackground, `${route} desktop CTA background`).toBe(
          canonicalChrome.actionFill,
        );
        expect(shell.desktopCtaColor, `${route} desktop CTA foreground`).toBe(
          canonicalChrome.inverse,
        );
        expect(
          contrastRatio(shell.desktopCtaColor!, shell.desktopCtaBackground!),
          `${route} desktop CTA contrast`,
        ).toBeGreaterThanOrEqual(4.5);
      }

      const activeHref = activeNavigationHref.get(route);
      const visibleActive = page.locator(
        'nav.public-shell [aria-current="page"]:visible',
      );
      if (activeHref) {
        if (viewport.width < 1024) await openMobileMenu(page);
        if (activeHref !== "/docs" && activeHref !== "/pl/docs") {
          const group = page.locator(viewport.width < 1024 ? "#witnessops-mobile-menu" : "nav.public-shell");
          await group.getByRole("button", { name: route.startsWith("/pl") ? "Usługi" : "Services", exact: true }).click();
        }
        expect(await visibleActive.count(), `${route} active route`).toBeGreaterThan(0);
        for (const link of await visibleActive.all()) await expect(link).toHaveAttribute("href", activeHref);
      } else {
        await expect(visibleActive, `${route} has no represented primary nav item`).toHaveCount(0);
      }

      expect(consoleErrors, `${route} ${viewport.name} console errors`).toEqual([]);
      expect(pageErrors, `${route} ${viewport.name} page errors`).toEqual([]);
      page.off("console", onConsole);
      page.off("pageerror", onPageError);
    }

    await context.close();
  }
});

test("public header keeps language controls out of the primary navigation", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1440, height: 1100 });

  for (const englishPath of languagePairs.map(([path]) => path)) {
    await page.goto(englishPath, { waitUntil: "networkidle" });
    await expect(page.locator("nav.public-shell").getByRole("link", { name: "PL", exact: true })).toHaveCount(0);
    await expect(page.locator("nav.public-shell").getByRole("link", { name: "EN", exact: true })).toHaveCount(0);
  }
});

test("mobile navigation excludes closed content, manages focus, and restores scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pl/why-witnessops", { waitUntil: "networkidle" });

  const toggle = page.locator('button[aria-controls="witnessops-mobile-menu"]');
  await expect(toggle).toHaveAttribute("aria-label", "Otwórz główną nawigację");
  const firstMenuLink = page.locator("#witnessops-mobile-menu a").first();
  expect(
    await firstMenuLink.evaluate((element) => {
      element.focus();
      return document.activeElement === element;
    }),
    "closed mobile links stay out of the focus order",
  ).toBe(false);

  const closedGeometry = await page.locator("main").evaluate((main) => {
    const box = main.getBoundingClientRect();
    return { top: box.top, left: box.left, width: box.width };
  });
  await toggle.focus();
  await openMobileMenu(page);
  await expect(toggle).toHaveAttribute("aria-label", "Zamknij główną nawigację");
  await expect(
    page.locator("#witnessops-mobile-menu").locator("a[href], button:not([disabled])").first(),
  ).toBeFocused();
  await page.locator("#witnessops-mobile-menu").getByRole("button", { name: "Usługi", exact: true }).click();
  await expect(page.locator('#witnessops-mobile-menu a[aria-current="page"]')).toHaveAttribute("href", "/pl/why-witnessops");
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("hidden");

  const menuVisuals = await page.evaluate(() => {
    const menu = document.querySelector<HTMLElement>("#witnessops-mobile-menu");
    const current = document.querySelector<HTMLElement>(
      '#witnessops-mobile-menu [aria-current="page"]',
    );
    const cta = document.querySelector<HTMLElement>(
      '#witnessops-mobile-menu a[href="/pl/review/request"]',
    );
    return {
      currentBackground: current ? getComputedStyle(current).backgroundColor : null,
      currentBorder: current ? getComputedStyle(current).borderLeftWidth : null,
      currentBorderColor: current ? getComputedStyle(current).borderLeftColor : null,
      currentColor: current ? getComputedStyle(current).color : null,
      menuBackground: menu ? getComputedStyle(menu).backgroundColor : null,
      ctaBackground: cta ? getComputedStyle(cta).backgroundColor : null,
      ctaColor: cta ? getComputedStyle(cta).color : null,
    };
  });
  expect(menuVisuals.currentBackground).not.toBe("rgb(238, 238, 238)");
  expect(menuVisuals.currentBorder).toBe("2px");
  expect(menuVisuals.currentBorderColor).toBe(canonicalChrome.accent);
  expect(menuVisuals.currentColor).toBe(canonicalChrome.primary);
  expect(menuVisuals.menuBackground).toBe(canonicalChrome.background);
  expect(menuVisuals.ctaBackground).toBe(canonicalChrome.accent);
  expect(menuVisuals.ctaColor).toBe(canonicalChrome.inverse);
  expect(contrastRatio(menuVisuals.ctaColor!, menuVisuals.ctaBackground!)).toBeGreaterThanOrEqual(4.5);
  const openGeometry = await page.locator("main").evaluate((main) => {
    const box = main.getBoundingClientRect();
    return {
      top: box.top,
      left: box.left,
      width: box.width,
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  expect(Math.abs(openGeometry.top - closedGeometry.top)).toBeLessThanOrEqual(1);
  expect(Math.abs(openGeometry.left - closedGeometry.left)).toBeLessThanOrEqual(1);
  expect(Math.abs(openGeometry.width - closedGeometry.width)).toBeLessThanOrEqual(1);
  expect(openGeometry.overflow).toBeLessThanOrEqual(1);

  const mobileTargets = page.locator("#witnessops-mobile-menu a:visible");
  for (let index = 0; index < (await mobileTargets.count()); index += 1) {
    expect((await mobileTargets.nth(index).boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }

  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");

  await openMobileMenu(page);
  await page.locator("#witnessops-mobile-menu").getByRole("button", { name: "Usługi", exact: true }).click();
  const nextPolishPage = page.locator('#witnessops-mobile-menu a[href="/pl/reviews/agent-action-security-review"]');
  await nextPolishPage.click();
  await expect(page).toHaveURL(/\/pl\/reviews\/agent-action-security-review$/);
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
});

test("media kit exposes the exact canonical logo package without mobile overflow", async ({
  browser,
}) => {
  const packagePath =
    "/media-kit/logo-system-v1/WitnessOps_Logo_System_v1.zip";
  const packageSha256 =
    "189edcf511639f5bc54f97dadaa011b9747ef81bc7e3879934784b675cdd6d53";

  for (const viewport of [
    { width: 1280, height: 900 },
    { width: 320, height: 740 },
  ]) {
    const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
    const page = await context.newPage();
    const response = await page.goto("/media-kit", { waitUntil: "networkidle" });

    expect(response?.status()).toBe(200);
    await expect(page.locator('[data-ui-proof-id="logo-system-package"]')).toBeVisible();
    await expect(page.locator("main")).toContainText("AI Agent Red Teaming");
    await expect(page.locator("#screenshots")).toHaveCount(0);
    await expect(page.locator('a[href^="/media-kit/witnessops-homepage-"]')).toHaveCount(0);
    await expect(page.getByRole("link", { name: /Download complete WitnessOps Logo System v1 ZIP/ })).toHaveAttribute(
      "href",
      packagePath,
    );
    await expect(page.locator("main")).toContainText(packageSha256);
    await expect(page.getByRole("link", { name: "Brand sheet SVG" })).toHaveAttribute(
      "href",
      "/media-kit/logo-system-v1/witnessops-brand-sheet.svg",
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBeLessThanOrEqual(1);

    if (viewport.width === 1280) {
      const packageResponse = await page.request.get(packagePath);
      expect(packageResponse.status()).toBe(200);
      expect(packageResponse.headers()["cache-control"]).toContain("immutable");
      expect(
        createHash("sha256").update(await packageResponse.body()).digest("hex"),
      ).toBe(packageSha256);

      const manifestResponse = await page.request.get(
        "/media-kit/logo-system-v1/manifest.json",
      );
      expect(manifestResponse.status()).toBe(200);
      const manifest = await manifestResponse.json();
      expect(manifest.status).toBe("CANONICAL_PRODUCTION_ASSET_SET");
      expect(manifest.files).toHaveLength(46);

      for (const fileName of ["witnessops-homepage-desktop.png", "witnessops-homepage-mobile.png"]) {
        const retiredImage = await page.request.get(`/media-kit/${fileName}`);
        expect(retiredImage.status()).toBe(404);
      }

      const polishResponse = await page.goto("/pl/media-kit", { waitUntil: "networkidle" });
      expect(polishResponse?.status()).toBe(200);
      await expect(page.locator("main")).toContainText("Red teaming agentów AI");
      await expect(page.locator("#screenshots")).toHaveCount(0);
      await expect(page.locator('a[href^="/media-kit/witnessops-homepage-"]')).toHaveCount(0);
      await expect(page.locator('[data-ui-proof-id="logo-system-package"]')).toBeVisible();
    }

    await context.close();
  }
});

test("mobile review request keeps the conversion form clear and legible", async ({
  browser,
}) => {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 320, height: 740 },
  ]) {
    const context = await browser.newContext({ viewport, reducedMotion: "reduce" });
    const page = await context.newPage();
    const response = await page.goto("/review/request", { waitUntil: "networkidle" });

    expect(response?.status()).toBe(200);
    await expect(page.getByRole("heading", { name: "Request a security assessment" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Ask WitnessOps" })).toHaveCount(0);

    const headerGeometry = await page.locator("nav.public-shell").evaluate((nav) => {
      const logo = nav.querySelector<HTMLElement>('a[aria-label="WitnessOps home"]');
      const menu = nav.querySelector<HTMLElement>(
        'button[aria-controls="witnessops-mobile-menu"]',
      );
      if (!logo || !menu) throw new Error("Expected the mobile brand lockup and menu control");
      const navBox = nav.getBoundingClientRect();
      const logoBox = logo.getBoundingClientRect();
      const menuBox = menu.getBoundingClientRect();
      return {
        navHeight: navBox.height,
        gap: menuBox.left - logoBox.right,
      };
    });
    expect(headerGeometry.navHeight).toBeLessThanOrEqual(64);
    expect(headerGeometry.gap).toBeGreaterThanOrEqual(8);

    const formState = await page.locator("#email").evaluate((input) => {
      const style = getComputedStyle(input);
      const box = input.getBoundingClientRect();
      const center = document.elementFromPoint(
        box.left + box.width / 2,
        box.top + box.height / 2,
      );
      return {
        border: style.borderTopColor,
        background: style.backgroundColor,
        fontSize: Number.parseFloat(style.fontSize),
        height: box.height,
        left: box.left,
        right: box.right,
        top: box.top,
        centerIsInput: center === input,
        clipped: box.left < 0 || box.right > document.documentElement.clientWidth,
        clientWidth: document.documentElement.clientWidth,
        innerHeight: window.innerHeight,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    });

    expect(formState.height).toBeGreaterThanOrEqual(48);
    expect(formState.fontSize).toBeGreaterThanOrEqual(16);
    expect(formState.left).toBeGreaterThanOrEqual(16);
    expect(formState.right).toBeLessThanOrEqual(formState.clientWidth - 16);
    expect(formState.top).toBeLessThan(formState.innerHeight);
    expect(formState.centerIsInput).toBe(true);
    expect(formState.clipped).toBe(false);
    expect(formState.overflow).toBeLessThanOrEqual(1);
    expect(contrastRatio(formState.border, formState.background)).toBeGreaterThanOrEqual(3);
    await context.close();
  }
});

test("unconfigured production pages expose no app destinations", async ({ page }) => {
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ["/", "/pricing", "/check"]) {
      await page.goto(route, { waitUntil: "networkidle" });
      // Include hidden desktop/mobile menu links, not just visible CTAs.
      await expect(page.locator('a[href*="app.witnessops.com"], a[href*="127.0.0.1:3020"]')).toHaveCount(0);
      await expect(page.locator('footer a').filter({ hasText: /^(Sign up|Log in|Assets|Reports|Settings)$/ })).toHaveCount(0);
      if (width < 1024) {
        await openMobileMenu(page);
        const accountActions = page.locator("[data-mobile-account-actions] a");
        await expect(accountActions.filter({ hasText: /^(Sign up|Log in|Zaloguj się)$/ })).toHaveCount(0);
        for (const href of await accountActions.evaluateAll((links) => links.map((link) => link.getAttribute("href") ?? ""))) {
          expect(href, `${route} mobile primary action`).not.toMatch(/app\.witnessops\.com|127\.0\.0\.1:3020|\/signup|\/login/);
        }
      }
      // /check stays published but is no longer a header or footer item (Design 2026-11-13).
      await expect(page.locator('nav a[href="/check"], footer a[href="/check"]')).toHaveCount(0);
      if (width < 1024) await page.keyboard.press("Escape");
    }
  }
});

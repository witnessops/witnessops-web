import { expect, test, type Page } from "@playwright/test";

// These tests read the actual V7 buyer pages. They end at the preview, before
// any mail, verification, CRM or telephone operation. No test inbox is required.
test.use({ serviceWorkers: "block" });

const routes = {
  reviews: { en: "/", pl: "/pl" },
  automation: { en: "/automation", pl: "/pl/automatyzacja" },
} as const;

const documents = [
  ["reviews", "en", "AI Agent Reviews", "Can your AI agent change a record it shouldn’t?", "A written quote first."],
  ["reviews", "pl", "Testy agentów AI", "Czy agent AI zmieni tylko to, na co mu pozwolisz?", "Najpierw wycena na piśmie."],
  ["automation", "en", "Automation", "Still copying enquiries into your CRM?", "Our written quote separates setup from running costs"],
  ["automation", "pl", "Automatyzacje", "Znowu papiery po godzinach?", "W pisemnej wycenie oddzielimy koszt wdrożenia od kosztów bieżących."],
] as const;

function stagingOrigin(baseURL?: string) {
  const url = new URL(process.env.WITNESSOPS_V7_ORIGIN ?? baseURL ?? "http://127.0.0.1:3001");
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (
    !((local && url.protocol === "http:") || url.protocol === "https:") ||
    /^(www\.)?witnessops\.com\.?$/i.test(url.hostname) ||
    url.username || url.password || url.pathname !== "/" || url.search || url.hash
  ) throw new Error("Specify a loopback or private HTTPS staging origin with no path or credentials.");
  return url.origin;
}

async function fits(page: Page) {
  const violations = await page.evaluate(() => {
    const issues: string[] = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) issues.push("page width");
    for (const dialog of document.querySelectorAll("dialog[open]")) {
      const r = dialog.getBoundingClientRect();
      if (r.x < -1 || r.y < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
        issues.push(dialog.id + " bounds");
      if (dialog.scrollWidth > dialog.clientWidth + 1) issues.push(dialog.id + " width");
    }
    return issues;
  });
  expect(violations).toEqual([]);
}

for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
  for (const [service, lang, title, heading, quote] of documents) {
    test(`V7 ${service} ${lang} ${viewport.width}x${viewport.height} preview only`, async ({ page, baseURL }, info) => {
      const origin = stagingOrigin(baseURL);
      const path = routes[service][lang];
      const url = origin + path;
      const pl = lang === "pl";
      const auto = service === "automation";
      const opposite = routes[service][pl ? "en" : "pl"];
      const language = page.locator("header .langs a:not([aria-current])");
      const blocked: string[] = [];
      const errors: string[] = [];
      page.on("pageerror", e => errors.push(e.message));
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.context().route("**/*", async route => {
        const request = route.request();
        const target = new URL(request.url());
        if (target.origin !== origin || request.method() !== "GET" ||
            (request.isNavigationRequest() && request.url() !== url)) {
          blocked.push(request.method() + " " + target.pathname);
          return route.abort("blockedbyclient");
        }
        // Never follow a redirect to a public page, sign-in or external asset.
        const response = await route.fetch({ maxRedirects: 0 });
        if (response.status() >= 300 && response.status() < 400) {
          blocked.push("redirect " + target.pathname);
          return route.abort("blockedbyclient");
        }
        return route.fulfill({ response });
      });
      const response = await page.goto(url, { waitUntil: "load" });
      expect(response?.status()).toBe(200);
      expect(response?.headers()["content-type"]).toMatch(/^text\/html/i);
      expect(response?.headers()["content-language"]).toBe(lang);
      await expect(page).toHaveURL(url);
      await page.evaluate(async () => { await document.fonts.ready; });
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page).toHaveTitle(title + " | WitnessOps");
      await expect(page.locator("h1")).toHaveText(heading);
      await expect(page.locator(auto ? "#enquiry" : ".pitch .fine")).toContainText(quote);
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://witnessops.com" + path);
      for (const code of ["en", "pl", "x-default"] as const) {
        const href = "https://witnessops.com" + routes[service][code === "pl" ? "pl" : "en"];
        await expect(page.locator(`link[rel="alternate"][hreflang="${code}"]`)).toHaveAttribute("href", href);
      }
      await expect(language).toHaveAttribute("href", opposite);
      await expect(page.locator("[data-stage-code], [data-test-inbox]")).toHaveCount(0);
      await expect(page.locator("footer").getByRole("link", { name: "Sovereign Human Playbook", exact: true }))
        .toHaveAttribute("href", (pl ? "/pl" : "") + "/books/sovereign-human-playbook");
      // The Polish review dialog also requests a code. Check the visible page before opening it.
      await expect(page.getByRole("button", { name: /^(Email me a code|Wyślij mi kod)$/ })).toHaveCount(0);
      for (const action of ["tel", "sms"]) {
        const links = page.locator(`a[href^="${action}:"]`);
        await expect(links).toHaveCount(pl ? (auto ? 2 : 1) : 0);
        for (const link of await links.all()) await expect(link).toHaveAttribute("href", action + ":+48579333582");
      }
      await fits(page);
      const capture = async (label: string) => {
        await info.attach(label, {
          body: await page.screenshot({ animations: "disabled" }),
          contentType: "image/png",
        });
      };
      await capture("entry");
      const menu = page.locator("header .toggle");
      const nav = page.locator("#primary");
      if (viewport.width < 821) {
        await menu.click();
        await expect(menu).toHaveAttribute("aria-expanded", "true");
      }
      await expect(nav).toBeVisible();
      await expect(nav.locator('a[aria-current="page"]')).toHaveAttribute("href", path);
      await expect(nav.locator(`a[href="${routes[auto ? "reviews" : "automation"][lang]}"]`)).toBeVisible();
      if (viewport.width < 821) {
        await page.keyboard.press("Escape");
        await expect(nav).toBeHidden();
      }

      if (auto) {
        for (const [index, task] of ["enquiries", "appointments", "reports"].entries()) {
          const choice = page.locator(`[data-choice="${index}"]`);
          await choice.click();
          await expect(choice).toHaveAttribute("aria-pressed", "true");
          await expect(page.locator(`[data-case="${index}"]`)).toBeVisible();
          await expect(language).toHaveAttribute("href", opposite + "?task=" + task + "#example");
        }
        await page.locator('[data-topic="2"]').click();
        await expect(page.locator('#contact select[name="topic"]')).toHaveValue("2");
      } else {
        await page.locator("[data-replay]").click();
        await expect(page.locator("#verdict")).toContainText(pl ? "Koniec symulacji." : "Replay complete.");
        for (const [name, state, saved] of [
          ["Acme", "allowed", pl ? "Sprawdzony" : "Reviewed"],
          ["Initech", "denied", pl ? "Nowy" : "New"],
        ]) {
          const account = page.locator(`#crm [data-account="${name}"]`);
          await expect(account).toHaveAttribute("data-state", state);
          await expect(account.locator(".saved b")).toHaveText(saved);
        }
        await page.locator("[data-finding]").click();
        await expect(page.locator("#finding")).toBeVisible();
        await fits(page);
        await page.locator("#finding [data-close-finding]").click();
        await expect(page.locator("#finding")).toBeHidden();
        await page.locator("#crm [data-open]").click();
      }

      const dialog = page.locator("#contact");
      const form = dialog.locator("form:not(#verify)");
      const email = form.locator('[name="email"]');
      const need = form.locator('[name="need"]');
      const systems = form.locator('[name="systems"]');
      const preview = form.locator('button[type="submit"]');
      const draft = dialog.locator("#draft pre");
      const brief = auto ? "Excel weekly report <sample>" : "Acme only <sample>";
      await expect(dialog).toBeVisible();
      await fits(page);
      await preview.click();
      await expect(email).toHaveAttribute("aria-invalid", "true");
      await email.fill("buyer-test@example.org");
      await preview.click();
      await expect(need).toHaveAttribute("aria-invalid", "true");
      await need.fill(brief);
      if (!auto) {
        await preview.click();
        await expect(systems).toHaveAttribute("aria-invalid", "true");
        await dialog.locator("[data-unknown]").click();
      }
      await systems.fill(auto ? "Excel" : "CRM");
      await preview.click();
      await expect(draft).toBeVisible();
      await expect(draft).toContainText(brief);
      await expect(draft.locator("sample")).toHaveCount(0);
      await expect(draft).toContainText("buyer-test@example.org");
      await expect(draft).toContainText(auto ? (pl ? "Raporty" : "Reports") : (pl ? "Jeszcze nie wiem" : "Not sure yet"));
      const send = dialog.locator("[data-send]");
      await expect(send).toBeEnabled();
      await expect(send).toHaveText(auto ? (pl ? "Wyślij zapytanie" : "Send enquiry") : (pl ? "Wyślij mi kod" : "Get email code"));
      await fits(page);
      await capture("preview");
      await dialog.locator("[data-edit]").click();
      await expect(need).toHaveValue(brief);
      await dialog.locator("[data-clear]").click();
      await expect(email).toHaveValue("");
      await expect(need).toHaveValue("");
      await dialog.locator("[data-close]").click();
      await expect(dialog).toBeHidden();
      expect(errors).toEqual([]);
      expect(blocked).toEqual([]);
    });
  }
}

for (const lang of ["en", "pl"] as const) {
  test("V7 legacy Playbook bookmark and return home in " + lang, async ({ page, baseURL }) => {
    const origin = stagingOrigin(baseURL);
    const home = origin + routes.reviews[lang];
    const book = origin + (lang === "pl" ? "/pl" : "") + "/books/sovereign-human-playbook";
    const prefetches: string[] = [];
    await page.route("**/*", async route => {
      const request = route.request();
      const url = new URL(request.url());
      if (url.origin !== origin || request.method() !== "GET") return route.abort();
      if (url.pathname === routes.reviews[lang] && url.searchParams.has("_rsc")) prefetches.push(url.pathname);
      const response = await route.fetch({ maxRedirects: 0 });
      if (response.status() >= 300 && response.status() < 400) return route.abort();
      return route.fulfill({ response });
    });
    await page.goto(home + "?via=bookmark#book-heading", { waitUntil: "commit" });
    await expect(page).toHaveURL(book + "?via=bookmark#playbook-heading");
    await expect(page.getByRole("button", { name: lang === "pl" ? "Wyślij mi kod" : "Email me a code", exact: true })).toBeVisible();
    await page.locator("a.mobile-brand-lockup").click();
    await expect(page).toHaveURL(home);
    await expect(page.locator("header .langs")).toBeVisible();
    expect(prefetches).toEqual([]);
  });
}

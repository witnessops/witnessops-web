import { PUBLIC_CONTACT_EMAIL } from "../../apps/witnessops-web/src/lib/public-contact";
import { expect, test } from "@playwright/test";
import { buyerServiceById } from "../../apps/witnessops-web/src/lib/buyer-services";
import { PUBLIC_AGENT_ACTION_OFFER } from "../../apps/witnessops-web/src/lib/commercial-truth";
import { PUBLIC_AGENT_ACTION_REVIEW_ID } from "../../apps/witnessops-web/src/lib/public-paid-reviews";

const viewports = [
  { width: 1440, height: 1100 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 320, height: 740 },
] as const;

const engineeringOffers = [
  { id: "ai-agent-architecture-review", name: "AI Agent Architecture Review", price: "€750", timing: { en: "1–2 working days", pl: "1–2 dni robocze" } },
  { id: "ai-agent-implementation-sprint", name: "AI Agent Implementation Sprint", price: "€1,500", timing: { en: "5 working days · proposed scope", pl: "5 dni roboczych · proponowany zakres" } },
  { id: "ai-agent-infrastructure", name: "AI Agent Infrastructure", price: "€5,000+", timing: { en: "Individually scoped", pl: "Zakres ustalany indywidualnie" } },
] as const;

for (const locale of ["en", "pl"] as const) {
  for (const viewport of viewports) {
    const path = locale === "pl" ? "/pl/catalog" : "/catalog";
    test(`${locale} service catalogue preserves engineering and review handoffs at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      const consoleErrors: string[] = [];
      const pageErrors: string[] = [];
      page.on("console", (message) => { if (message.type() === "error") consoleErrors.push(message.text()); });
      page.on("pageerror", (error) => pageErrors.push(error.message));

      const response = await page.goto(path, { waitUntil: "networkidle" });
      expect(response?.status(), `${path} should return 200`).toBe(200);
      expect(response?.request().redirectedFrom(), `${path} should serve its own catalogue`).toBeNull();
      expect(new URL(page.url()).pathname).toBe(path);
      await expect(page.locator("main h1")).toHaveText(locale === "pl" ? "Usługi dla agentów AI" : "AI agent services");

      const engineeringCards = page.locator("article[data-engineering-offer]");
      await expect(engineeringCards).toHaveCount(3);
      expect(await engineeringCards.evaluateAll(cards => cards.map(card => card.getAttribute("data-engineering-offer")))).toEqual(engineeringOffers.map(offer => offer.id));
      const emailLabel = locale === "pl" ? "Poproś o wycenę zakresu" : "Request a scoped quote";
      for (const offer of engineeringOffers) {
        const card = page.locator(`article[data-engineering-offer="${offer.id}"]`);
        await expect(card.getByRole("heading", { name: offer.name, exact: true })).toBeVisible();
        await expect(card).not.toContainText(offer.price);
        await expect(card.getByText(offer.timing[locale], { exact: true })).toBeVisible();
        await expect(card.locator("a")).toHaveCount(1);
        const email = card.getByRole("link", { name: `${emailLabel}: ${offer.name}`, exact: true });
        await expect(email).toHaveText(emailLabel);
        await expect(email).toHaveAccessibleName(`${emailLabel}: ${offer.name}`);
        const emailUrl = new URL((await email.getAttribute("href")) ?? "");
        expect(emailUrl.protocol).toBe("mailto:");
        expect(emailUrl.pathname).toBe(PUBLIC_CONTACT_EMAIL);
        expect([...emailUrl.searchParams.keys()]).toEqual(["subject"]);
        expect(emailUrl.searchParams.get("subject")).toBe(`WitnessOps request — ${offer.name}`);
        await expect(card.locator('a[href*="/review/request"]')).toHaveCount(0);
      }

      const serviceCards = page.locator("article[data-buyer-service]");
      await expect(serviceCards).toHaveCount(1);
      const agentActionCard = serviceCards.first();
      await expect(agentActionCard).toHaveAttribute("data-buyer-service", PUBLIC_AGENT_ACTION_REVIEW_ID);
      await expect(agentActionCard).toHaveAttribute("data-price-contract", buyerServiceById(PUBLIC_AGENT_ACTION_REVIEW_ID).commercialContract.price);
      await expect(agentActionCard).toHaveAttribute("data-timing-contract", buyerServiceById(PUBLIC_AGENT_ACTION_REVIEW_ID).commercialContract.timing);
      await expect(agentActionCard).toContainText(PUBLIC_AGENT_ACTION_OFFER.name[locale]);
      await expect(agentActionCard).toContainText(PUBLIC_AGENT_ACTION_OFFER.price[locale]);
      await expect(agentActionCard).toContainText(PUBLIC_AGENT_ACTION_OFFER.timing[locale]);
      await expect(agentActionCard).not.toContainText("Agent Risk & Control Review");
      await expect(agentActionCard).not.toContainText("AI Agent Tools & Access Review");
      await expect(agentActionCard).not.toContainText("From €1,500");
      await expect(agentActionCard).not.toContainText(/10 working days|10 dni roboczych|3 working days|€550|550 €/);

      const reviewLinks = agentActionCard.locator("a");
      await expect(reviewLinks).toHaveCount(2);
      const requestLink = reviewLinks.first();
      const requestUrl = new URL((await requestLink.getAttribute("href")) ?? "", "http://witnessops.test");
      expect(requestUrl.pathname).toBe(locale === "pl" ? "/pl/review/request" : "/review/request");
      expect(requestUrl.searchParams.get("offerId")).toBe(PUBLIC_AGENT_ACTION_REVIEW_ID);
      expect(requestUrl.searchParams.has("productId")).toBe(false);
      expect(requestUrl.searchParams.get("offer")).toBe(PUBLIC_AGENT_ACTION_OFFER.name[locale]);
      await expect(requestLink).toHaveText(locale === "pl" ? "Zapytaj o ocenę bezpieczeństwa" : "Request a security assessment");
      await expect(reviewLinks.nth(1)).toHaveAttribute("href", `${locale === "pl" ? "/pl" : ""}/reviews/agent-action-security-review`);

      const cardVisuals = await agentActionCard.evaluate((card) => {
        const style = getComputedStyle(card);
        const primaryCtaStyle = getComputedStyle(card.querySelector<HTMLElement>("a")!);
        return {
          background: style.backgroundColor,
          color: style.color,
          tokens: {
            background: style.getPropertyValue("--color-surface-bg").trim().toLowerCase(),
            card: style.getPropertyValue("--color-surface-card").trim().toLowerCase(),
            primary: style.getPropertyValue("--color-text-primary").trim().toLowerCase(),
            accent: style.getPropertyValue("--color-brand-accent").trim().toLowerCase(),
            inverse: style.getPropertyValue("--color-text-inverse").trim().toLowerCase(),
          },
          primaryCtaBackground: primaryCtaStyle.backgroundColor,
          primaryCtaColor: primaryCtaStyle.color,
        };
      });
      expect(cardVisuals.background).toBe("rgb(18, 19, 16)");
      expect(cardVisuals.color).toBe("rgb(245, 241, 232)");
      expect(cardVisuals.tokens).toEqual({ background: "#0b0c0b", card: "#121310", primary: "#f5f1e8", accent: "#b89b62", inverse: "#0b0c0b" });
      expect(cardVisuals.primaryCtaBackground).toBe("rgb(184, 155, 98)");
      expect(cardVisuals.primaryCtaColor).toBe("rgb(11, 12, 11)");

      await expect(page.locator('[data-buyer-service="external-exposure-assessment"]')).toHaveCount(0);
      await expect(page.locator("main")).not.toContainText("Request an external review");
      await expect(page.locator("main")).not.toContainText("Zgłoś przegląd ekspozycji");
      await expect(page.locator("main")).not.toContainText(/Access Removal|Internet Footprint Review|Early Bird|€500/);
      await expect(page.locator('main a[href="/catalog/workflows"]')).toHaveCount(0);
      await expect(page.locator('[data-one-pager], main a[href$=".pdf"]')).toHaveCount(0);
      await expect(page.locator('[data-buyer-service="professional-public-footprint-audit"], [data-buyer-service="one-server-security-check"], [data-buyer-service="automation-repair-handover"], [data-buyer-service="customer-security-review-sprint"], [data-buyer-service="agent-tools-access-review"]')).toHaveCount(0);
      await expect(page.locator('a[href*="buy.stripe.com"], a[href*="checkout.stripe.com"]')).toHaveCount(0);
      await expect(page.locator("main form")).toHaveCount(0);

      const dimensions = await page.evaluate(() => ({ clientWidth: document.documentElement.clientWidth, scrollWidth: document.documentElement.scrollWidth }));
      expect(dimensions.scrollWidth, `${path} should not overflow`).toBeLessThanOrEqual(dimensions.clientWidth + 1);
      const articleLinks = page.locator("main article a");
      await expect(articleLinks).toHaveCount(5);
      for (let index = 0; index < (await articleLinks.count()); index += 1) {
        const link = articleLinks.nth(index);
        expect((await link.boundingBox())?.height, `${path} article CTA ${index} height`).toBeGreaterThanOrEqual(44);
        expect((await link.textContent())?.trim().length ?? 0).toBeGreaterThan(0);
        await link.focus();
        const hasVisibleFocus = await link.evaluate((element) => {
          const style = window.getComputedStyle(element);
          return style.outlineStyle !== "none" || style.boxShadow !== "none";
        });
        expect(hasVisibleFocus, `${path} article CTA ${index} focus indicator`).toBe(true);
      }
      const clippedCards = await page.locator("main article").evaluateAll(articles => articles.filter(article => {
        const box = article.getBoundingClientRect();
        return box.left < -1 || box.right > document.documentElement.clientWidth + 1;
      }).length);
      expect(clippedCards, `${path} should not clip offer cards`).toBe(0);
      expect(consoleErrors).toEqual([]);
      expect(pageErrors).toEqual([]);
    });
  }
}

test("pricing opens the agent review and the external review URL stays parked", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const response = await page.goto("/pricing", { waitUntil: "networkidle" });
  expect(response?.status()).toBe(200);
  await expect(page).toHaveURL(/\/reviews\/agent-action-security-review$/);
  await expect(page.locator('[data-buyer-service="external-exposure-assessment"]')).toHaveCount(0);
  await page.goto("/reviews/external-attack-surface-review", { waitUntil: "networkidle" });

  const detail = page.locator("main");
  await expect(detail).toHaveAttribute("data-offer-status", "parked");
  await expect(detail.locator("h1")).toHaveText("External Attack Surface Review is no longer available");
  await expect(detail).toContainText("AI Agent Red Teaming is a separate service.");
  await expect(detail).toContainText("Issued agreements keep their original terms.");
  await expect(detail).not.toContainText(/[€£$]\s*\d/);
  await expect(detail).not.toContainText("€1,900");
  await expect(detail).not.toContainText(/3 working days|three working days|€550|550 €/);
  const fit = detail.getByRole("link", { name: "Explore AI Agent Red Teaming", exact: true });
  await expect(fit).toHaveAttribute("href", "/reviews/agent-action-security-review");
  await expect(page.locator('a[href*="buy.stripe.com"], a[href*="checkout.stripe.com"]')).toHaveCount(0);
  await expect(detail.locator("form")).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

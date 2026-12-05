import { buyerPublicOfferRequestHref } from "../../apps/witnessops-web/src/lib/buyer-services";
import { PUBLIC_AGENT_ACTION_REVIEW_ID } from "../../apps/witnessops-web/src/lib/public-paid-reviews";
import type { Page } from "@playwright/test";
import type { CheckResult, Metrics } from "./report";
import type { ReducedMotion, ScenarioSeverity } from "./scenarios";

const uiProofSelector = (id: string) => `[data-ui-proof-id="${id}"]`;

// Follow the rendered responsive copy without duplicating the production breakpoint.
// Keep this locator strict: zero or two visible paragraphs must fail the proof.
export function activeHeroSupport(page: Page) {
  return page.locator(
    ["homepage-hero-body", "homepage-hero-mobile-body", "homepage-hero-narrow-body"]
      .map(id => `${uiProofSelector(id)}:visible`)
      .join(", "),
  );
}

export async function checkHomepageHero(
  page: Page,
  severity: ScenarioSeverity,
  reducedMotion: ReducedMotion,
): Promise<{ checks: CheckResult[]; metrics: Metrics }> {
  const checks: CheckResult[] = [];
  checks.push(await selectorExists(page, "homepage-hero", severity));
  checks.push(await selectorExists(page, "homepage-hero-headline", severity));
  const support = activeHeroSupport(page);
  const supportCount = await support.count();
  checks.push({
    name: "one active hero support paragraph exists",
    status: supportCount === 1 ? "pass" : "fail",
    severity,
    expected: "exactly 1 visible support paragraph",
    actual: supportCount,
  });
  checks.push(await selectorExists(page, "homepage-hero-primary-cta", severity));
  checks.push(await selectorExists(page, "homepage-sample-review-cta", severity));
  checks.push(
    await selectorVisible(page, "homepage-hero-headline", "headline visible", severity),
  );
  const supportReadable = supportCount === 1 && await support.evaluate(element => {
    const bounds = element.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(element);
    const text = range.getBoundingClientRect();
    return Boolean(element.textContent?.trim())
      && Number.parseFloat(getComputedStyle(element).fontSize) >= 16
      && text.left >= bounds.left - 1 && text.right <= bounds.right + 1
      && text.top >= bounds.top - 1 && text.bottom <= bounds.bottom + 1
      && text.left >= -1 && text.right <= document.documentElement.clientWidth + 1;
  });
  checks.push({
    name: "active support copy visible, readable and bounded",
    status: supportReadable ? "pass" : "fail",
    severity,
    expected: "nonempty, readable text contained in its paragraph and viewport width",
    actual: supportReadable,
  });
  checks.push(
    await selectorVisible(
      page,
      "homepage-hero-primary-cta",
      "primary CTA visible",
      severity,
    ),
  );
  checks.push(
    await selectorVisible(page, "homepage-sample-review-cta", "sample CTA visible", severity),
  );

  const ctaBox = await page
    .locator(uiProofSelector("homepage-hero-primary-cta"))
    .first()
    .boundingBox()
    .catch(() => null);
  checks.push({
    name: "primary CTA width >= 44 CSS px",
    status: ctaBox && ctaBox.width >= 44 ? "pass" : "fail",
    severity,
    expected: ">= 44",
    actual: ctaBox?.width ?? null,
  });
  checks.push({
    name: "primary CTA height >= 44 CSS px",
    status: ctaBox && ctaBox.height >= 44 ? "pass" : "fail",
    severity,
    expected: ">= 44",
    actual: ctaBox?.height ?? null,
  });

  const viewport = page.viewportSize();
  checks.push({
    name: "assessment link fully inside the initial viewport",
    status: ctaBox && viewport && await page.evaluate(() => scrollY === 0)
      && ctaBox.x >= 0 && ctaBox.y >= 0 && ctaBox.x + ctaBox.width <= viewport.width
      && ctaBox.y + ctaBox.height <= viewport.height ? "pass" : "fail",
    severity,
    expected: "entire assessment link visible before scrolling",
    actual: ctaBox ? JSON.stringify(ctaBox) : null,
  });

  const heroBox = await page
    .locator(uiProofSelector("homepage-hero"))
    .first()
    .boundingBox()
    .catch(() => null);
  checks.push({
    name: "homepage hero has a rendered box",
    status: Boolean(heroBox && heroBox.width > 0 && heroBox.height > 0) ? "pass" : "fail",
    severity,
    expected: "positive width and height",
    actual: heroBox ? `${heroBox.width}x${heroBox.height}` : null,
  });

  const primaryCtaHref = await page
    .locator(uiProofSelector("homepage-hero-primary-cta"))
    .first()
    .getAttribute("href")
    .catch(() => null);
  const locale = new URL(page.url()).pathname.startsWith("/pl") ? "pl" : "en";
  const expectedFitCheckHref = buyerPublicOfferRequestHref(
    locale,
    PUBLIC_AGENT_ACTION_REVIEW_ID,
  );
  checks.push({
    name: "primary CTA opens the supported check or enquiry entry",
    status: primaryCtaHref === expectedFitCheckHref ? "pass" : "fail",
    severity,
    expected: expectedFitCheckHref,
    actual: primaryCtaHref,
  });

  const demoCtaHref = await page
    .locator(uiProofSelector("homepage-sample-review-cta"))
    .first()
    .getAttribute("href")
    .catch(() => null);
  // EN and PL homepages link the example record on the review page (Design 2026-11-13).
  const expectedDemoHref = `${locale === "pl" ? "/pl" : ""}/reviews/agent-action-security-review#example-record`;
  checks.push({
    name: "sample CTA opens the supported sample destination",
    status: demoCtaHref === expectedDemoHref ? "pass" : "fail",
    severity,
    expected: expectedDemoHref,
    actual: demoCtaHref,
  });

  const scrollMetrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  checks.push({
    name: "no horizontal scroll",
    status:
      scrollMetrics.scrollWidth <= scrollMetrics.clientWidth + 1 ? "pass" : "fail",
    severity,
    expected: "scrollWidth <= clientWidth + 1",
    actual: `${scrollMetrics.scrollWidth}/${scrollMetrics.clientWidth}`,
  });

  const activeAnimationCount = await activeHeroAnimationCount(page);
  checks.push({
    name: "reduced-motion animation risk absent",
    status:
      reducedMotion === "reduce"
        ? activeAnimationCount === 0
          ? "pass"
          : "fail"
        : "pass",
    severity,
    expected:
      reducedMotion === "reduce"
        ? "0 active CSS animations inside homepage hero"
        : "not applicable unless reduced motion is active",
    actual: activeAnimationCount,
  });

  const cls = await page
    .evaluate(() =>
      Number((window as unknown as { __uiProofCls?: number }).__uiProofCls ?? 0),
    )
    .catch(() => 0);
  checks.push({
    name: "CLS under 0.1",
    status: cls < 0.1 ? "pass" : "fail",
    severity,
    expected: "< 0.1",
    actual: Number(cls.toFixed(4)),
  });

  return {
    checks,
    metrics: {
      cls: Number(cls.toFixed(4)),
      ctaWidth: ctaBox ? Number(ctaBox.width.toFixed(2)) : undefined,
      ctaHeight: ctaBox ? Number(ctaBox.height.toFixed(2)) : undefined,
      scrollWidth: scrollMetrics.scrollWidth,
      clientWidth: scrollMetrics.clientWidth,
      activeAnimationCount,
    },
  };
}

export function screenshotEmittedCheck(
  emitted: boolean,
  screenshotPath: string,
  severity: ScenarioSeverity,
): CheckResult {
  return {
    name: "scenario screenshot emitted",
    status: emitted ? "pass" : "fail",
    severity,
    expected: "screenshot file exists",
    actual: emitted ? screenshotPath : null,
  };
}

async function selectorExists(
  page: Page,
  id: string,
  severity: ScenarioSeverity,
): Promise<CheckResult> {
  const count = await page.locator(uiProofSelector(id)).count();
  return {
    name: `${id} exists`,
    status: count > 0 ? "pass" : "fail",
    severity,
    expected: ">= 1",
    actual: count,
  };
}

async function selectorVisible(
  page: Page,
  id: string,
  label: string,
  severity: ScenarioSeverity,
): Promise<CheckResult> {
  const locator = page.locator(uiProofSelector(id)).first();
  const exists = (await locator.count()) > 0;
  const visible = exists ? await locator.isVisible() : false;
  return {
    name: label,
    status: visible ? "pass" : "fail",
    severity,
    expected: "visible",
    actual: visible,
  };
}

async function activeHeroAnimationCount(page: Page): Promise<number> {
  return page
    .locator(uiProofSelector("homepage-hero"))
    .first()
    .evaluate((hero) => {
      const parseDurationMs = (value: string): number => {
        const trimmed = value.trim();
        if (trimmed.endsWith("ms")) {
          return Number.parseFloat(trimmed) || 0;
        }
        if (trimmed.endsWith("s")) {
          return (Number.parseFloat(trimmed) || 0) * 1000;
        }
        return Number.parseFloat(trimmed) || 0;
      };

      return Array.from(hero.querySelectorAll("*")).filter((element) => {
        const style = window.getComputedStyle(element);
        const names = style.animationName.split(",").map((name) => name.trim());
        const durations = style.animationDuration
          .split(",")
          .map((duration) => parseDurationMs(duration));
        const playStates = style.animationPlayState
          .split(",")
          .map((state) => state.trim());
        return names.some((name, index) => {
          const duration = durations[index] ?? durations[0] ?? 0;
          const playState = playStates[index] ?? playStates[0] ?? "running";
          return name !== "none" && duration > 0 && playState !== "paused";
        });
      }).length;
    })
    .catch(() => Number.NaN);
}

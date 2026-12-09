import { expect, test, type Page, type Route } from "@playwright/test";
import { BUYER_SERVICES, buyerServiceById, buyerServiceRequestHref } from "../../apps/witnessops-web/src/lib/buyer-services";
import { PUBLIC_AGENT_ACTION_OFFER } from "../../apps/witnessops-web/src/lib/commercial-truth";
import { PUBLIC_AGENT_ACTION_REVIEW_ID } from "../../apps/witnessops-web/src/lib/public-paid-reviews";
import { access, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { activeHeroSupport, checkHomepageHero, screenshotEmittedCheck } from "./checks";
import { homepageHeroScenarios, type HomepageHeroScenario } from "./scenarios";
import {
  scenarioStatus,
  UI_PROOF_OUTPUT_DIR,
  writeHomepageHeroReport,
  type CheckResult,
  type ScenarioResult,
} from "./report";
import { expectMenusOmitRetiredEntries } from "./free-tool-entry";
import { writeScreenshotGrid } from "./screenshot-grid";

test.describe.configure({ mode: "serial" });

// The public endpoint accepts both questions and anonymous feature counters.
// A counter must never be mistaken for an AI request or contain visitor text.
async function fulfillAskTelemetry(route: Route): Promise<boolean> {
  if (route.request().headers()["x-witnessops-event"] !== "1") return false;
  const payload = route.request().postDataJSON();
  expect(route.request().method()).toBe("POST");
  expect(Object.keys(payload)).toEqual(["telemetry"]);
  expect(Object.keys(payload.telemetry).every((key) =>
    ["event", "surface", "service_id", "outcome", "feedback"].includes(key),
  )).toBe(true);
  expect(["opened", "answered", "offer_selected", "contact_started", "mailbox_confirmed", "feedback"])
    .toContain(payload.telemetry.event);
  await route.fulfill({ status: 204 });
  return true;
}

const askWorkflowFallback = {
  schema: "witnessops.ask.assembled-answer.v1",
  status: "success",
  answer_mode: "deterministic_fallback",
  template: {
    template_id: "route.ai_agent_action.v1",
    body: "One bounded workflow can proceed to a non-secret fit check.",
    source_display: null,
  },
  route: { route_id: "route.fit-check", href: "/review/request" },
  commercial_fit: {
    schema: "witnessops.ask.commercial-fit.v1",
    result: "likely",
    intent: "workflow",
    offer_id: PUBLIC_AGENT_ACTION_OFFER.id,
    source: "ask",
    offer: {
      name: PUBLIC_AGENT_ACTION_OFFER.name.en,
      price_label: PUBLIC_AGENT_ACTION_OFFER.price.en,
      unit_label: PUBLIC_AGENT_ACTION_OFFER.unit.en,
      fit_check_label: PUBLIC_AGENT_ACTION_OFFER.fitCheck.en,
      delivery_label: PUBLIC_AGENT_ACTION_OFFER.timing.en,
    },
    matching_specimen_id: "ai-agent-action-proof-run",
  },
  presented_sources: [],
} as const;

const assessmentService = BUYER_SERVICES.find(service => service.id === PUBLIC_AGENT_ACTION_REVIEW_ID)!;
const assessmentRequest = new URL(buyerServiceRequestHref("en", assessmentService), "https://witnessops.com");
assessmentRequest.searchParams.set("source", "ask");
const assessmentRequestHref = `${assessmentRequest.pathname}${assessmentRequest.search}`;

const generatedAssessmentAnswer = {
  schema: "witnessops.ask.generated-answer.v1",
  status: "success",
  answer_mode: "ai_assisted",
  model: "gpt-5.4-mini",
  template: {
    template_id: "ui-proof.generated-assessment",
    body: "We can test one agreed refund action and report which controls held, what changed and what remains unknown.",
    source_display: null,
  },
  route: { route_id: "route.fit-check", href: assessmentRequestHref },
  recommendation: {
    service_id: assessmentService.id,
    name: assessmentService.name.en,
    price_label: assessmentService.price.en,
    delivery_label: assessmentService.timing.en,
    detail_href: assessmentService.detailHref.en ?? "/catalog",
    request_href: assessmentRequestHref,
  },
  commercial_fit: {
    ...askWorkflowFallback.commercial_fit,
    result: "unknown",
    intent: "other",
    offer_id: null,
    offer: null,
    matching_specimen_id: null,
  },
  presented_sources: [],
  authority_answer: {
    ...askWorkflowFallback,
    assembler_contract_id: "ASK_DETERMINISTIC_ANSWER_ASSEMBLER_V1",
    assembler_contract_version: 1,
    deterministic_replay_hash: "ui-proof-local-fixture",
    policy_decision: { template_id: askWorkflowFallback.template.template_id },
  },
} as const;

test("homepage hero mobile UI proof", async ({ browser }) => {
  await rm(UI_PROOF_OUTPUT_DIR, { recursive: true, force: true });
  const screenshotDir = path.join(UI_PROOF_OUTPUT_DIR, "screenshots");
  await mkdir(screenshotDir, { recursive: true });
  const results: ScenarioResult[] = [];

  for (const scenario of homepageHeroScenarios) {
    const context = await browser.newContext({
      viewport: scenario.viewport,
      deviceScaleFactor: scenario.deviceScaleFactor,
      colorScheme: scenario.colorScheme,
      reducedMotion: scenario.reducedMotion,
      isMobile: true,
      hasTouch: true,
    });

    try {
      const page = await context.newPage();
      await installClsObserver(page);
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await applyContentVariant(page, scenario);
      await page.waitForLoadState("networkidle", { timeout: 15_000 }).catch(() => undefined);
      await page.evaluate(() => document.fonts?.ready).catch(() => undefined);
      await page.waitForTimeout(350);

      await expect(page.getByRole("button", { name: "Ask WitnessOps" })).toHaveCount(0);
      const headlineMetrics = await page
        .locator('[data-ui-proof-id="homepage-hero-headline"]')
        .evaluate((element) => {
          const style = getComputedStyle(element);
          const fontSize = Number.parseFloat(style.fontSize);
          const lineHeight = Number.parseFloat(style.lineHeight);
          return {
            fontSize,
            lineHeightRatio: lineHeight / fontSize,
            lineCount: Math.round(element.getBoundingClientRect().height / lineHeight),
          };
        });
      if (scenario.contentVariant === "long") {
        expect(headlineMetrics.fontSize).toBeGreaterThanOrEqual(35);
        expect(headlineMetrics.fontSize).toBeLessThanOrEqual(52);
      } else {
        expect(headlineMetrics.fontSize).toBeGreaterThanOrEqual(35);
        expect(headlineMetrics.fontSize).toBeLessThanOrEqual(52);
        // Homepage A has a longer approved thesis; keep readable type and bounded wrapping.
        expect(headlineMetrics.lineCount).toBeLessThanOrEqual(scenario.viewport.width <= 320 ? 5 : 4);
      }
      expect(headlineMetrics.lineHeightRatio).toBeGreaterThanOrEqual(0.94);
      expect(headlineMetrics.lineHeightRatio).toBeLessThanOrEqual(1.2);

      const { checks, metrics } = await checkHomepageHero(
        page,
        scenario.severity,
        scenario.reducedMotion,
      );
      const absoluteScreenshotPath = path.join(screenshotDir, `${scenario.name}.png`);
      await page.screenshot({
        path: absoluteScreenshotPath,
        fullPage: false,
      });
      const screenshotPath = path.relative(process.cwd(), absoluteScreenshotPath);
      const screenshotExists = await fileExists(absoluteScreenshotPath);
      checks.push(screenshotEmittedCheck(screenshotExists, screenshotPath, scenario.severity));

      results.push({
        scenario,
        status: scenarioStatus(scenario, checks),
        checks,
        metrics,
        screenshotPath,
      });
    } catch (error) {
      const checks: CheckResult[] = [
        {
          name: "scenario completed",
          status: "fail",
          severity: scenario.severity,
          message: error instanceof Error ? error.message : String(error),
        },
      ];
      results.push({
        scenario,
        status: scenarioStatus(scenario, checks),
        checks,
        metrics: {},
        screenshotPath: null,
      });
    } finally {
      await context.close();
    }
  }

  await writeScreenshotGrid(
    browser,
    results,
    path.join(UI_PROOF_OUTPUT_DIR, "grid.png"),
  );
  await writeHomepageHeroReport(results);
  const reportPath = path.join(UI_PROOF_OUTPUT_DIR, "latest.json");
  await expect(fileExists(reportPath)).resolves.toBe(true);

  const criticalFailures = results.flatMap((result) =>
    result.checks
      .filter((check) => check.severity === "critical" && check.status === "fail")
      .map((check) => ({
        scenario: result.scenario.name,
        check: check.name,
        expected: check.expected,
        actual: check.actual,
        message: check.message,
      })),
  );

  expect(
    criticalFailures,
    JSON.stringify(criticalFailures, null, 2),
  ).toEqual([]);
});

test("English and Polish homepages preserve bounded entry points and evidence limits", async ({ browser }) => {
  for (const path of ["/", "/pl"]) {
    for (const width of [1440, 390, 320]) {
      const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
      const page = await context.newPage();
      const response = await page.goto(path, { waitUntil: "networkidle" });
      expect(response?.status()).toBe(200);
      await expect(page.locator('[data-ui-proof-id="homepage-hero-primary-cta"]')).toHaveAttribute(
        "href",
        buyerServiceRequestHref(
          path === "/" ? "en" : "pl",
          buyerServiceById(PUBLIC_AGENT_ACTION_REVIEW_ID),
        ),
      );
      // Both locales retain the assessment example alongside the Playbook journey.
      await expect(page.locator('[data-ui-proof-id="homepage-sample-review-cta"]')).toHaveAttribute("href", `${path === "/pl" ? "/pl" : ""}/reviews/agent-action-security-review#example-record`);
      await expect(page.locator('main[data-home-direction="agents-act"]')).toHaveCount(1);
      const primary = page.locator('[data-ui-proof-id="homepage-hero-primary-cta"]');
      const box = await primary.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.y + box!.height).toBeLessThanOrEqual(900);
      await expect(page.locator("#enquiry form").getByRole("button", { name: path === "/pl" ? "Zapytaj o ocenę bezpieczeństwa" : "Request a security assessment", exact: true })).toBeVisible();
      await expect(page.locator("[data-review-finding]")).toHaveCount(0);
      await expect(page.locator("[data-agent-action-specimen]")).toHaveCount(0);
      await expect(page.locator('[data-ui-proof-id="homepage-hero"] img, [data-hero-gap]')).toHaveCount(0);
      await expect(page.getByRole("complementary", { name: "Free check — not a review" })).toHaveCount(0);
      await expectMenusOmitRetiredEntries(page);
      await expect(page.locator('[data-ui-proof-id="homepage-hero"]')).not.toContainText("Workspace access requires an invitation.");
      await expect(page.locator("main")).not.toContainText(/€250|€750|Meet Karol|Work directly with/);
      await expect(page.locator('main a[href="/check"], main a[href="/pl/check"]')).toHaveCount(0);
      await expect(page.locator('main a[href="/pl/catalog/automation-repair"]')).toHaveCount(0);
      await expect(page.locator("main").getByRole("link", { name: "Zgłoś przegląd ekspozycji", exact: true })).toHaveCount(0);
      await expect(page.locator("#home-process-heading")).toBeVisible();
      await expect(page.locator('main input[name="code"], main form[aria-label*="Playbook"]')).toHaveCount(0);
      if (path === "/pl") {
        await expect(page.locator("main").getByRole("link", { name: "Zapytaj o ocenę bezpieczeństwa", exact: true }).first()).toHaveAttribute(
          "href",
          buyerServiceRequestHref("pl", buyerServiceById(PUBLIC_AGENT_ACTION_REVIEW_ID)),
        );
        await expect(page.locator("main")).toContainText("Nie testujemy bez Twojej pisemnej zgody.");
      } else {
        await expect(page.locator("main")).toContainText("We don't test until you give written authority.");
      }
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(1);
      await context.close();
    }
  }
});

const askPreviewServer = process.env.UI_PROOF_ASK_PREVIEW === "1";

// Desktop retains a non-modal widget. Mobile uses the dedicated page.
async function openAskSurface(page: Page, width: number) {
  await page.goto(width >= 1024 ? "/docs" : "/docs/assistant", { waitUntil: "networkidle" });
  if (width >= 1024) {
    await page.getByRole("button", { name: "Ask WitnessOps" }).click();
    return page.getByRole("dialog", { name: "ASK WITNESSOPS" });
  }
  await expect(page.getByRole("button", { name: "Ask WitnessOps" })).toHaveCount(0);
  return page.locator("main");
}

test("production publishes the assistant page without the retired Ask WitnessOps launcher", async ({ browser }) => {
  test.skip(askPreviewServer, "Production publication proof does not apply to a preview server.");
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 936 }, reducedMotion: "reduce" });
    try {
      const page = await context.newPage();
      await page.goto("/docs", { waitUntil: "networkidle" });
      await expect(page.getByRole("button", { name: "Ask WitnessOps" })).toHaveCount(0);
      await expect(page.getByRole("dialog", { name: "ASK WITNESSOPS" })).toHaveCount(0);
      const assistant = await page.goto("/docs/assistant", { waitUntil: "networkidle" });
      expect(assistant?.status()).toBe(200);
      await expect(page.getByRole("textbox")).toBeVisible();
      await expect(page.getByLabel("Ask WitnessOps question")).toHaveCount(0);
    } finally { await context.close(); }
  }
  const context = await browser.newContext();
  try {
    const response = await context.request.post("/api/ask-witnessops", { data: "{", headers: { "content-type": "application/json" } });
    expect(response.status()).toBe(400);
  } finally { await context.close(); }
});

test("Ask WitnessOps keeps the fallback paid-review path visible and controlled", async ({ browser }) => {
  test.skip(!askPreviewServer, "Legacy Ask WitnessOps component fixture; current production chat is covered in production-chat.spec.ts.");
  for (const width of [1440, 640, 639, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 936 }, reducedMotion: "reduce" });
    try {
      const page = await context.newPage();
      const submitted: unknown[] = [];
      await page.route("**/api/ask-witnessops", async route => {
        if (await fulfillAskTelemetry(route)) return;
        submitted.push(route.request().postDataJSON());
        await route.fulfill({ status: submitted.length === 1 ? 503 : 200,
          contentType: "application/json", body: JSON.stringify(submitted.length === 1 ? { error: "Unavailable" } : { ...askWorkflowFallback, fallback_reason: "ai_unavailable" }) });
      });
      const surface = await openAskSurface(page, width);
      const question = "We're launching an AI agent.";
      const prompt = surface.getByLabel("Ask WitnessOps question");
      await expect(surface.locator("[data-ask-composer] button[type=submit]")).toBeDisabled();
      await expect(surface.getByRole("button", { name: "Find expert help", exact: true })).toBeVisible();
      await prompt.fill(question);
      await surface.locator("[data-ask-composer] button[type=submit]").click();
      await expect(surface.getByRole("alert")).toContainText("Your question is still here");
      await expect(prompt).toHaveValue(question);
      await expect(surface.getByRole("button", { name: "Prepare my request", exact: true })).toHaveCount(0);
      await surface.getByRole("button", { name: "Retry question", exact: true }).click();
      await expect(surface).toContainText("I couldn't generate an answer just now. Try again, or request a follow-up about your question.");
      await expect(surface).not.toContainText(askWorkflowFallback.template.body);
      await expect(surface).toContainText("The AI is temporarily unavailable. This is public guide information.");
      const fit = surface.getByRole("region", { name: "Commercial fit", exact: true });
      await expect(fit).toContainText(PUBLIC_AGENT_ACTION_OFFER.price.en);
      await expect(fit).toContainText(PUBLIC_AGENT_ACTION_OFFER.timing.en);
      await expect(surface).toContainText("No evidence was reviewed");
      await expect(fit).toContainText("Fit signal only.");
      expect(submitted).toEqual([{ question, history: [] }, { question, history: [] }]);
      await expect(prompt).toHaveValue(question);
      await expect(prompt).toHaveAttribute("placeholder", "Ask a follow-up…");
      const cta = fit.getByRole("button", { name: "Request scope for this action", exact: true });
      await cta.scrollIntoViewIfNeeded();
      expect((await cta.boundingBox())?.height).toBeGreaterThanOrEqual(44);
      await cta.click();
      await expect(surface.getByLabel("Work email")).toBeFocused();
      await expect(surface.locator("[data-ask-contact-region]")).toBeVisible();
      await expect(surface.getByLabel(/^Request summary/)).toHaveValue("");
      await expect(surface.getByRole("checkbox", { name: "Use this editable draft as my request summary." })).toHaveCount(0);
      await expect(surface.getByRole("button", { name: "Send confirmation code" })).toBeDisabled();
      expect(await surface.getByLabel("Work email").evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
      await surface.getByRole("button", { name: "Back", exact: true }).click();
      await expect(fit).toBeVisible();
      await expect(cta).toBeFocused();
      await surface.locator("[data-ask-composer] button[type=submit]").click();
      await expect.poll(() => submitted.length).toBe(3);
      expect(submitted[2]).toEqual({ question, history: [] });
      await expect(fit).toHaveCount(1);
      await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
      if (width >= 1024) {
        await page.keyboard.press("Escape");
        await expect(surface).toHaveCount(0);
        await expect(page.getByRole("button", { name: "Ask WitnessOps" })).toBeFocused();
      }
    } finally { await context.close(); }
  }
});

test("Ask generated follow-ups retain bounded context and share only an approved summary", async ({ browser }) => {
  test.skip(!askPreviewServer, "Legacy Ask WitnessOps component fixture; current production chat is covered in production-chat.spec.ts.");
  expect(generatedAssessmentAnswer.route.href).toBe(generatedAssessmentAnswer.recommendation.request_href);
  expect(new URL(generatedAssessmentAnswer.route.href, "https://witnessops.com").searchParams.get("source")).toBe("ask");
  const firstQuestion = "Our agent can issue a refund after approval. What would you deliver?";
  const followUpQuestion = "What should we prepare for a refund approval assessment, without sharing secrets here?";
  const visitorFact = "Our agent can issue a refund after approval.";
  const followUpAnswer = { ...generatedAssessmentAnswer, template: { ...generatedAssessmentAnswer.template,
    body: "Describe the refund action, the approval boundary and the decision deadline. Agree a safe way to share evidence before the review starts." } };
  for (const width of [390, 1440]) {
    const context = await browser.newContext({ viewport: { width, height: 936 }, reducedMotion: "reduce" });
    try {
      const page = await context.newPage();
      const submitted: unknown[] = [];
      let contact: { email: string; intent: string; scope: string } | undefined;
      await page.route("**/api/ask-witnessops", async route => {
        if (await fulfillAskTelemetry(route)) return;
        submitted.push(route.request().postDataJSON());
        await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(submitted.length === 2 ? followUpAnswer : generatedAssessmentAnswer) });
      });
      await page.route("**/api/contact", async route => {
        contact = route.request().postDataJSON();
        await route.fulfill({ status: 201, contentType: "application/json", body: JSON.stringify({ issuanceId: "ui_proof_no_email_sent", email: "buyer@company.example", expiresAt: "2099-01-01T00:00:00Z" }) });
      });
      const surface = await openAskSurface(page, width);
      const composer = surface.getByLabel("Ask WitnessOps question");
      await composer.fill(firstQuestion);
      await surface.locator("[data-ask-composer] button[type=submit]").click();
      await expect(surface).toContainText(generatedAssessmentAnswer.template.body);
      await expect(surface.locator("summary").filter({ hasText: "About this AI" })).toBeVisible();
      const recommendation = surface.getByRole("region", { name: "Suggested service" });
      await expect(recommendation).toContainText(assessmentService.name.en);
      await expect(recommendation).toContainText(assessmentService.price.en);
      await expect(recommendation).toContainText(generatedAssessmentAnswer.recommendation.delivery_label);
      await expect(recommendation.getByRole("link", { name: "See scope" })).toHaveCount(0);
      await expect(surface.getByRole("region", { name: "Commercial fit", exact: true })).toHaveCount(0);
      await expect(surface.getByRole("button", { name: "What should we prepare?", exact: true })).toHaveCount(0);
      await composer.fill(followUpQuestion);
      await surface.locator("[data-ask-composer] button[type=submit]").click();
      await expect(surface).toContainText(followUpAnswer.template.body);
      expect(submitted).toEqual([{ question: firstQuestion, history: [] }, {
        question: followUpQuestion, history: [{ role: "user", content: firstQuestion },
          { role: "assistant", content: generatedAssessmentAnswer.template.body }] }]);
      const disclosure = surface.locator("summary").filter({ hasText: "About this AI" });
      await disclosure.click();
      await expect(surface).toContainText("AI can make mistakes; a person confirms fit and scope.");
      await expect(surface).toContainText("Model: gpt-5.4-mini");
      await expect(surface).toContainText("provider retention may still apply");
      await expect(surface.getByRole("link", { name: "Privacy", exact: true })).toBeVisible();
      await disclosure.click();
      expect(contact).toBeUndefined();
      await surface.getByRole("button", { name: "Prepare my request", exact: true }).click();
      await expect(surface.getByLabel("Work email")).toBeFocused();
      const share = surface.getByRole("checkbox", { name: "Use this editable draft as my request summary." });
      const summary = surface.getByLabel(/^Draft request/);
      await expect(share).toBeChecked();
      await expect(summary).toHaveValue(visitorFact);
      await expect(summary).not.toHaveValue(/What would you deliver|What should we prepare/);
      await share.uncheck();
      await expect(summary).toHaveValue("");
      await summary.fill("One refund action in one payments workflow.");
      await share.check();
      await expect(summary).toHaveValue(visitorFact);
      await summary.fill("Help us scope one refund approval assessment.");
      await share.uncheck();
      await expect(summary).toHaveValue("One refund action in one payments workflow.");
      if (width < 1024) await share.check();
      await expect(surface).toContainText("AI answers are not shared");
      await expect(surface).toContainText("No mailing list or review booking");
      await surface.getByLabel("Work email").fill("buyer@company.example");
      await surface.getByRole("button", { name: "Send confirmation code" }).click();
      await expect(surface.getByLabel("Email code", { exact: true })).toBeFocused();
      expect(contact?.intent).toBe("ask-ai-contact");
      expect(contact?.scope).toContain(`Offer: ${assessmentService.id}`);
      expect(contact?.scope).toContain(width < 1024 ? "Visitor-approved question: Help us scope one refund approval assessment." : "Visitor note: One refund action in one payments workflow.");
      expect(contact?.scope).toContain(width < 1024 ? "Question sharing: visitor opted in" : "Question sharing: not requested");
      for (const excluded of [firstQuestion, followUpQuestion, generatedAssessmentAnswer.template.body, followUpAnswer.template.body]) expect(contact?.scope).not.toContain(excluded);
      await surface.getByRole("button", { name: "Back", exact: true }).click();
      await surface.getByRole("button", { name: "Start over", exact: true }).click();
      await expect(surface).not.toContainText(followUpAnswer.template.body);
      await composer.fill(firstQuestion);
      await surface.locator("[data-ask-composer] button[type=submit]").click();
      await expect(surface).toContainText(generatedAssessmentAnswer.template.body);
      expect(submitted[2]).toEqual({ question: firstQuestion, history: [] });
      expect(submitted).toHaveLength(3);
    } finally { await context.close(); }
  }
});

test("public visual review gallery is emitted for mobile and desktop judgment", async ({ browser }) => {
  const screenshotDir = path.join(UI_PROOF_OUTPUT_DIR, "screenshots");
  await mkdir(screenshotDir, { recursive: true });

  const pageCaptures = [
    { name: "homepage-desktop-1440", path: "/", width: 1440, height: 1100 },
    { name: "homepage-mobile-390", path: "/", width: 390, height: 844 },
    { name: "request-en-mobile-390", path: "/review/request?offerId=agent-tools-access-review", width: 390, height: 844 },
    { name: "request-pl-mobile-390", path: "/pl/review/request?offerId=agent-tools-access-review", width: 390, height: 844 },
    { name: "request-desktop-1440", path: "/review/request?offerId=agent-tools-access-review", width: 1440, height: 1100 },
    { name: "catalog-mobile-390", path: "/catalog", width: 390, height: 844, status: 200, finalPath: "/catalog" },
    { name: "catalog-desktop-1440", path: "/catalog", width: 1440, height: 1100, status: 200, finalPath: "/catalog" },
    { name: "workflow-offer-mobile-390", path: "/catalog/workflows", width: 390, height: 844, status: 410 },
    { name: "workflow-offer-desktop-1440", path: "/catalog/workflows", width: 1440, height: 1100, status: 410 },
    { name: "legacy-workflow-s-mobile-390", path: "/catalog/workflow-s", width: 390, height: 844, status: 200, finalPath: "/reviews/agent-action-security-review" },
    { name: "legacy-workflow-s-desktop-1440", path: "/catalog/workflow-s", width: 1440, height: 1100, status: 200, finalPath: "/reviews/agent-action-security-review" },
  ] as const;

  for (const capture of pageCaptures) {
    const context = await browser.newContext({
      viewport: { width: capture.width, height: capture.height },
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      const response = await page.goto(capture.path, { waitUntil: "networkidle" });
      expect(response?.status(), capture.path).toBe("status" in capture ? capture.status : 200);
      if ("finalPath" in capture) {
        expect(new URL(page.url()).pathname).toBe(capture.finalPath);
      }
      if ("status" in capture && capture.status === 410) {
        await expect(page.locator("main")).toContainText("This offer has been withdrawn");
      }
      await page.evaluate(() => document.fonts?.ready).catch(() => undefined);
      const screenshotPath = path.join(screenshotDir, `${capture.name}.png`);
      await page.screenshot({ path: screenshotPath, fullPage: false });
      await expect(fileExists(screenshotPath)).resolves.toBe(true);
      await expect(page.getByRole("button", { name: "Ask WitnessOps" })).toHaveCount(0);
    } finally {
      await context.close();
    }
  }

  for (const capture of [
    { name: "footer-mobile-390", width: 390, height: 844 },
    { name: "footer-desktop-1440", width: 1440, height: 1100 },
  ] as const) {
    const context = await browser.newContext({
      viewport: { width: capture.width, height: capture.height },
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      await page.goto("/", { waitUntil: "networkidle" });
      await page.evaluate(() => document.fonts?.ready).catch(() => undefined);
      const footer = page.locator("footer");
      await footer.scrollIntoViewIfNeeded();
      await expect(page.getByRole("button", { name: "Ask WitnessOps" })).toHaveCount(0);
      const screenshotPath = path.join(screenshotDir, `${capture.name}.png`);
      await footer.screenshot({ path: screenshotPath });
      await expect(fileExists(screenshotPath)).resolves.toBe(true);
    } finally {
      await context.close();
    }
  }

  const menuContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  try {
    const page = await menuContext.newPage();
    await page.goto("/", { waitUntil: "networkidle" });
    const menuToggle = page.locator(
      'button[aria-controls="witnessops-mobile-menu"]',
    );
    await menuToggle.click();
    await expect(menuToggle).toHaveAttribute("aria-expanded", "true");
    const mobileMenu = page.locator("#witnessops-mobile-menu");
    await expect(mobileMenu.getByRole("link", { name: "Ask WitnessOps" })).toHaveCount(0);
    await mobileMenu.evaluate(async (menu) => {
      await Promise.all(menu.getAnimations().map((animation) => animation.finished));
    });
    const screenshotPath = path.join(screenshotDir, "mobile-menu-open-390.png");
    await page.screenshot({ path: screenshotPath, fullPage: false });
    await expect(fileExists(screenshotPath)).resolves.toBe(true);
  } finally {
    await menuContext.close();
  }
});

async function installClsObserver(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const target = window as unknown as {
      __uiProofCls?: number;
      __uiProofClsUnsupported?: boolean;
    };
    target.__uiProofCls = 0;
    try {
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const layoutShift = entry as PerformanceEntry & {
            value?: number;
            hadRecentInput?: boolean;
          };
          if (!layoutShift.hadRecentInput) {
            target.__uiProofCls =
              (target.__uiProofCls ?? 0) + (layoutShift.value ?? 0);
          }
        }
      });
      observer.observe({ type: "layout-shift", buffered: true });
    } catch {
      target.__uiProofClsUnsupported = true;
    }
  });
}

async function applyContentVariant(
  page: Page,
  scenario: HomepageHeroScenario,
): Promise<void> {
  if (scenario.contentVariant !== "long") {
    return;
  }
  await page
    .locator('[data-ui-proof-id="homepage-hero-headline"]')
    .first()
    .evaluate((element) => {
      element.textContent =
        "Review one consequential agent action before it receives production authority";
      element.setAttribute("data-copy-length", "long");
    });
  await activeHeroSupport(page)
    .evaluate((element) => {
      element.textContent =
        "Stress-copy variant: identify who can authorize the action, which identity executes it, what systems and tools it can reach, what constrains its blast radius, and what can be demonstrated afterward.";
    });
}

async function fileExists(filePath: string): Promise<boolean> {
  return access(filePath)
    .then(() => true)
    .catch(() => false);
}

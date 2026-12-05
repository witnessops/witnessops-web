import { buyerPublicOfferRequestHref } from "../../apps/witnessops-web/src/lib/buyer-services";
import { expect, test } from "@playwright/test";
import { createHash, randomUUID } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";

const root = "/books/sovereign-human-playbook";
const inbox = process.env.PLAYBOOK_TEST_INBOX;
const evidence = process.env.PLAYBOOK_TEST_SCREENSHOTS;
const fixture = !!inbox && process.env.WITNESSOPS_MAIL_PROVIDER === "file" && inbox === process.env.WITNESSOPS_MAIL_OUTPUT_DIR;

async function readCode(email: string, previous: string[] = []) {
  for (const file of await readdir(inbox!)) {
    if (previous.includes(file)) continue;
    const message = await readFile(join(inbox!, file), "utf8");
    if (message.includes("To: " + email + "\n")) return message.match(/Playbook: (\d{8})/)?.[1];
  }
}

for (const locale of ["en", "pl"]) {
  for (const width of [1440, 390]) {
    test(`playbook homepage ${locale} at ${width}px`, async ({ page, request }) => {
      test.skip(!fixture, "Uses a dedicated local file mailbox.");
      const pl = locale === "pl";
      await page.setViewportSize({ width, height: width === 390 ? 844 : 960 });
      await page.goto(pl ? "/pl" : "/");
      const feature = page.getByRole("region", { name: "Sovereign Human Playbook" });
      await expect(page.locator("main > :first-child")).toHaveAttribute("aria-labelledby", "book-heading");
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (evidence) await page.screenshot({ path: join(evidence, locale + "-" + width + ".png") });
      const email = "reader-" + randomUUID() + "@example.test";
      const field = feature.getByRole("textbox");
      await field.focus();
      await field.fill("invalid");
      await page.keyboard.press("Enter");
      expect(await field.evaluate(e => (e as HTMLInputElement).validity.typeMismatch)).toBe(true);
      await field.fill(email);
      await page.keyboard.press("Tab");
      await expect(feature.getByRole("button").first()).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(feature.getByRole("status")).toContainText(pl ? "lokalnej" : "local development mailbox");
      const code = await readCode(email);
      if (!code) throw new Error("Missing file-mailbox message");
      const codeField = feature.getByLabel(pl ? "Kod z wiadomości" : "Email code");
      if (width === 1440) {
        await codeField.fill(code === "00000000" ? "00000001" : "00000000");
        await codeField.press("Enter");
        await expect(feature.getByRole("alert")).toBeVisible();
        expect((await page.request.get(root + "/download")).status()).toBe(403);
      }
      await codeField.fill(code);
      await codeField.press("Enter");
      const link = feature.getByRole("link", { name: pl ? "Pobierz roboczy PDF" : "Download draft PDF" });
      await expect(link).toBeVisible();
      const downloaded = page.waitForEvent("download");
      await link.click();
      const file = await (await downloaded).path();
      expect(createHash("sha256").update(await readFile(file!)).digest("hex")).toBe("a4d0fc0ae48d9721dce1608e07c3e84afb5d1af1e67b63a0ff49cc8cfab5f4a9");
      expect((await request.get(root + "/download")).status()).toBe(403);
      await page.reload();
      await expect(link).toBeVisible();
    });
  }
}

test("expired code and resend recover in the requesting browser", async ({ page, request }) => {
  test.setTimeout(100_000);
  const state = process.env.PLAYBOOK_TEST_STATE;
  test.skip(!fixture || !state || state !== process.env.PLAYBOOK_STATE_DIR, "Requires a dedicated test database.");
  const { DatabaseSync } = await import("node:sqlite");
  await page.goto("/");
  const form = page.getByRole("region", { name: "Sovereign Human Playbook" });
  const email = "recovery-" + randomUUID() + "@example.test";
  await form.getByLabel("Email address").fill(email);
  const send = form.getByRole("button", { name: "Email me a code" });
  const result = page.waitForResponse(response => response.url().endsWith(root + "/access") && response.request().method() === "POST");
  await send.click();
  const issued = await result;
  if (issued.status() === 429) {
    await expect(form.getByRole("alert")).toBeVisible();
    await new Promise(resolve => setTimeout(resolve, (Number(issued.headers()["retry-after"]) + 1) * 1000));
    await send.click();
  }
  await expect(form.getByLabel("Email code")).toBeVisible();
  const first = await readCode(email);
  const challenge = (await page.context().cookies()).find(cookie => cookie.name === "wops_playbook_challenge");
  if (!first || !challenge) throw new Error("Missing local fixture challenge");
  const db = new DatabaseSync(join(state!, "access.sqlite"));
  try {
    db.prepare("UPDATE challenges SET expires=0 WHERE id=?").run(createHash("sha256").update(challenge.value).digest("hex"));
  } finally { db.close(); }
  await form.getByLabel("Email code").fill(first);
  await form.getByRole("button", { name: "Verify and get the book" }).click();
  await expect(form.getByRole("alert")).toContainText("expired");
  await form.getByRole("button", { name: "Request another code" }).click();
  const previous = await readdir(inbox!);
  await expect(form.getByLabel("Email address")).toHaveValue(email);
  await form.getByRole("button", { name: "Email me a code" }).click();
  await expect(form.getByLabel("Email code")).toBeVisible();
  const next = await readCode(email, previous);
  if (!next) throw new Error("Missing replacement code");
  const issuedCookie = (await page.context().cookies()).find(cookie => cookie.name === "wops_playbook_challenge");
  if (!issuedCookie) throw new Error("Missing replacement challenge");
  await form.getByLabel("Email code").fill(next);
  await form.getByRole("button", { name: "Verify and get the book" }).click();
  await expect(form.getByRole("link", { name: "Download draft PDF" })).toBeVisible();
  const replay = await request.post(root + "/access", {
    headers: { "X-Playbook-Request": "1", Cookie: issuedCookie.name + "=" + issuedCookie.value },
    form: { code: next },
  });
  expect(replay.status()).toBe(400);
  expect((await request.get(root + "/download")).status()).toBe(403);
});

for (const locale of ["en", "pl"]) {
  for (const viewport of [{ width: 320, height: 568 }, { width: 390, height: 844 }]) {
    test(`playbook email form fits the first viewport on ${locale} at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(locale === "pl" ? "/pl" : "/");
      const book = page.getByRole("region", { name: "Sovereign Human Playbook" });
      const cover = book.locator("img");
      await cover.evaluate(async (element) => {
        await Promise.all([document.fonts.ready, (element as HTMLImageElement).decode()]);
        await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      });
      const email = book.getByLabel(locale === "pl" ? "Adres e-mail" : "Email address");
      for (const item of [cover, book.getByRole("heading"), book.locator("label"), email, book.getByRole("button")]) {
        await expect(item).toBeInViewport({ ratio: 1 });
      }
      const assessment = book.getByRole("link", { name: locale === "pl" ? "Zapytaj o ocenę bezpieczeństwa" : "Request a security assessment", exact: true });
      await expect(assessment).toHaveAttribute("href", buyerPublicOfferRequestHref(locale === "pl" ? "pl" : "en", "agent-action-security-review"));
      await expect(assessment).toBeInViewport({ ratio: 1 });
      expect(await page.evaluate(() => window.scrollY)).toBe(0);
    });
  }
}

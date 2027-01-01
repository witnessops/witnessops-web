import { expect, test } from "@playwright/test";
import {
  MOBILE_EDUCATION_LINKS,
  POLISH_NAV_GROUPS,
  POLISH_NAV_LINKS,
  PUBLIC_NAV_GROUPS,
  PUBLIC_NAV_LINKS,
} from "../../apps/witnessops-web/src/components/shared/public-nav-groups";

// Every internal public navigation link (desktop groups, top links and the mobile education rows,
// EN and PL) must resolve; a link that 404s must fail here, not just have the right text.
const hrefs = new Set<string>();
for (const group of [...PUBLIC_NAV_GROUPS, ...POLISH_NAV_GROUPS]) for (const link of group.links) hrefs.add(link.href);
for (const link of [...PUBLIC_NAV_LINKS, ...POLISH_NAV_LINKS]) hrefs.add(link.href);
for (const rows of Object.values(MOBILE_EDUCATION_LINKS)) for (const link of rows) hrefs.add(link.href);

for (const href of [...hrefs].filter((value) => /^\/(?!\/)/.test(value)).sort()) {
  test(`public navigation link ${href} resolves`, async ({ request }) => {
    const response = await request.get(href.split("#")[0] || "/", { maxRedirects: 5 });
    expect(response.status(), href).toBeLessThan(400);
  });
}

for (const [locale, button] of [["en", "Email me a code"], ["pl", "Wyślij mi kod"]] as const) {
  test("Playbook menu opens the localized gate in " + locale, async ({ page }) => {
    await page.goto(MOBILE_EDUCATION_LINKS[locale][1].href);
    await expect(page.getByRole("heading", { level: 1, name: "Sovereign Human Playbook" })).toBeVisible();
    await expect(page.getByRole("button", { name: button, exact: true })).toBeVisible();
  });
}

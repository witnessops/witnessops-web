import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
export const WIDTHS = Object.freeze([['desktop', 1280], ['mobile', 390]]);
// Synthetic disposable e2e only. Element crop when a locator is given, otherwise a full-page capture.
export async function uiShots(page, dir, name, { locator = null, check = null } = {}) {
  mkdirSync(dir, { recursive: true });
  for (const [label, width] of WIDTHS) {
    await page.setViewportSize({ width, height: 900 });
    await page.waitForTimeout(150);
    if (locator) await locator.scrollIntoViewIfNeeded();
    if (check) await check(locator ?? page.locator('body'));
    const path = join(dir, `${name}-${label}-${width}.png`);
    if (locator) await locator.screenshot({ path }); else await page.screenshot({ path, fullPage: true });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
}

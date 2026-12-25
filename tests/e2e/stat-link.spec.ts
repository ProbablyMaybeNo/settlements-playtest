import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { screens } from "./tui";

async function inspectStat(page: Page) {
  const chip = page.locator('article strong button[data-inspect-term="Stat"]').first();
  await expect(chip).toHaveText("Stat");
  await chip.click();
  const panel = page.getByRole("complementary", { name: "Keyword inspector" });
  await expect(panel).toContainText("▸ Stat (V2-015)");
  for (const text of ["0 to +6", "STR", "DEX", "AGI", "INT", "NRV"]) {
    await expect(panel).toContainText(text);
  }
  await expect(panel.locator("p button")).toHaveCount(0);
  const link = panel.getByRole("link", { name: "[↵ open V2-015] Reading a fighter profile" });
  await expect(link).toHaveAttribute("href", "/rules/V2-015");
  await page.evaluate(() => document.fonts.ready);
  await expect(panel).toHaveJSProperty("scrollTop", 0);
  const bounds = await panel.boundingBox();
  const profile = await link.boundingBox();
  if (!bounds || !profile) throw new Error("Missing inspector or profile link");
  expect(profile.x).toBeGreaterThanOrEqual(bounds.x);
  expect(profile.y).toBeGreaterThanOrEqual(bounds.y);
  expect(profile.x + profile.width).toBeLessThanOrEqual(bounds.x + bounds.width);
  expect(profile.y + profile.height).toBeLessThanOrEqual(bounds.y + bounds.height);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  return { chip, panel };
}

for (const viewport of screens.slice(0, 2)) {
  test.describe(`Stat links at ${viewport.width}px`, () => {
    test.use({ viewport });

    test("opens the fighter profile definition in learn mode and on the test card", async ({ page }) => {
      await page.goto("/rules?mode=learn");
      await page.getByRole("link", { name: "[3 Crews]" }).click();
      await page.getByRole("link", { name: /V2-023 Opposed/ }).click();
      await expect(page.getByRole("heading", { name: "V2-023 Single opposed tests" })).toBeVisible();
      const { chip, panel } = await inspectStat(page);
      if (process.env.STAT_SCREENSHOTS) {
        const device = viewport.width === 390 ? "mobile" : "desktop";
        await expect(chip).toBeInViewport({ ratio: 1 });
        await expect(panel).toBeInViewport({ ratio: 1 });
        await page.screenshot({
          path: `${process.env.STAT_SCREENSHOTS}/rules-v2-023-stat-${device}.png`,
        });
      }
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
      await page.goto("/rules/V2-017");
      await inspectStat(page);
    });

    test("keeps the Stationary keyword intact", async ({ page }) => {
      await page.goto("/rules/V2-486");
      const cell = page.getByRole("cell").filter({ hasText: "Stationary" });
      await expect(cell.locator('[data-inspect-term="Stationary"]')).toHaveText("Stationary");
      await expect(cell.locator('[data-inspect-term="Stat"]')).toHaveCount(0);
    });
  });
}

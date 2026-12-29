import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("UX 5/5 Batch C — Roster, pickers, Red/Blue names & a11y target sizes", () => {
  test("F-05 & I-03: crew pickers show full selected label without truncation and use Red/Blue names", async ({ page }) => {
    for (const [width, height] of [[1280, 800], [390, 844], [320, 700]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/battle/setup");
      await page.evaluate(() => document.fonts.ready);

      const redSelect = page.getByLabel("Red crew", { exact: true });
      const blueSelect = page.getByLabel("Blue crew", { exact: true });
      await expect(redSelect).toBeVisible();
      await expect(blueSelect).toBeVisible();
      await expect(page.locator("main")).not.toContainText(/Crew A|Crew B|Side A|Side B/);

      // Measure selected option text width vs select clientWidth (minus dropdown arrow ~24px)
      for (const sel of [redSelect, blueSelect]) {
        const fit = await sel.evaluate((el: HTMLSelectElement) => {
          const text = el.selectedOptions[0]?.textContent?.trim() ?? "";
          const cs = getComputedStyle(el);
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d")!;
          ctx.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
          const textWidth = ctx.measureText(text).width;
          return { text, textWidth, boxWidth: el.getBoundingClientRect().width };
        });
        expect(fit.text, `label at ${width}px`).toContain("750cr");
        expect(fit.textWidth + 24, `"${fit.text}" fits in ${fit.boxWidth}px at ${width}px`).toBeLessThanOrEqual(
          fit.boxWidth + 2,
        );
      }
    }
  });

  test("F-06: mobile roster labels wnd/arm, uses plain role names, and shows tap hint", async ({ page }) => {
    for (const [width, height] of [[390, 844], [320, 700]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/roster");
      await page.evaluate(() => document.fonts.ready);

      const wndAfter = await page.locator("table thead th").filter({ hasText: /^wnd$/ }).evaluate((el) => getComputedStyle(el, "::after").content);
      expect(wndAfter).toBe('"/arm"');
      await expect(page.locator("table tbody tr").first()).toContainText("2/2");
      await expect(page.locator("table tbody tr").first()).not.toContainText("A2");
      await expect(page.locator("table tbody tr").first()).toContainText(/LEADER/i);
      await expect(page.locator("main")).toContainText("tap a fighter for full stats");

      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `overflow at ${width}px`).toBeLessThanOrEqual(0);
    }
  });

  test("F-09: zero axe target-size violations on stat inspector (1280) and rule card (768/1280)", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/roster");
    await page.getByRole("button", { name: "STR" }).first().click();
    await expect(page.locator("aside a[href='/rules/V2-457']")).toBeVisible();
    const rosterAxe = await new AxeBuilder({ page }).withRules(["target-size"]).analyze();
    expect(rosterAxe.violations, "roster stat inspector target-size at 1280").toEqual([]);

    for (const [width, height] of [[1280, 800], [768, 1024]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/rules/V2-017");
      const cardAxe = await new AxeBuilder({ page }).withRules(["target-size"]).analyze();
      expect(cardAxe.violations, `rule card target-size at ${width}px`).toEqual([]);
    }
  });
});

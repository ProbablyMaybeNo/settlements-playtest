import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.describe("UX 5/5 Batch A — Battle tracker & feedback", () => {
  test("F-01 & I-04: end-of-game line at rnd 06 END opens full report with prefilled result", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/battle/scratchpad");
    await expect(page.locator(".battle-over")).toHaveCount(0);

    for (let i = 0; i < 5; i++) {
      await page.getByRole("button", { name: "Increase round" }).click();
    }
    await page.getByRole("button", { name: "Increase red VP" }).click();
    await page.getByRole("button", { name: "Increase red VP" }).click();
    await page.getByRole("button", { name: "Increase red VP" }).click();
    await page.getByRole("button", { name: "Increase blue VP" }).click();
    await expect(page.locator(".battle-over")).toHaveCount(0);

    await page.getByRole("group", { name: "Phase" }).getByRole("button", { name: /END/ }).click();
    const banner = page.locator(".battle-over");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText(/OVER · RED 03–BLUE 01/);

    // Must fit on one line at 390px and 320px
    for (const width of [390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      const box = await banner.boundingBox();
      expect(box!.height, `banner height at ${width}px`).toBeLessThanOrEqual(56);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `overflow at ${width}px`).toBeLessThanOrEqual(0);
    }

    await banner.getByRole("button", { name: "[log result]" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Result and how it ended")).toHaveValue("RED");
    await expect(dialog.getByLabel("Rounds played")).toHaveValue("6");
  });

  test("I-04: quick note defaults to neutral General topic", async ({ page }) => {
    await page.goto("/testing");
    await page.getByRole("contentinfo").getByRole("button", { name: /feedback/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Topic")).toHaveValue("General");
  });

  test("F-03: guide starts collapsed on phones and first Red fighter is visible above the fold", async ({ page }) => {
    for (const [width, height] of [[390, 844], [320, 700]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/battle/scratchpad");
      await expect(page.getByRole("region", { name: "how this tracker works" })).toHaveCount(0);
      const firstFighter = page.locator(".crew[data-crew='red'] tbody tr[data-selected]").first();
      await expect(firstFighter).toBeVisible();
      const box = await firstFighter.boundingBox();
      expect(box!.y + 20, `first fighter above fold at ${width}x${height}`).toBeLessThan(height);
    }
  });

  test("F-07 & F-10: column headers expose help, mobile quick ref present, guide toggle retains focus", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/battle/scratchpad");
    const hide = page.getByRole("button", { name: "[hide guide]" });
    await hide.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "[show guide]" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "[hide guide]" })).toBeFocused();

    // Column header opens inspector popover
    await page.locator(".crew[data-crew='red'] thead").getByRole("button", { name: "wnd" }).click();
    await expect(page.locator(".crew[data-crew='red'] aside")).toBeVisible();

    // Mobile quick ref shortcut
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.locator(".tracker-quick-ref")).toBeVisible();
    await expect(page.locator(".tracker-quick-ref")).toHaveAttribute("href", "/battle/cheat-sheet");
  });

  test("F-09 & F-11: zero axe target-size violations at all widths and 44px play controls on phones", async ({ page }) => {
    for (const [width, height] of [[1280, 800], [768, 1024], [390, 844], [320, 700]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/battle/scratchpad");
      const { violations } = await new AxeBuilder({ page })
        .withRules(["target-size"])
        .analyze();
      expect(violations, `target-size violations at ${width}px`).toEqual([]);

      if (width < 768) {
        const selectors = [
          ".round .group button",
          ".scores button",
          ".crew[data-crew='red'] tbody tr[data-selected='true'] .tui-pip-btn",
          ".crew[data-crew='red'] tbody tr[data-selected='true'] td:nth-child(4) > button",
          ".crew[data-crew='red'] tbody tr[data-selected='true'] td:nth-child(5) > button",
        ];
        for (const sel of selectors) {
          const els = await page.locator(sel).all();
          for (const el of els) {
            const box = await el.boundingBox();
            if (!box) continue;
            expect(box.height, `${sel} height at ${width}px`).toBeGreaterThanOrEqual(44);
            expect(box.width, `${sel} width at ${width}px`).toBeGreaterThanOrEqual(44);
          }
        }
      }
    }
  });
});

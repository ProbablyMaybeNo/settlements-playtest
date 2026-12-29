import { expect, test } from "@playwright/test";

test.describe("UX 5/5 Batch B — Testing hub, navigation, orientation strips & modals", () => {
  test("F-02 & F-04: single primary CTA, renamed HOW A ROUND WORKS modal, step 2 routes to /battle/setup, no duplicate Playtest Path", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/testing");
    await expect(page.locator(".overview .primary")).toHaveCount(1);
    await expect(page.getByRole("region", { name: "Your Playtest Path" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: /START TEST BATTLE/i })).toHaveCount(0);

    const step2Link = page.locator(".overview a.outline-cta");
    await expect(step2Link).toHaveAttribute("href", "/battle/setup");
    await expect(step2Link).toHaveText("> PICK CREWS & PLAY >");
    await expect(page.locator(".overview .primary")).toHaveText("> SETUP TEST BATTLE >");

    await page.getByRole("button", { name: "[→ how a round works]" }).click();
    await expect(page.getByRole("dialog")).toHaveAccessibleName("HOW A ROUND WORKS");
    await page.keyboard.press("Escape");
  });

  test("F-02: testing hub CTAs do not share the word setup", async ({ page }) => {
    for (const [width, height] of [[1280, 800], [390, 844], [320, 700]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/testing");
      const overview = page.locator(".overview");
      await expect(overview.locator(".primary, .outline-cta")).toHaveText([
        "> SETUP TEST BATTLE >",
        "> PICK CREWS & PLAY >",
        "> LOG TEST FEEDBACK >",
      ]);
      const labels = await page.locator(".testing .primary:visible, .testing .outline-cta:visible, .testing .primary-cta:visible").allInnerTexts();
      expect(labels.filter((label) => /\bsetup\b/i.test(label))).toEqual(["> SETUP TEST BATTLE >"]);
      for (const cta of await overview.locator(".primary, .outline-cta").all()) {
        await expect(cta).toBeVisible();
        expect(await cta.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
      }
    }
    await page.getByRole("link", { name: "> PICK CREWS & PLAY >", exact: true }).click();
    await expect(page).toHaveURL(/\/battle\/setup$/);
  });

  test("F-08 & F-10: phone orientation strips visible by default, single line at 390 and 320, toggle keeps focus", async ({ page }) => {
    for (const [width, height] of [[390, 844], [320, 700]] as const) {
      await page.setViewportSize({ width, height });
      for (const route of ["/rules", "/roster", "/battle/setup", "/battle/cheat-sheet"]) {
        await page.goto(route);
        await page.evaluate(() => document.fonts.ready);
        const strip = page.locator(".orientation");
        await expect(strip, `strip visible on ${route} at ${width}px`).toBeVisible();
        const metrics = await strip.evaluate((el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return {
            height: r.height,
            scrollWidth: el.scrollWidth,
            clientWidth: el.clientWidth,
            lineHeight: parseFloat(cs.lineHeight) || 20,
          };
        });
        expect(metrics.height, `one line on ${route} at ${width}px`).toBeLessThanOrEqual(metrics.lineHeight + 12);
        expect(metrics.scrollWidth, `no truncation on ${route} at ${width}px`).toBeLessThanOrEqual(metrics.clientWidth + 1);
      }
    }

    // F-10: useGuide toggle keeps keyboard focus
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/rules");
    const toggle = page.locator(".guide-toggle");
    await toggle.focus();
    await page.keyboard.press("Enter");
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveText("[? guide]");
    await page.keyboard.press("Enter");
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveText("[hide guide]");
  });

  test("F-12: browser Back closes the setup modal and stays on /testing", async ({ page }) => {
    await page.goto("/");
    await page.goto("/testing");
    await page.getByRole("button", { name: "> SETUP TEST BATTLE >" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.goBack();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page).toHaveURL(/\/testing$/);
  });

  test("F-22-1: repeated Back stays on /testing while edited feedback remains open", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.goto("/testing");
    await page.getByRole("contentinfo").getByRole("button", { name: /feedback/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("tab", { name: "Full Battle Report" }).click();
    await dialog.getByLabel("Summary").fill("Keep this draft");

    for (let i = 0; i < 3; i++) {
      await page.goBack();
      await expect(dialog.getByText("DISCARD DRAFT?")).toBeVisible();
      await expect(page).toHaveURL(/\/testing$/);
      if (i === 1) {
        // A second Back also keeps editing and must preserve the guard.
        await page.goBack();
      } else {
        await dialog.getByRole("button", { name: "[ KEEP EDITING ]" }).click();
      }
      await expect(dialog.getByLabel("Summary")).toHaveValue("Keep this draft");
      await expect(page).toHaveURL(/\/testing$/);
    }

    await page.goBack();
    await dialog.getByRole("button", { name: "[ DISCARD ]", exact: true }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page).toHaveURL(/\/testing$/);
  });

  test("F-22-1: repeated Back keeps a busy feedback submission open", async ({ page }) => {
    let release!: () => void;
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route("**/api/feedback", async (route) => {
      await pending;
      await route.fulfill({ status: 201, json: { id: "receipt", status: "saved" } });
    });
    await page.goto("/");
    await page.goto("/testing");
    await page.getByRole("contentinfo").getByRole("button", { name: /feedback/ }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("tab", { name: "Full Battle Report" }).click();
    await dialog.getByLabel("Session code").fill("GATE-9");
    await dialog.getByLabel("Crew / scenario").fill("RED");
    await dialog.getByLabel("Summary").fill("Crate decided the last round");
    await dialog.getByLabel("Result and how it ended").selectOption("DRAW");
    try {
      await dialog.getByRole("button", { name: /submit/ }).click();
      await expect(dialog.getByRole("button", { name: /SENDING/ })).toBeDisabled();
      for (let i = 0; i < 3; i++) {
        await page.goBack();
        await expect(dialog).toBeVisible();
        await expect(dialog.getByRole("button", { name: /SENDING/ })).toBeDisabled();
        await expect(page).toHaveURL(/\/testing$/);
      }
    } finally {
      release();
    }
  });

  test("F-22-4: step 1 uses the neon accent token", async ({ page }) => {
    await page.goto("/testing");
    const primary = page.locator(".overview .primary-cta");
    await expect(primary).toHaveCSS("color", "rgb(90, 247, 142)");
    await expect(primary).toHaveCSS("border-top-color", "rgb(90, 247, 142)");
  });

  test("I-01, I-06 & I-07: Notice explains Settlements, mobile HOW A ROUND WORKS collapses items, Learn keeps steps 02-06 collapsed", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("region", { name: "Notice" })).toContainText(/two-player tabletop skirmish game/i);

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/testing");
    await page.getByRole("button", { name: "[→ how a round works]" }).click();
    const modal = page.getByRole("dialog");
    await expect(modal.locator("details.guide-item[open]")).toHaveCount(1);
    await page.keyboard.press("Escape");

    await page.goto("/rules?mode=learn");
    await expect(page.locator("main details[open]")).toHaveCount(1);
    await expect(page.getByRole("button", { name: /expand all/i })).toBeVisible();
  });
});

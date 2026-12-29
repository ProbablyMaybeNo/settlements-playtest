import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { checkTui } from "./tui";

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
    for (const width of [1280, 768]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(banner.locator(":scope > span > .battle-over-wide")).toBeVisible();
      await expect(banner.locator(":scope > span > .battle-over-narrow")).toBeHidden();
      expect((await banner.innerText()).replace(/\s+/g, " ").trim()).toBe(
        "BATTLE OVER · RED WINS 03–01 · [log result]",
      );
    }

    // Must fit on one line at 390px and 320px
    for (const width of [391, 390, 340, 336, 332, 331, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await page.evaluate(() => document.fonts.ready);
      await expect(banner.locator(":scope > span > .battle-over-wide")).toBeHidden();
      await expect(banner.locator(":scope > span > .battle-over-narrow")).toBeVisible();
      expect((await banner.innerText()).replace(/\s+/g, " ").trim()).toBe(
        "BATTLE OVER · RED WINS 03–01 · [log]",
      );
      const colors = await banner.evaluate((e) => {
        const crewColor = (crew: string) => {
          const score = e.querySelector('.battle-over-narrow [data-crew="' + crew + '"]')!;
          const fighter = document.querySelector('.crew[data-crew="' + crew + '"]')!;
          const probe = document.createElement("span");
          probe.style.color = getComputedStyle(fighter).getPropertyValue("--crew");
          e.append(probe);
          const expected = getComputedStyle(probe).color;
          probe.remove();
          return { actual: getComputedStyle(score).color, expected };
        };
        return { red: crewColor("red"), blue: crewColor("blue") };
      });
      expect(colors.red.actual).toBe(colors.red.expected);
      expect(colors.blue.actual).toBe(colors.blue.expected);
      expect(colors.red.actual).not.toBe(colors.blue.actual);

      const box = await banner.boundingBox();
      expect(box!.height, `banner height at ${width}px`).toBeLessThanOrEqual(56);
      const layout = await banner.evaluate((e) => {
        const pane = e.closest(".tui-pane-body")!;
        const bounds = pane.getBoundingClientRect();
        const rects: DOMRect[] = [];
        const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (!node.textContent?.trim() || !node.parentElement?.checkVisibility()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          rects.push(...Array.from(range.getClientRects()).filter((r) => r.width > 0));
        }
        const centers = rects.map((r) => (r.top + r.bottom) / 2);
        return {
          count: rects.length,
          centerSpread: Math.max(...centers) - Math.min(...centers),
          left: Math.min(...rects.map((r) => r.left)),
          right: Math.max(...rects.map((r) => r.right)),
          boundsLeft: bounds.left,
          boundsRight: bounds.right,
          paneOverflow: pane.scrollWidth - pane.clientWidth,
        };
      });
      expect(layout.count).toBeGreaterThan(0);
      expect(layout.centerSpread, `one line at ${width}px`).toBeLessThan(4);
      expect(layout.left, `left edge at ${width}px`).toBeGreaterThanOrEqual(layout.boundsLeft - 0.5);
      expect(layout.right, `right edge at ${width}px`).toBeLessThanOrEqual(layout.boundsRight + 0.5);
      expect(layout.paneOverflow).toBeLessThanOrEqual(0);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, `overflow at ${width}px`).toBeLessThanOrEqual(0);
    }
    await page.setViewportSize({ width: 390, height: 844 });

    await banner.getByRole("button", { name: "[log result]" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Result and how it ended")).toHaveValue("RED");
    await expect(dialog.getByLabel("Rounds played")).toHaveValue("6");
  });

  test("F-21-1 / F-21-2: a Down wipe-out ends the battle and the other crew wins", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/battle/scratchpad");
    const banner = page.locator(".battle-over");
    for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Increase red VP" }).click();
    await page.getByRole("button", { name: "Increase blue VP" }).click();

    const red = page.locator('.crew[data-crew="red"] tbody > tr[data-selected]');
    await expect(red).toHaveCount(6);
    const states = red.locator("button[data-state]");
    for (const state of await states.all()) {
      await state.click();
      await expect(state).toHaveAttribute("data-state", "PINNED");
    }
    await expect(banner).toHaveCount(0);
    for (let i = 0; i < 5; i++) {
      await states.nth(i).click();
      await expect(states.nth(i)).toHaveAttribute("data-state", "DOWN");
    }
    await expect(banner).toHaveCount(0);
    await states.nth(5).click();
    await expect(page.locator('.crew[data-crew="red"]')).toContainText("(0/6 active)");
    await expect(banner).toBeVisible();
    await expect(banner).toContainText("BATTLE OVER");
    await expect(banner.locator(":scope > span > .battle-over-narrow")).toHaveText("BLUE WINS (WIPE)");
    await expect(banner).not.toContainText("RED WINS");

    const wounds = await page.evaluate(() => {
      const game = JSON.parse(localStorage.getItem("settlements.scratchpad.v1")!);
      return game.crews.red.fighters.map(({ id }: { id: string }) => game.fighters[id].wounds as number);
    });
    expect(wounds.every((woundsLeft: number) => woundsLeft > 0)).toBe(true);

    await banner.getByRole("button", { name: "[log result]" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Result and how it ended")).toHaveValue("BLUE");
    await expect(dialog.getByLabel("Any withdrawal or wipe-out?")).toHaveValue("RED wiped out");
    await expect(dialog.getByLabel("Rounds played")).toHaveValue("1");
    await dialog.getByRole("button", { name: "[esc] close" }).click();
    if (await dialog.getByRole("button", { name: "[ DISCARD ]" }).count())
      await dialog.getByRole("button", { name: "[ DISCARD ]" }).click();
    await expect(dialog).toHaveCount(0);

    // Restoring one fighter to a conscious state returns the battle to active.
    for (let i = 0; i < 2; i++) await states.nth(5).click();
    await expect(states.nth(5)).toHaveAttribute("data-state", "OK");
    await expect(banner).toHaveCount(0);
  });

  test("I-04: quick note defaults to neutral General topic", async ({ page }) => {
    await page.goto("/testing");
    await page.getByRole("contentinfo").getByRole("button", { name: /feedback/ }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    await expect(dialog.getByLabel("Topic")).toHaveValue("General");
  });

  test("F-03: guide and conditions start collapsed on phones; compact fighter rows", async ({ page }) => {
    for (const [width, height] of [[390, 844], [320, 700]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/battle/scratchpad");
      await page.evaluate(() => document.fonts.ready);
      await expect(page.getByRole("region", { name: "how this tracker works" })).toHaveCount(0);
      const red = page.locator(".crew[data-crew='red']");
      const rows = red.locator("tbody > tr[data-selected]");
      await expect(rows).toHaveCount(6);
      const firstFighter = rows.first();
      await expect(firstFighter).toBeVisible();
      const box = await firstFighter.boundingBox();
      expect(box!.y + 20, "first fighter above fold at " + width + "x" + height).toBeLessThan(height);
      await expect(page.locator(".crew .mobile-tracks:visible")).toHaveCount(0);

      const checkRows = async () => {
        const metrics = await rows.evaluateAll((elements) =>
          elements.map((row) => {
            const rect = row.getBoundingClientRect();
            const controls = [...row.querySelectorAll("button")]
              .filter((button) => button.checkVisibility())
              .map((button) => {
                const b = button.getBoundingClientRect();
                return {
                  text: button.textContent,
                  top: b.top,
                  bottom: b.bottom,
                  center: (b.top + b.bottom) / 2,
                  left: b.left,
                  right: b.right,
                  width: b.width,
                  height: b.height,
                  overflow: button.scrollWidth - button.clientWidth,
                };
              });
            return { top: rect.top, bottom: rect.bottom, height: rect.height, controls };
          }),
        );
        for (const [i, row] of metrics.entries()) {
          const label = "fighter " + (i + 1) + " at " + width + "px";
          expect(row.controls, label).toHaveLength(6);
          expect(row.height, label).toBeLessThanOrEqual(48);
          const centers = row.controls.map((c) => c.center);
          expect(Math.max(...centers) - Math.min(...centers), label).toBeLessThan(2);
          for (const [j, control] of row.controls.entries()) {
            expect(control.width, label + " " + control.text).toBeGreaterThanOrEqual(44);
            expect(control.height, label + " " + control.text).toBeGreaterThanOrEqual(44);
            expect(control.overflow, label + " " + control.text).toBeLessThanOrEqual(0);
            expect(control.left).toBeGreaterThanOrEqual(0);
            expect(control.right).toBeLessThanOrEqual(width);
            if (j > 0) expect(control.left).toBeGreaterThanOrEqual(row.controls[j - 1].right - 0.5);
          }
        }
      };
      await checkRows();

      if (width === 390) {
        const round = (await page.locator(".round").boundingBox())!;
        expect(round.y).toBeGreaterThanOrEqual(0);
        expect(round.y + round.height).toBeLessThanOrEqual(height);
        for (let i = 0; i < 3; i++) {
          const row = (await rows.nth(i).boundingBox())!;
          expect(row.y).toBeGreaterThanOrEqual(0);
          expect(row.y + row.height).toBeLessThanOrEqual(height);
        }
        const first = (await rows.first().boundingBox())!;
        const last = (await rows.last().boundingBox())!;
        expect(last.y + last.height - first.y).toBeLessThanOrEqual(height);
        await page.evaluate((distance) => window.scrollBy(0, distance), Math.max(0, last.y + last.height - height));
        for (const row of await rows.all()) await expect(row).toBeInViewport({ ratio: 1 });
        await page.evaluate(() => window.scrollTo(0, 0));
      }

      // Selecting a fighter does not expand its conditions.
      await rows.nth(1).locator("[data-fighter]").click();
      await expect(red.locator(".mobile-tracks:visible")).toHaveCount(0);
      const juno = red.getByRole("button", { name: "JUNO cond and details", exact: true });
      await juno.click();
      await expect(juno).toHaveAttribute("aria-expanded", "true");
      const panel = red.locator(".mobile-tracks:visible");
      await expect(panel).toHaveCount(1);
      await expect(red.getByRole("group", { name: "JUNO conditions and tracks" })).toBeVisible();
      await checkTui(page);
      const expandedPips = await panel.locator(".tui-pip-btn").all();
      expect(expandedPips.length).toBeGreaterThan(0);
      for (const pip of expandedPips) {
        const size = (await pip.boundingBox())!;
        expect(size.width).toBeGreaterThanOrEqual(44);
        expect(size.height).toBeGreaterThanOrEqual(44);
      }
      await juno.click();
      await expect(juno).toHaveAttribute("aria-expanded", "false");
      await expect(red.locator(".mobile-tracks:visible")).toHaveCount(0);

      // Compact stats open the panel; only the full pips change the counts.
      const wound = rows.first().locator(".compact-stat").first();
      await expect(wound).toHaveAccessibleName("MARA wounds 2, open details");
      const stress = rows.first().locator(".compact-stat").nth(1);
      const mara = red.getByRole("button", { name: "MARA cond and details", exact: true });
      await wound.click();
      await expect(wound).toHaveText("2");
      await expect(panel).toBeVisible();
      await panel.getByRole("button", { name: "Decrease MARA wounds" }).first().click();
      await panel.getByRole("button", { name: "Increase MARA stress" }).first().click();
      await expect(wound).toHaveText("1");
      await expect(stress).toHaveText("1");
      await panel.getByRole("button", { name: "Increase MARA wounds" }).first().click();
      await panel.getByRole("button", { name: "Decrease MARA stress" }).first().click();
      await expect(wound).toHaveText("2");
      await expect(stress).toHaveText("0");
      await mara.click();

      for (let i = 0; i < 4; i++) {
        await rows.last().locator("button[data-state]").click();
        await checkRows();
      }
    }
  });

  test("F-03: phone wound and stress values open details without changing counts", async ({ page }) => {
    const counts = () =>
      page.evaluate(() => {
        const saved = JSON.parse(localStorage.getItem("settlements.scratchpad.v1") ?? "null");
        return saved
          ? Object.fromEntries(
              Object.entries(saved.fighters as Record<string, { wounds: number; stress: number }>).map(
                ([id, f]) => [id, { wounds: f.wounds, stress: f.stress }],
              ),
            )
          : null;
      });
    for (const [width, height] of [[390, 844], [320, 700]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto("/battle/scratchpad");
      const red = page.locator(".crew[data-crew='red']");
      for (const [name, stat] of [["MARA", "wounds"], ["MARA", "stress"], ["JUNO", "wounds"], ["JUNO", "stress"]] as const) {
        const row = red.locator("tbody > tr[data-selected]").filter({
          has: page.getByRole("button", { name, exact: true }),
        });
        const trigger = row.locator(".compact-stat").nth(stat === "wounds" ? 0 : 1);
        await expect(trigger).toBeVisible();
        const before = await red.locator("tbody > tr[data-selected] .compact-stat").allInnerTexts();
        const savedBefore = await counts();
        const value = await trigger.innerText();
        await expect(trigger).toHaveAccessibleName(name + " " + stat + " " + value + ", open details");
        await expect(trigger).toHaveAttribute("aria-expanded", "false");
        const size = (await trigger.boundingBox())!;
        expect(size.height).toBeGreaterThanOrEqual(44);
        expect(size.width).toBeGreaterThanOrEqual(44);

        if (stat === "stress" && name === "MARA") {
          await trigger.focus();
          await page.keyboard.press("Enter");
        } else {
          await trigger.click();
        }

        const panel = red.locator(".mobile-tracks:visible");
        await expect(panel).toHaveCount(1);
        await expect(row.locator("xpath=..").locator(".mobile-tracks")).toBeVisible();
        await expect(panel.getByRole("group", { name: name + " wounds", exact: true })).toBeVisible();
        await expect(panel.getByRole("group", { name: name + " stress", exact: true })).toBeVisible();
        await expect(trigger).toHaveAttribute("aria-expanded", "true");
        await expect(row.locator(".cond-toggle")).toHaveAttribute("aria-expanded", "true");
        expect(await trigger.getAttribute("aria-controls")).toBe(await panel.getAttribute("id"));
        expect(await panel.evaluate((e) => e.contains(document.activeElement))).toBe(true);
        await expect(
          panel.getByRole("group", { name: name + " " + stat, exact: true }).locator(".tui-pip-btn").first(),
        ).toBeFocused();
        expect(await red.locator("tbody > tr[data-selected] .compact-stat").allInnerTexts()).toEqual(before);

        // Opening an already expanded panel keeps it open and leaves counts unchanged.
        await trigger.click();
        await expect(panel).toHaveCount(1);
        expect(await panel.evaluate((e) => e.contains(document.activeElement))).toBe(true);
        expect(await red.locator("tbody > tr[data-selected] .compact-stat").allInnerTexts()).toEqual(before);
        const savedAfter = await counts();
        if (savedBefore && savedAfter) expect(savedAfter).toEqual(savedBefore);

        await row.locator(".cond-toggle").click();
        await expect(trigger).toHaveAttribute("aria-expanded", "false");
        await expect(panel).toHaveCount(0);
      }
    }

    // Zero wounds remains an enabled trigger.
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/battle/scratchpad");
    const juno = page.locator(".crew[data-crew='red'] tbody").nth(1);
    await juno.locator(".compact-stat").first().click();
    await juno.locator(".mobile-tracks").getByRole("button", { name: "Decrease JUNO wounds" }).first().click();
    await page.keyboard.press("Escape");
    await juno.locator(".cond-toggle").click();
    const zero = juno.getByRole("button", { name: "JUNO wounds 0, open details", exact: true });
    await zero.click();
    await expect(zero).toHaveText("0");
    await expect(zero).toHaveAttribute("aria-expanded", "true");

    // Desktop pips still change counts directly.
    await page.setViewportSize({ width: 1280, height: 800 });
    const red = page.locator(".crew[data-crew='red']");
    const mara = red.locator("tbody").first();
    await expect(red.locator(".compact-stat:visible")).toHaveCount(0);
    const pips = mara.locator("tr[data-selected]").getByRole("group", { name: "MARA wounds", exact: true });
    await expect(pips.locator("[data-filled=true]")).toHaveCount(2);
    await pips.getByRole("button", { name: "Decrease MARA wounds" }).first().click();
    await expect(pips.locator("[data-filled=true]")).toHaveCount(1);
  });

  test("F-03: tablet keeps the selected fighter's condition panel", async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto("/battle/scratchpad");
    const red = page.locator(".crew[data-crew='red']");
    await expect(red.getByRole("group", { name: "MARA conditions and tracks" })).toBeVisible();
    await red.getByRole("button", { name: "JUNO", exact: true }).click();
    await expect(red.getByRole("group", { name: "JUNO conditions and tracks" })).toBeVisible();
    await expect(red.locator(".mobile-tracks:visible")).toHaveCount(1);
    await expect(red.locator(".phone-stats:visible")).toHaveCount(0);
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
        await page.locator(".crew[data-crew='red'] .cond-toggle").first().click();
        const selectors = [
          ".round .group button",
          ".scores button",
          ".crew[data-crew='red'] tbody tr[data-selected] > td > button:visible",
          ".crew[data-crew='red'] .mobile-tracks:visible .tui-pip-btn",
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

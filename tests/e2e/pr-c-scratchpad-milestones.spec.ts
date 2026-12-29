import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const tracker = "/battle/scratchpad";
const intro = "This is the Battle Scratchpad";

async function checkWidth(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  })).toBeLessThanOrEqual(0);
}

async function checkAccessibility(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.filter(({ impact }) => impact === "serious" || impact === "critical")).toEqual([]);
}

for (const width of [320, 390, 768, 1280]) {
  test.describe(width + "px", () => {
    test.use({ viewport: { width, height: width === 1280 ? 800 : 844 } });

    test("tracker guide, saved disclosure and fighter labels", async ({ page }) => {
      await page.goto(tracker);
      const guide = page.getByRole("region", { name: "how this tracker works" });
      const hide = guide.getByRole("button", { name: "[hide guide]" });
      const show = page.locator(".round").getByRole("button", { name: "[show guide]" });
      if (width < 768) {
        await expect(guide).toHaveCount(0);
        await expect(show).toHaveAttribute("aria-expanded", "false");
        await show.click();
      }
      await expect(guide.getByText(intro, { exact: false })).toBeVisible();
      if (width < 768) await guide.getByRole("button", { name: "[how to use ▾]" }).click();
      await expect(guide.locator("ol li:visible")).toHaveCount(5);
      await expect(guide.getByRole("link")).toHaveAttribute("href", "/battle/cheat-sheet");
      await expect(hide).toHaveAttribute("aria-expanded", "true");
      await checkWidth(page);
      if (width < 768) expect((await hide.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await hide.click();
      expect(await page.evaluate(() => localStorage.getItem("settlements.scratchpad.guide.v1"))).toBe("hidden");
      await page.reload();
      await expect(guide).toHaveCount(0);
      await expect(show).toHaveAttribute("aria-expanded", "false");
      if (width < 768) expect((await show.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      await checkWidth(page);
      await show.click();
      expect(await page.evaluate(() => localStorage.getItem("settlements.scratchpad.guide.v1"))).toBe("shown");
      await page.reload();
      await expect(guide).toContainText(intro);
      await guide.getByRole("button", { name: "[full legend ▾]" }).click();
      const terms = guide.locator("dt");
      await expect(terms.first()).toBeInViewport();
      const labels = await terms.allInnerTexts();
      for (const term of [
        "wnd", "str", "act", "state", "cond", "INIT", "ACT", "END",
        "ALERT", "REACTED", "HIDDEN", "MARKED", "BROKEN", "BOLTING", "BUGGING (BUGGING OUT)",
        "CARRYING", "ORD", "SMOKE", "MEDKIT", "! BREAK TEST", "✗ OUT", "down R",
      ]) {
        expect(labels.some((label) => label.startsWith(term)), term).toBe(true);
      }
      await expect(guide).not.toContainText(/\bAIM\b/i);
      await checkWidth(page);
      if (width === 390) {
        const fighters = page.locator(".crew tbody tr[data-selected]");
        await expect(fighters).toHaveCount(12);
        for (const fighter of await fighters.all()) {
          await expect(fighter.locator(".mobile-label button:visible")).toHaveCount(0);
          await expect(fighter.locator(".compact-stat:visible")).toHaveCount(2);
        }
        for (const crew of ["red", "blue"]) {
          const header = page.locator('.crew[data-crew="' + crew + '"] thead');
          await expect(header).toBeVisible();
          await expect(header.locator("button:visible")).toHaveText(["wnd", "str", "act", "state", "cond"]);
          for (const th of await header.locator("th").all())
            await expect(th.locator("abbr")).toHaveAttribute("title", /\S/);
        }
        const first = fighters.first();
        await first.locator(".cond-toggle").click();
        await expect(page.locator(".mobile-tracks:visible").getByRole("button", { name: /^(wnd|stress|cond)$/ })).toHaveText([
          "wnd", "stress", "cond",
        ]);
        await first.locator(".cond-toggle").click();
      }
      if (width === 1280) {
        await expect(page.locator(".crew th")).toHaveCount(12);
        for (const header of await page.locator(".crew th").all()) {
          await expect(header.locator("abbr")).toHaveAttribute("title", /\S/);
        }
      }
      if (width === 1280 || width === 390) {
        await checkAccessibility(page);
        await guide.getByRole("button", { name: "ALERT", exact: true }).click();
        await expect(guide.locator("[data-open-card]")).toHaveAttribute("href", "/rules/V2-061");
      }
    });

    test("release windows and live counts", async ({ page }) => {
      await page.route("**/api/testing-progress", (route) => route.fulfill({
        json: { live: true, battles: 3, flags: 5, target: 20, resolved: 0, reviewed: 0, rules: 80 },
      }));
      await page.goto("/testing");
      await checkWidth(page);
      if (width < 768) {
        await expect(page.locator(".project")).toBeHidden();
        return;
      }
      const stages = page.getByRole("region", { name: "Release milestones" }).getByRole("listitem");
      await expect(stages.locator("b")).toHaveText([
        "ALPHA · CLOSED PLAYTESTING", "RULES LOCK", "OPEN BETA", "FULL RELEASE v1.0",
      ]);
      await expect(stages.first()).toContainText("◉ CURRENT");
      await expect(stages.first()).toContainText("Now · goal 20 test battles");
      for (const stage of (await stages.all()).slice(1)) {
        await expect(stage).toContainText("○ UPCOMING");
        await expect(stage).toContainText("TBD");
      }
      expect((await stages.allInnerTexts()).join(" ")).not.toMatch(/\b(?:20\d\d|Q[1-4])\b/i);
      const flags = page.locator(".tui-meter").filter({ hasText: "flags raised" });
      await expect(flags.locator(".tui-num")).toHaveText("5");
      await expect(page.locator("main")).not.toContainText(/resolved|9 \/ 18|65 \/ 81|12 \/ 20/i);
      await checkAccessibility(page);
    });
  });
}

test("cheat sheet print excludes the tracker guide", async ({ page }) => {
  await page.emulateMedia({ media: "print" });
  await page.goto("/battle/cheat-sheet");
  await expect(page.locator(".sheet")).toBeAttached();
  await expect(page.locator("body")).not.toContainText(/how this tracker works|This is the Battle Scratchpad/i);
});

test("guide preference survives client navigation when storage is denied", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Denied");
      },
    }),
  );
  await page.goto(tracker);
  await page.getByRole("button", { name: "[hide guide]" }).click();
  await page.getByRole("tab", { name: /quick ref/ }).click();
  await expect(page.locator(".sheet")).toBeVisible();
  await page.getByRole("tab", { name: /tracker/ }).click();
  await expect(page.getByRole("button", { name: "[show guide]" })).toBeVisible();
});

test("equipment pane shows complete lines and the full roster row and cheat sheet", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/testing");
  await checkWidth(page);

  const pane = page.getByRole("region", { name: "What you need to play" });
  const body = pane.locator(".tui-pane-body");
  const row = body.locator("dl > div").filter({ hasText: "Rosters & tokens" });
  const link = body.getByRole("link", { name: "[open 1-page cheat sheet →]" });
  await expect(pane).toBeVisible();
  await expect(row).toContainText("Only if fielded: Burning, Poisoned, Stunned, Grappled.");
  await expect(row).not.toContainText(/Aim tokens/i);
  await expect(link).toBeVisible();

  // Measure before any scrolling can hide a split line at the pane edge.
  const atRest = await body.evaluate((el) => {
    const bottom = el.getBoundingClientRect().bottom - parseFloat(getComputedStyle(el).borderBottomWidth);
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const range = document.createRange();
    const splitLines = [];
    while (walker.nextNode()) {
      range.selectNodeContents(walker.currentNode);
      for (const rect of range.getClientRects()) {
        if (rect.top < bottom && rect.bottom > bottom) {
          splitLines.push({ top: rect.top, bottom: rect.bottom, edge: bottom });
        }
      }
    }
    return { splitLines, overflow: el.scrollHeight - el.clientHeight };
  });
  expect(atRest).toEqual({ splitLines: [], overflow: 0 });

  await link.scrollIntoViewIfNeeded();
  for (const target of [row, link]) {
    await expect(target).toBeInViewport({ ratio: 1 });
    const clippedBy = await target.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el);
      const boxes = [el.getBoundingClientRect(), ...range.getClientRects()];
      const clips = [];
      for (let parent = el.parentElement; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent);
        const body = parent.matches(".tui-pane-body");
        const rect = parent.getBoundingClientRect();
        const top = rect.top + parseFloat(style.borderTopWidth);
        const bottom = rect.bottom - parseFloat(style.borderBottomWidth);
        const left = rect.left + parseFloat(style.borderLeftWidth);
        const right = rect.right - parseFloat(style.borderRightWidth);
        if (boxes.some((box) =>
          ((body || style.overflowY !== "visible") && (box.top < top || box.bottom > bottom)) ||
          ((body || style.overflowX !== "visible") && (box.left < left || box.right > right))
        )) clips.push(parent.className || parent.tagName);
      }
      return clips;
    });
    expect(clippedBy).toEqual([]);
  }
});

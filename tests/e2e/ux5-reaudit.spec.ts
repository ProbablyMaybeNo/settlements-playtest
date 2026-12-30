import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

async function ready(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-shortcuts-ready", "true");
  await page.evaluate(() => document.fonts.ready);
}

async function journey(page: Page) {
  await page.goto("/");
  await ready(page);
  await page.getByRole("link", { name: /Testing/ }).first().click();
  await expect(page).toHaveURL(/\/testing$/);
  await page.getByRole("button", { name: /SETUP TEST BATTLE/ }).click();
  const dialog = page.getByRole("dialog");
  for (let i = 2; i <= 6; i++) await dialog.getByRole("button", { name: /next/ }).click();
  await dialog
    .getByRole("link", { name: /battle setup/i })
    .or(dialog.getByRole("button", { name: /battle setup/i }))
    .first()
    .click();
  await expect(page).toHaveURL(/\/battle\/setup/);
  await page.getByRole("button", { name: /start battle with selected crews/ }).click();
  await expect(page).toHaveURL(/\/battle\/scratchpad/);
  await expect(page.locator(".pad")).toBeVisible();
  await ready(page);
}

for (const [width, height] of [[1280, 800], [390, 844], [320, 700]] as const) {
  test("N-01 / F-03: starting a battle through the new-player journey shows compact rows at " + width, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await journey(page);
    const red = page.locator('.crew[data-crew="red"]');
    const rows = red.locator("tbody > tr[data-selected]");
    await expect(rows).toHaveCount(6);
    await expect(page.locator(".crew .mobile-tracks:visible")).toHaveCount(0);

    if (width < 768) {
      await expect(page.locator(".side-switch")).toBeVisible();
      const metrics = await red.evaluate((crew) => {
        const headers = [...crew.querySelectorAll("thead th")].map((th) => {
          const rects: DOMRect[] = [];
          const walker = document.createTreeWalker(th, NodeFilter.SHOW_TEXT);
          while (walker.nextNode()) {
            if (!walker.currentNode.textContent?.trim()) continue;
            const range = document.createRange();
            range.selectNodeContents(walker.currentNode);
            rects.push(...[...range.getClientRects()].filter((r) => r.width > 0));
          }
          const r = th.getBoundingClientRect();
          return {
            text: th.textContent,
            height: th.getBoundingClientRect().height,
            textHeight: rects.length ? Math.max(...rects.map((r) => r.bottom)) - Math.min(...rects.map((r) => r.top)) : 0,
            top: rects[0] ? rects[0].top : r.top,
            left: r.left,
          };
        });
        const rows = [...crew.querySelectorAll("tbody > tr[data-selected]")].map((row) => {
          const r = row.getBoundingClientRect();
          const controls = [...row.querySelectorAll("button")]
            .filter((b) => b.checkVisibility())
            .map((b) => {
              const c = b.getBoundingClientRect();
              return { left: c.left, right: c.right, top: c.top, bottom: c.bottom, width: c.width, height: c.height };
            });
          return { top: r.top, bottom: r.bottom, height: r.height, controls };
        });
        return { headers, rows };
      });
      expect(metrics.headers).toHaveLength(6);
      for (const h of metrics.headers) {
        expect(h.height, "header " + h.text).toBeLessThanOrEqual(48);
        expect(h.textHeight, "header text " + h.text).toBeLessThan(24);
        expect(Math.abs(h.top - metrics.headers[0].top), "header alignment " + h.text).toBeLessThan(4);
        if (h !== metrics.headers[0]) {
          expect(h.left).toBeGreaterThan(metrics.headers[metrics.headers.indexOf(h) - 1].left);
        }
      }
      for (const row of metrics.rows) {
        expect(row.height).toBeLessThanOrEqual(48);
        expect(row.controls).toHaveLength(6);
        const centers = row.controls.map((c) => (c.top + c.bottom) / 2);
        expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(2);
        for (const [i, c] of row.controls.entries()) {
          expect(c.width).toBeGreaterThanOrEqual(44);
          expect(c.height).toBeGreaterThanOrEqual(44);
          expect(c.left).toBeGreaterThanOrEqual(0);
          expect(c.right).toBeLessThanOrEqual(width);
          if (i > 0) expect(c.left).toBeGreaterThanOrEqual(row.controls[i - 1].right - 0.5);
        }
        if (width === 390) {
          expect(row.top).toBeGreaterThanOrEqual(0);
          expect(row.bottom).toBeLessThanOrEqual(height);
        }
      }
      expect(await page.evaluate(() => window.scrollY)).toBe(0);

      const stored = () => page.evaluate(() => localStorage.getItem("settlements.scratchpad.v1"));
      const before = await stored();
      await rows.first().getByRole("button", { name: "MARA wounds 2, open details", exact: true }).click();
      await expect(red.locator(".mobile-tracks:visible")).toBeVisible();
      expect(await stored()).toBe(before);
      await rows.first().locator(".cond-toggle").click();
      await expect(red.locator(".mobile-tracks:visible")).toHaveCount(0);
      await rows.first().getByRole("button", { name: "MARA stress 0, open details", exact: true }).click();
      await expect(red.locator(".mobile-tracks:visible")).toBeVisible();
      expect(await stored()).toBe(before);
      await rows.first().locator(".cond-toggle").click();

      await page.locator('.side-switch button[data-crew="blue"]').click();
      const blueRows = page.locator('.crew[data-crew="blue"] tbody > tr[data-selected]');
      await expect(blueRows).toHaveCount(6);
      for (const row of await blueRows.all()) {
        expect((await row.boundingBox())!.height).toBeLessThanOrEqual(48);
      }
    } else {
      await expect(page.locator('.crew[data-crew="blue"]')).toBeVisible();
      await expect(red.locator(".compact-stat:visible")).toHaveCount(0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  });
}

const cases = [
  { name: "red wiped", out: ["red"], vp: [3, 1], result: "BLUE", ending: "RED wiped out",
    wide: "BATTLE OVER · BLUE WINS · RED WIPED OUT · [log result]",
    narrow: "BATTLE OVER · BLUE WINS (WIPE) · [log]" },
  { name: "blue wiped", out: ["blue"], vp: [1, 3], result: "RED", ending: "BLUE wiped out",
    wide: "BATTLE OVER · RED WINS · BLUE WIPED OUT · [log result]",
    narrow: "BATTLE OVER · RED WINS (WIPE) · [log]" },
  { name: "both wiped, red more VP", out: ["red", "blue"], vp: [3, 1], result: "RED", ending: "RED and BLUE wiped out; more VP wins",
    wide: "BATTLE OVER · RED WINS · BOTH WIPED, MORE VP · [log result]",
    narrow: "RED WINS (BOTH WIPED, VP) · [log]" },
  { name: "both wiped, blue more VP", out: ["red", "blue"], vp: [1, 3], result: "BLUE", ending: "RED and BLUE wiped out; more VP wins",
    wide: "BATTLE OVER · BLUE WINS · BOTH WIPED, MORE VP · [log result]",
    narrow: "BLUE WINS (BOTH WIPED, VP) · [log]" },
  { name: "both wiped, tied VP", out: ["red", "blue"], vp: [2, 2], result: "DRAW", ending: "RED and BLUE wiped out; VP tied",
    wide: "BATTLE OVER · DRAW · BOTH WIPED, VP TIED · [log result]",
    narrow: "DRAW (BOTH WIPED, VP TIE) · [log]" },
  { name: "red VP win", out: [], vp: [3, 1], result: "RED", ending: "",
    wide: "BATTLE OVER · RED WINS 03–01 · [log result]",
    narrow: "BATTLE OVER · RED WINS 03–01 · [log]" },
  { name: "blue VP win", out: [], vp: [1, 3], result: "BLUE", ending: "",
    wide: "BATTLE OVER · BLUE WINS 01–03 · [log result]",
    narrow: "BATTLE OVER · BLUE WINS 01–03 · [log]" },
  { name: "VP draw", out: [], vp: [2, 2], result: "DRAW", ending: "",
    wide: "BATTLE OVER · DRAW 02–02 · [log result]",
    narrow: "BATTLE OVER · DRAW 02–02 · [log]" },
] as const;

test("N-02: end line names the winner and report prefills the wipe-out", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/battle/setup");
  await ready(page);
  await page.getByRole("button", { name: /start battle with selected crews/ }).click();
  await expect(page).toHaveURL(/\/battle\/scratchpad/);
  await expect(page.locator(".pad")).toBeVisible();

  for (const c of cases) {
    await page.evaluate((c) => {
      const key = "settlements.scratchpad.v1";
      const game = JSON.parse(localStorage.getItem(key)!);
      for (const side of ["red", "blue"]) {
        for (const { id } of game.crews[side].fighters) {
          const out = (c.out as readonly string[]).includes(side);
          game.fighters[id].casualty = out ? "DOWN" : "OK";
          game.fighters[id].downRound = out ? 2 : null;
        }
      }
      game.vp = { red: c.vp[0], blue: c.vp[1] };
      game.round = c.out.length ? 2 : 6;
      game.phase = c.out.length ? "INITIATIVE" : "END PHASE";
      localStorage.setItem(key, JSON.stringify(game));
    }, c);
    await page.reload();
    const banner = page.locator(".battle-over");
    await expect(banner).toBeVisible();
    await ready(page);

    for (const width of [1280, 768, 767, 460, 459, 391, 390, 332, 331, 320]) {
      await page.setViewportSize({ width, height: width === 320 ? 700 : 844 });
      const label = c.name + " at " + width;
      const expected = width >= 768
        ? c.wide
        : width >= 460 && c.out.length === 2
          ? "BATTLE OVER · " + c.narrow
          : c.narrow;
      expect((await banner.innerText()).replace(/\s+/g, " ").trim(), label).toBe(expected);
      const layout = await banner.evaluate((e) => {
        const pane = e.closest(".tui-pane-body")!;
        const outer = e.closest(".tui-pane")!.getBoundingClientRect();
        const rects: DOMRect[] = [];
        const walker = document.createTreeWalker(e, NodeFilter.SHOW_TEXT);
        while (walker.nextNode()) {
          const node = walker.currentNode;
          if (!node.textContent?.trim() || !node.parentElement?.checkVisibility()) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          rects.push(...[...range.getClientRects()].filter((r) => r.width > 0));
        }
        const centers = rects.map((r) => (r.top + r.bottom) / 2);
        return {
          spread: Math.max(...centers) - Math.min(...centers),
          left: Math.min(...rects.map((r) => r.left)),
          right: Math.max(...rects.map((r) => r.right)),
          outerLeft: outer.left,
          outerRight: outer.right,
          overflow: pane.scrollWidth - pane.clientWidth,
        };
      });
      expect(layout.spread, label).toBeLessThan(4);
      expect(layout.left, label).toBeGreaterThan(layout.outerLeft);
      expect(layout.right, label).toBeLessThan(layout.outerRight);
      expect(layout.overflow, label).toBeLessThanOrEqual(0);
    }

    await banner.getByRole("button", { name: "[log result]", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Result and how it ended")).toHaveValue(c.result);
    await expect(dialog.getByLabel("Any withdrawal or wipe-out?")).toHaveValue(c.ending);
    await dialog.getByRole("button", { name: "[esc] close" }).click();
    await expect(dialog).toHaveCount(0);
    await page.waitForFunction(() => !window.history.state?.settlementsDialog);
  }
});

test("N-03: battle setup and rule cards have one h1 and no heading-order issues", async ({ page }) => {
  for (const [width, height] of [[1280, 800], [768, 1024], [390, 844], [320, 700]] as const) {
    await page.setViewportSize({ width, height });
    for (const route of ["/battle/setup", "/rules/V2-015", "/rules/V2-017"]) {
      await page.goto(route);
      await ready(page);
      const label = route + " at " + width;
      await expect(page.getByRole("heading", { level: 1 }), label).toHaveCount(1);
      if (route.startsWith("/rules")) {
        await expect(page.getByRole("heading", { level: 1 }), label).toHaveAccessibleName(
          width < 768 ? new RegExp(route.slice("/rules/".length)) : /^³?rules$/,
        );
      } else {
        await expect(page.getByRole("heading", { level: 2, name: "Select crews for battle" })).toBeVisible();
      }
      const { violations } = await new AxeBuilder({ page }).withRules(["heading-order", "page-has-heading-one"]).analyze();
      expect(violations.map((v) => ({ id: v.id, targets: v.nodes.map((n) => n.target) })), label).toEqual([]);
    }
  }
});

test("N-04: roster crew picker shows the full label clear of the dropdown arrow", async ({ page }) => {
  for (const [width, height] of [[320, 700], [390, 844], [1280, 800]] as const) {
    await page.setViewportSize({ width, height });
    await page.goto("/roster");
    await ready(page);
    const picker = page.getByRole("combobox", { name: "Select crew" });
    for (const [index, expected] of [[0, "RED CREW · 750cr default"], [1, "BLUE CREW · 750cr default"]] as const) {
      await picker.selectOption({ index });
      const fit = await picker.evaluate((el: HTMLSelectElement) => {
        const cs = getComputedStyle(el);
        const canvas = document.createElement("canvas").getContext("2d")!;
        canvas.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
        const text = el.selectedOptions[0].textContent!.trim();
        const r = el.getBoundingClientRect();
        return {
          text,
          textWidth: canvas.measureText(text).width,
          available: r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 20,
          left: r.left,
          right: r.right,
        };
      });
      expect(fit.text).toBe(expected);
      expect(fit.textWidth, expected + " at " + width).toBeLessThanOrEqual(fit.available);
      expect(fit.left).toBeGreaterThanOrEqual(0);
      expect(fit.right).toBeLessThanOrEqual(width);
    }
  }
});

test("R2: tracker header and crew switch labels stay on one line at 320", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await journey(page);
  const scores = page.locator(".battle .scores .tui-meter > :first-child");
  await expect(scores).toHaveCount(2);
  expect(
    (await scores.allInnerTexts()).map((x) => x.trim().toUpperCase()),
  ).toEqual(["RED", "BLUE"]);
  await expect(page.locator(".side-switch button")).toHaveCount(2);
  expect(
    (await page.locator(".side-switch .side-switch-short").allInnerTexts()).map(
      (x) => x.trim().toUpperCase(),
    ),
  ).toEqual(["RED (6)", "BLUE (6)"]);

  const labels = page.locator(
    ".battle .scores .tui-meter > :first-child, .battle .scores .tui-meter > .tui-num, .side-switch button",
  );
  for (const label of await labels.all()) {
    await expect(label).toBeVisible();
    const m = await label.evaluate((el) => {
      const rects: DOMRect[] = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const n = walker.currentNode;
        if (!n.textContent?.trim() || !n.parentElement?.checkVisibility())
          continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        rects.push(...[...range.getClientRects()].filter((r) => r.width > 0));
      }
      const box = (el.closest(".scores .group") ?? el).getBoundingClientRect();
      const centers = rects.map((r) => (r.top + r.bottom) / 2);
      return {
        text: (el as HTMLElement).innerText,
        count: rects.length,
        spread: Math.max(...centers) - Math.min(...centers),
        left: Math.min(...rects.map((r) => r.left)),
        right: Math.max(...rects.map((r) => r.right)),
        boxLeft: box.left,
        boxRight: box.right,
      };
    });
    expect(m.count, m.text).toBeGreaterThan(0);
    expect(m.spread, m.text).toBeLessThan(4);
    expect(m.left, m.text).toBeGreaterThanOrEqual(Math.max(0, m.boxLeft) - 0.5);
    expect(m.right, m.text).toBeLessThanOrEqual(
      Math.min(320, m.boxRight) + 0.5,
    );
  }

  const overlaps = await page
    .locator(".battle .scores .group")
    .evaluateAll((groups) =>
      groups.map((group) => {
        const items = [...group.children]
          .filter((e) => e.checkVisibility())
          .map((e) => e.getBoundingClientRect());
        const meter = group.querySelector(".tui-meter")!;
        const parts = [...meter.children]
          .filter((e) => e.checkVisibility())
          .map((e) => e.getBoundingClientRect());
        return (
          items.some((r, i, a) => i > 0 && r.left < a[i - 1].right - 0.5) ||
          parts.some((r, i, a) => i > 0 && r.left < a[i - 1].right - 0.5)
        );
      }),
    );
  expect(overlaps).toEqual([false, false]);

  const redTab = (await page
    .locator('.side-switch button[data-crew="red"]')
    .boundingBox())!;
  const blueTab = (await page
    .locator('.side-switch button[data-crew="blue"]')
    .boundingBox())!;
  expect(Math.abs(redTab.y - blueTab.y)).toBeLessThan(1);
  expect(redTab.height).toBe(blueTab.height);
  await page.locator('.side-switch button[data-crew="blue"]').click();
  await expect(page.locator('.crew[data-crew="blue"]')).toBeVisible();
  await expect(
    page.locator('.side-switch button[data-crew="blue"]'),
  ).toHaveAttribute("aria-pressed", "true");
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(0);
});

test("R2: roster columns are at least 8px apart at 320", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/roster");
  await ready(page);
  const picker = page.getByRole("combobox", { name: "Select crew" });
  for (const index of [0, 1]) {
    await picker.selectOption({ index });
    const table = page.locator("table[aria-label$=' crew']");
    await expect(table.locator("tbody tr")).toHaveCount(6);
    await expect(table.locator("thead th").first()).toHaveText("fighter");
    const data = await table.evaluate((el: HTMLTableElement) => {
      const outer = el.getBoundingClientRect();
      return {
        outer: { left: outer.left, right: outer.right },
        rows: [...el.rows].map((row) =>
          [...row.cells]
            .filter((c) => c.checkVisibility())
            .map((c) => {
              const rects: DOMRect[] = [];
              const walker = document.createTreeWalker(c, NodeFilter.SHOW_TEXT);
              while (walker.nextNode()) {
                const n = walker.currentNode;
                if (
                  !n.textContent?.trim() ||
                  !n.parentElement?.checkVisibility()
                )
                  continue;
                const range = document.createRange();
                range.selectNodeContents(n);
                rects.push(
                  ...[...range.getClientRects()].filter((r) => r.width > 0),
                );
              }
              return {
                text: (c as HTMLElement).innerText.trim(),
                clipped: c.scrollWidth > c.clientWidth + 1,
                left: Math.min(...rects.map((r) => r.left)),
                right: Math.max(...rects.map((r) => r.right)),
              };
            }),
        ),
      };
    });
    for (const row of data.rows) {
      expect(row).toHaveLength(5);
      for (const [i, cell] of row.entries()) {
        expect(cell.text.length).toBeGreaterThan(0);
        const label = row.map((c) => c.text).join(" | ");
        expect(cell.clipped, "truncated text: " + label).toBe(false);
        expect(cell.left, label).toBeGreaterThanOrEqual(data.outer.left);
        expect(cell.right, label).toBeLessThanOrEqual(data.outer.right);
        if (i > 0) {
          const previous = row[i - 1];
          // The last header renders a visual "/arm" suffix with a CSS pseudo-element.
          expect(cell.left - previous.right, label).toBeGreaterThanOrEqual(8);
        }
      }
    }
    await expect(table.locator("thead th").first()).toBeVisible();
    expect(
      (
        await table
          .locator("tbody tr")
          .first()
          .locator("td")
          .first()
          .innerText()
      ).trim(),
    ).not.toMatch(/[RB]\d+ /);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/roster");
  await ready(page);
  await expect(
    page.locator("table tbody tr").first().locator("td").first(),
  ).toContainText(/B1\s+SOL/);
});

for (const c of cases.filter((c) => c.name === "both wiped, blue more VP" || c.name === "both wiped, tied VP")) {
  test("N-02: " + c.name + " shows the VP-based result and prefills the report", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/battle/setup");
    await ready(page);
    await page.getByRole("button", { name: /start battle with selected crews/ }).click();
    await expect(page).toHaveURL(/\/battle\/scratchpad/);
    await expect(page.locator(".pad")).toBeVisible();
    await page.evaluate((c) => {
      const key = "settlements.scratchpad.v1";
      const game = JSON.parse(localStorage.getItem(key)!);
      for (const side of ["red", "blue"]) {
        for (const { id } of game.crews[side].fighters) {
          game.fighters[id].casualty = "DOWN";
          game.fighters[id].downRound = 2;
        }
      }
      game.vp = { red: c.vp[0], blue: c.vp[1] };
      game.round = 2;
      game.phase = "INITIATIVE";
      localStorage.setItem(key, JSON.stringify(game));
    }, c);
    await page.reload();
    await ready(page);
    const banner = page.locator(".battle-over");
    for (const [width, height] of [[1280, 800], [390, 844], [320, 700]] as const) {
      await page.setViewportSize({ width, height });
      await expect(banner).toBeVisible();
      const visible = banner.locator("> span > " + (width >= 768 ? ".battle-over-wide" : ".battle-over-narrow"));
      await expect(visible).toBeVisible();
      await expect.poll(async () => (await banner.innerText()).replace(/\s+/g, " ").trim())
        .toBe(width >= 768 ? c.wide : c.narrow);
      const fits = await banner.evaluate((e) => {
        const result = e.children[0].getBoundingClientRect();
        const button = e.children[1].getBoundingClientRect();
        const outer = e.getBoundingClientRect();
        return result.right <= button.left + 0.5 && button.right <= outer.right + 0.5
          && Math.abs((result.top + result.bottom) / 2 - (button.top + button.bottom) / 2) < 8;
      });
      expect(fits, c.name + " at " + width).toBe(true);
      await banner.getByRole("button", { name: "[log result]", exact: true }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByLabel("Result and how it ended")).toHaveValue(c.result);
      await expect(dialog.getByLabel("Any withdrawal or wipe-out?")).toHaveValue(c.ending);
      await dialog.getByRole("button", { name: "[esc] close" }).click();
      await expect(dialog).toHaveCount(0);
    }
  });
}

import { expect, test, type Page } from "@playwright/test";

import cards from "../../src/data/generated/cards.json";

async function checkRuleTables(page: Page, id: string, stacked: boolean) {
  const tables = page.locator("article table");
  await expect(tables.first()).toBeVisible();
  const result = await tables.evaluateAll((nodes, stacked) => {
      const problems: string[] = [];
      let cells = 0;
      for (const table of nodes) {
        const firstCell = table.querySelector("td");
        const expected = stacked ? "block" : "table-cell";
        if (firstCell && getComputedStyle(firstCell).display !== expected) {
          problems.push("layout: expected " + expected + ", got " + getComputedStyle(firstCell).display);
        }
        for (const cell of table.querySelectorAll<HTMLElement>("th, td")) {
          cells++;
          if (cell.scrollWidth > cell.clientWidth + 1) {
            problems.push("overflow: " + cell.innerText);
          }
          for (const el of [cell, ...cell.querySelectorAll<HTMLElement>("*")]) {
            const cs = getComputedStyle(el);
            if (["anywhere", "break-word"].includes(cs.overflowWrap) ||
                ["break-all", "break-word"].includes(cs.wordBreak) ||
                cs.hyphens === "auto") {
              problems.push("break style: " + el.tagName + " " + el.innerText);
            }
          }
          const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.parentElement?.checkVisibility()) continue;
            for (const match of (node.textContent ?? "").matchAll(/[\p{L}\p{N}]+/gu)) {
              const range = document.createRange();
              range.setStart(node, match.index!);
              range.setEnd(node, match.index! + match[0].length);
              const lines = new Set([...range.getClientRects()]
                .filter((r) => r.width > 0 && r.height > 0)
                .map((r) => Math.round(r.top)));
              if (lines.size > 1) problems.push("split word: " + match[0]);
            }
          }
        }
      }
      return {
        cells,
        problems,
        overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      };
    }, stacked);
  expect(result.cells, id).toBeGreaterThan(0);
  expect(result.problems, id).toEqual([]);
  expect(result.overflow, id).toBeLessThanOrEqual(0);
}

const tableCards = [
  "V2-015",
  ...cards.filter((card) => card.id !== "V2-015" && card.ruleHtml.includes("<table")).map((card) => card.id),
];

async function ready(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-shortcuts-ready", "true");
  await page.evaluate(() => document.fonts.ready);
}

test.describe("R5 at 320×700", () => {
  test.use({ viewport: { width: 320, height: 700 }, hasTouch: true });

  test("R5-02: the last setup step keeps its continue action visible without covering content", async ({ page }) => {
    await page.goto("/testing");
    await ready(page);
    await page.getByRole("button", { name: /SETUP TEST BATTLE/ }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("tab").last().click();
    const panel = dialog.getByRole("tabpanel");
    await expect(panel).toContainText("STEP 6 OF 6");
    const action = dialog.getByRole("link", { name: "[→ open battle setup checklist]", exact: true });
    await expect(action).toHaveCount(1);
    await expect(action).toBeInViewport({ ratio: 1 });

    const initial = await panel.evaluate((el) => {
      const action = document.querySelector('dialog[open] a[href="/battle/setup"]')!;
      return {
        scroll: el.scrollTop,
        panelBottom: el.getBoundingClientRect().bottom,
        action: action.getBoundingClientRect().toJSON() as DOMRect,
        dialogBottom: el.closest("dialog")!.getBoundingClientRect().bottom,
      };
    });
    expect(initial.scroll).toBe(0);
    expect(initial.action.bottom).toBeLessThanOrEqual(initial.dialogBottom);
    expect(initial.panelBottom).toBeLessThanOrEqual(initial.action.top);

    await panel.evaluate((el) => { el.scrollTop = el.scrollHeight; });
    await expect(action).toBeInViewport({ ratio: 1 });
    const end = await panel.evaluate((el) => {
      const p = el.getBoundingClientRect();
      const items = [...el.querySelectorAll<HTMLElement>("h3, p, li, summary, a, button")]
        .filter((item) => item.checkVisibility());
      return {
        panelTop: p.top,
        panelBottom: p.bottom,
        lastBottom: items.at(-1)!.getBoundingClientRect().bottom,
        padding: parseFloat(getComputedStyle(el).paddingBottom),
      };
    });
    expect(end.padding).toBeGreaterThan(0);
    expect(end.lastBottom).toBeLessThanOrEqual(end.panelBottom);
    expect(end.lastBottom).toBeGreaterThan(end.panelTop);
    await action.click();
    await expect(page).toHaveURL(/\/battle\/setup$/);
  });
});

test.describe("R5 at 1280×800", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  for (const ending of ["both crews", "one crew", "round 6"] as const) {
    test("R5-04: desktop footer shows battle over after " + ending, async ({ page }) => {
      await page.goto("/battle/setup");
      await ready(page);
      await page.getByRole("button", { name: /start battle with selected crews/ }).click();
      await expect(page).toHaveURL(/\/battle\/scratchpad$/);
      await expect(page.locator(".pad")).toBeVisible();
      await ready(page);
      const footer = page.getByRole("contentinfo").getByRole("status");
      await expect(footer).toHaveText(/round \d+ · \d+ ready/);
      const original = await page.evaluate(() => localStorage.getItem("settlements.scratchpad.v1")!);

      await page.evaluate((ending) => {
        const key = "settlements.scratchpad.v1";
        const game = JSON.parse(localStorage.getItem(key)!);
        if (ending === "round 6") {
          game.round = 6;
          game.phase = "END PHASE";
        } else {
          for (const side of ending === "both crews" ? ["red", "blue"] : ["red"]) {
            for (const { id } of game.crews[side].fighters) {
              game.fighters[id].casualty = "DOWN";
              game.fighters[id].downRound = 1;
            }
          }
        }
        localStorage.setItem(key, JSON.stringify(game));
      }, ending);
      await page.reload();
      await ready(page);
      await expect(page.locator(".battle-over")).toContainText("BATTLE OVER");
      await expect(footer).toHaveText("BATTLE OVER");

      await page.evaluate((original) => localStorage.setItem("settlements.scratchpad.v1", original), original);
      await page.reload();
      await ready(page);
      await expect(page.locator(".battle-over")).toHaveCount(0);
      await expect(footer).toHaveText(/round \d+ · \d+ ready/);
    });
  }
});

test.describe("R5-03 / R6-01: rule-card tables at every width", () => {
  test.describe.configure({ mode: "parallel" });
  const viewports = [
    { width: 320, height: 700 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1280, height: 800 },
  ];
  for (const viewport of viewports) {
    test.describe(viewport.width + "×" + viewport.height, () => {
      test.use({ viewport, hasTouch: viewport.width < 1024 });
      for (let offset = 0; offset < tableCards.length; offset += 24) {
        const group = tableCards.slice(offset, offset + 24);
        test("R5-03 / R6-01: rule-card tables keep whole words without horizontal overflow (" + group[0] + "–" + group[group.length - 1] + ")", async ({ page }) => {
          test.setTimeout(120000);
          for (const id of group) {
            await page.goto("/rules/" + id);
            await ready(page);
            await checkRuleTables(page, id, viewport.width < 360);
          }
        });
      }
    });
  }
});

for (const viewport of [
  { width: 1280, height: 800 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
  { width: 320, height: 700 },
]) {
  test.describe("R6 inline glossary links at " + viewport.width, () => {
    test.use({ viewport, hasTouch: viewport.width < 1024 });

    test("R6: inline glossary links keep the height of plain text lines", async ({ page }) => {
      await page.goto("/rules/V2-015");
      await ready(page);
      const result = await page.locator("article table").first().evaluate((table) => {
        const plain = (table as HTMLTableElement).tBodies[0].rows[0].cells[1];
        const textRects = (root: Element) => {
          const rects: DOMRect[] = [];
          const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          for (let node = walker.nextNode(); node; node = walker.nextNode()) {
            if (!node.parentElement?.checkVisibility() || !node.textContent?.trim()) continue;
            for (const match of node.textContent.matchAll(/\S+/g)) {
              const range = document.createRange();
              range.setStart(node, match.index!);
              range.setEnd(node, match.index! + match[0].length);
              rects.push(...[...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0));
            }
          }
          return rects;
        };
        const lines = (root: Element) => {
          const tops: number[] = [];
          for (const rect of textRects(root).sort((a, b) => a.top - b.top)) {
            if (!tops.some((top) => Math.abs(top - rect.top) < 2)) tops.push(rect.top);
          }
          return tops;
        };
        const plainRects = textRects(plain);
        const plainLines = lines(plain);
        const problems: string[] = [];
        const terms = [...table.querySelectorAll<HTMLElement>("[data-inspect-term]")];
        for (const term of terms) {
          const name = term.textContent;
          const cell = term.closest("td")!;
          const cs = getComputedStyle(term);
          const rect = term.getBoundingClientRect();
          if (cs.display !== "inline") problems.push(name + ": display " + cs.display);
          for (const prop of [cs.paddingTop, cs.paddingBottom, cs.marginTop, cs.marginBottom]) {
            if (parseFloat(prop) !== 0) problems.push(name + ": vertical padding or margin " + prop);
          }
          if (cs.lineHeight !== getComputedStyle(plain).lineHeight) {
            problems.push(name + ": line-height " + cs.lineHeight);
          }
          if (Math.abs(rect.height - plainRects[0].height) > 1) {
            problems.push(name + ": height " + rect.height + " vs " + plainRects[0].height);
          }
          const cellText = textRects(cell);
          for (const text of cellText) {
            if (Math.abs(text.height - plainRects[0].height) > 1) {
              problems.push(name + ": text height " + text.height);
            }
          }
          const tops = lines(cell);
          const plainStep = plainLines.length > 1
            ? plainLines[1] - plainLines[0]
            : parseFloat(getComputedStyle(plain).lineHeight);
          for (let i = 1; i < tops.length; i++) {
            if (Math.abs(tops[i] - tops[i - 1] - plainStep) > 1) {
              problems.push(name + ": line spacing " + (tops[i] - tops[i - 1]) + " vs " + plainStep);
            }
          }
          const cellStyle = getComputedStyle(cell);
          const plainStyle = getComputedStyle(plain);
          const first = tops[0] - cell.getBoundingClientRect().top - parseFloat(cellStyle.paddingTop);
          const plainFirst = plainLines[0] - plain.getBoundingClientRect().top - parseFloat(plainStyle.paddingTop);
          if (Math.abs(first - plainFirst) > 1) {
            problems.push(name + ": first line offset " + first + " vs " + plainFirst);
          }
        }
        return { count: terms.length, problems, standalone: table.querySelector("tbody td a")?.hasAttribute("data-inline-link") };
      });
      expect(result.count).toBe(3);
      expect(result.problems).toEqual([]);
      expect(result.standalone).toBe(false);

      const glossary = page.getByRole("article").getByRole("button", { name: "Agile", exact: true });
      await glossary.focus();
      await page.keyboard.press("Enter");
      await expect(page.getByRole("complementary", { name: "Keyword inspector" })).toContainText("Agile");
      await page.keyboard.press("Escape");
      await glossary.focus();
      await page.keyboard.press("Space");
      await expect(page.getByRole("complementary", { name: "Keyword inspector" })).toContainText("Agile");
    });
  });
}

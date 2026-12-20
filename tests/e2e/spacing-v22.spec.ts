import { expect, test, type Locator, type Page } from "@playwright/test";
import { screens } from "./tui";

const routes = [
  ["/login", 440],
  ["/", 640],
  ["/testing", 960],
  ["/battle/setup", 960],
  ["/battle/scratchpad", 1080],
  ["/battle/cheat-sheet", 960],
  ["/rules", 1080],
  ["/rules/V2-570", 1080],
  ["/roster", 1080],
  ["/settlement", 960],
  ["/map", 960],
] as const;

async function visit(page: Page, path: string) {
  // The CRT preference is applied in a client effect after hydration.
  await page.addInitScript(() => localStorage.setItem("settlements.crt.v1", "on"));
  await page.goto(path);
  await expect(page.locator("header button[aria-pressed]")).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("main .tui-pane:visible").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function box(locator: Locator) {
  await expect(locator).toBeVisible();
  return (await locator.boundingBox())!;
}

async function common(page: Page) {
  expect(
    await page.evaluate(() => {
      const root = document.documentElement;
      return root.scrollWidth - root.clientWidth;
    }),
    "Q10 horizontal overflow",
  ).toBeLessThanOrEqual(0);

  const styles = await page.locator(".tui-pane:visible, dialog[open]").evaluateAll((nodes) =>
    nodes.map((node) => {
      const css = getComputedStyle(node);
      return [css.borderRadius, css.boxShadow, css.fontFamily];
    }),
  );
  expect(styles.length).toBeGreaterThan(0);
  for (const style of styles)
    expect(style, "Q15 terminal styling").toEqual([
      "0px",
      "none",
      expect.stringContaining("JetBrains Mono"),
    ]);

  if (page.viewportSize()!.width < 768) {
    const actions = page.locator(
      ".primary:visible, .home nav a:visible, footer button:visible, .stepper button:visible, " +
        ".launch a:visible, dialog button[type=submit]:visible, #flag-note + div button:visible, " +
        "header button[aria-haspopup]:visible, [data-section-flag]:visible, [data-drawer-flag]:visible",
    );
    const small = await actions.evaluateAll((nodes) =>
      nodes
        .filter((node) => {
          const { width, height } = node.getBoundingClientRect();
          return (
            height < 44 ||
            (node.matches("[aria-haspopup],[data-section-flag],[data-drawer-flag]") && width < 44)
          );
        })
        .map((node) => node.outerHTML.slice(0, 100)),
    );
    expect(small, "Q11 touch targets").toEqual([]);
  }
}

async function measure(prose: Locator) {
  const lengths = await prose.evaluateAll((nodes) =>
    nodes.map((node) => {
      const probe = document.createElement("span");
      probe.style.cssText = "position:absolute;visibility:hidden;width:68ch";
      node.append(probe);
      const limit = probe.getBoundingClientRect().width;
      probe.remove();
      return node.getBoundingClientRect().width - limit;
    }),
  );
  expect(lengths.length).toBeGreaterThan(0);
  expect(Math.max(...lengths), "Q12 prose measure").toBeLessThanOrEqual(0.1);
}

async function panes(page: Page, desktop: boolean) {
  const geometry = await page.locator("main .tui-pane:visible").evaluateAll((nodes) =>
    nodes.map((pane, i) => {
      const body = pane.querySelector(":scope > .tui-pane-body")!;
      const cell = body.querySelector(".tui-table tbody tr > :first-child:not([colspan])");
      const walker = document.createTreeWalker(cell ?? body, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let textLeft: number | undefined;
      while (walker.nextNode()) {
        if (!walker.currentNode.textContent?.trim()) continue;
        range.selectNodeContents(walker.currentNode);
        const rect = range.getBoundingClientRect();
        if (rect.width) {
          textLeft = rect.left;
          break;
        }
      }
      const a = pane.getBoundingClientRect();
      const gaps = nodes
        .slice(i + 1)
        .filter((other) => !pane.contains(other))
        .map((other) => {
          const b = other.getBoundingClientRect();
          return Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom);
        });
      return {
        title: pane.querySelector(".tui-pane-title")?.textContent,
        gaps,
        inset: (textLeft ?? NaN) - a.left,
        table: !!cell,
      };
    }),
  );
  for (const { title, gaps, inset, table } of geometry) {
    for (const gap of gaps)
      expect(gap, "Q8 pane gap " + title).toBeGreaterThanOrEqual(desktop ? 16 : 12);
    expect(inset, "Q9 text inset " + title).toBeGreaterThanOrEqual(desktop && !table ? 14 : 12);
  }
}

for (const viewport of screens) {
  const { width, height } = viewport;
  const desktop = width >= 1024;
  test.describe(`v2.2 spacing at ${width}x${height}`, () => {
    test.use({ viewport, serviceWorkers: "block" });
    for (const [path, max] of routes) {
      test(`${path} — ${desktop ? "Q5–Q7" : width === 320 ? "Q2" : "Q1"}, Q8–Q11, Q15`, async ({
        page,
      }) => {
        await visit(page, path);
        await common(page);
        const gutter = desktop ? 32 : width === 320 ? 12 : 16;
        for (const el of await page
          .locator(".tui-pane:visible, .emblem:visible, .home nav:visible")
          .all()) {
          const rect = await box(el);
          expect(Math.min(rect.x, width - rect.x - rect.width)).toBeGreaterThanOrEqual(gutter);
        }
        const wrapper = await box(page.locator("main > :visible").first());
        expect(wrapper.width, "Q5 container").toBe(desktop ? max : width - 2 * gutter);
        expect(Math.abs(wrapper.x + wrapper.width / 2 - width / 2)).toBeLessThanOrEqual(2);
        for (const tag of ["header", "footer"]) {
          const bar = page.locator(tag);
          expect(await box(bar), "Q7 chrome").toMatchObject({ x: 0, width });
          await expect(bar).toHaveCSS("padding-left", wrapper.x + "px");
        }
        await panes(page, desktop);
        const clipped = await page
          .locator(".tui-pane-title:visible")
          .evaluateAll((titles) =>
            titles
              .filter((title) => title.scrollWidth > title.clientWidth)
              .map((title) => title.textContent),
          );
        expect(clipped, "pane titles fit beside their controls").toEqual([]);
        if (desktop && path === "/battle/setup") await measure(page.locator(".step p"));
        if (desktop && path === "/testing") {
          await measure(page.locator(".overview p"));
          const tracks = page.locator(".progress .tui-meter-track");
          await expect(tracks).toHaveCount(3);
          for (const track of await tracks.all())
            expect((await box(track)).width, "Q13 track").toBeLessThanOrEqual(320);
          expect(await box(page.locator(".progress svg"))).toMatchObject({ width: 88, height: 88 });
          const pathBox = await box(page.locator(".path"));
          expect(pathBox.width, "Q13 path").toBeLessThanOrEqual(480);
          const body = await box(page.locator(".tui-pane-body:has(> .path)"));
          expect(pathBox.x + pathBox.width / 2).toBeCloseTo(body.x + body.width / 2, 1);
          for (const connector of await page.locator(".path i").all()) {
            const { width } = await box(connector);
            expect(width).toBeGreaterThanOrEqual(24);
            expect(width).toBeLessThanOrEqual(48);
          }
        }
      });
    }

    for (const [name, max] of [
      ["guide", 720],
      ["feedback", 680],
      ["help", 520],
      ["panes", 520],
      ["flag", 520],
    ] as const) {
      test(`${name} — ${desktop ? "Q4" : "Q3"}, Q10, Q11, Q15`, async ({ page }) => {
        await visit(
          page,
          name === "guide" ? "/testing?guide=1" : name === "flag" ? "/rules/V2-002" : "/testing",
        );
        if (name === "feedback") await page.keyboard.press("f");
        if (name === "help") await page.keyboard.press("?");
        if (name === "panes")
          await page.getByRole("button", { name: desktop ? /1-6 pane/ : "More panes" }).click();
        if (name === "flag") await page.locator("main").getByRole("button", { name: /flag/ }).click();
        const dialog = page.locator("dialog[open]");
        const rect = await box(dialog);
        expect(
          Math.min(rect.x, rect.y, width - rect.x - rect.width, height - rect.y - rect.height),
        ).toBeGreaterThanOrEqual(desktop ? 32 : 16);
        expect(rect.width).toBeLessThanOrEqual(max);
        await expect(dialog.locator(":scope > div")).toHaveCSS("padding", "0px 16px 16px");
        await common(page);
        if (desktop && name === "guide")
          await measure(dialog.locator(".instructions, .instructions li"));
      });
    }
  });
}

for (const path of ["/battle/cheat-sheet", "/roster", "/roster/print"]) {
  test(`Q14 print layout ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await visit(page, path);
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("header")).toBeHidden();
    await expect(page.locator("footer")).toBeHidden();
    for (const selector of ["main", "main > :visible"]) {
      const el = page.locator(selector).first();
      await expect(el).toHaveCSS("max-width", "none");
      expect(await box(el)).toMatchObject({ x: 0, width: 1280 });
    }
    await expect(page.locator("main")).toHaveCSS("padding", "0px");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1280);
    if (path === "/roster/print") {
      const cards = page.locator("article:visible");
      await expect(cards).toHaveCount(12);
      await expect(cards.first()).toHaveCSS("border-left-style", "dashed");
      const first = await box(cards.first());
      expect(first.height).toBeCloseTo((77 * 96) / 25.4, 1);
      expect((await box(cards.nth(1))).x).toBeCloseTo(first.x + first.width, 1);
    } else if (path === "/roster") {
      await expect(page.locator(".tui-table tbody tr")).toHaveCount(6);
      await expect(page.locator(".tui-table")).toBeVisible();
    } else {
      await expect(page.locator(".sheet > .tui-pane-body .on-paper").first()).toBeVisible();
      await expect(page.locator(".topics")).toHaveCSS("column-count", "2");
    }
  });
}

import { test, expect, type Page, type Locator } from "@playwright/test";
import { checkTui, screens } from "./tui";
import { cheatSheet } from "../../src/data/cheatSheet";
import { conditions, initialGame } from "../../src/lib/scratchpad";

async function inspect(page: Page, chip: Locator, flag = false) {
  await chip.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const offsets = () =>
    page
      .locator(".tui-pane-body, .topics > div")
      .evaluateAll((nodes) => [scrollY, ...nodes.map((node) => node.scrollTop)]);
  const before = await offsets();
  const id = await chip.getAttribute("data-inspect-id");
  await chip.click();
  const drawer = page.getByRole("complementary", { name: "Keyword inspector" });
  await expect(drawer).toBeFocused();
  await expect(drawer).toContainText(id!);
  await expect(drawer).toHaveCSS("position", "static");
  await expect(drawer.locator("[data-open-card]")).toHaveAttribute("href", "/rules/" + id);
  await expect(drawer.locator("[data-drawer-flag]")).toBeVisible();
  expect(await drawer.evaluate((node) => node.getBoundingClientRect().bottom)).toBeLessThanOrEqual(
    await page.locator("footer").evaluate((node) => node.getBoundingClientRect().top + 1),
  );
  if (flag) {
    await page.keyboard.press("g");
    await expect(page.getByRole("form", { name: "Flag rule" })).toContainText(id!);
    await expect(page.getByRole("textbox")).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(drawer).toBeFocused();
  }
  await expect(page.locator("dialog")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  await expect(chip).toBeFocused();
  await expect.poll(offsets).toEqual(before);
}

async function paper(page: Page, pages: number) {
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.locator("main")).toHaveCSS("color", "rgb(0, 0, 0)");
  await expect(
    page.locator("nav, header, footer, button, [data-print=hide]").filter({ visible: true }),
  ).toHaveCount(0);
  for (const format of ["Letter", "A4"] as const) {
    const pdf = (await page.pdf({ format, printBackground: true })).toString("latin1");
    expect(pdf.match(/\/Type\s*\/Page\b/g), format).toHaveLength(pages);
    const box = pdf.match(/\/MediaBox\s*\[0 0 ([\d.]+) ([\d.]+)/);
    expect(Math.abs(Number(box?.[1]) - (format === "Letter" ? 612 : 595))).toBeLessThan(2);
  }
  await page.emulateMedia({ media: "screen" });
}

for (const viewport of screens) {
  test.describe(`${viewport.width}px roster and battle`, () => {
    test.use({ viewport });
    const mobile = viewport.width < 768;

    test("roster table, live inspector, nested flag controls and print shortcut", async ({ page }) => {
      await page.goto("/roster");
      const table = page.getByRole("table");
      await expect(table.getByRole("columnheader")).toHaveText(
        mobile
          ? ["fighter", "role", "pts", "mov", "wnd"]
          : [
              "fighter",
              "role",
              "pts",
              "mov",
              "str",
              "dex",
              "agi",
              "nrv",
              "arm",
              "wnd",
              "ord",
              "loadout",
            ],
      );
      await expect(table.getByRole("row")).toHaveCount(7);
      const row = table.locator("[data-selected=true]");
      await expect(row).toHaveCSS("background-color", "rgb(38, 23, 27)");
      await expect(row).toContainText("MARA");
      await expect(page.locator(".tui-meter")).toHaveCount(9);
      for (const id of ["V2-293", "V2-254", "V2-314", "V2-231", "V2-033", "V2-462"])
        await inspect(page, page.locator(`[data-inspect-id="${id}"]`), id === "V2-293");
      for (const [key, name] of [
        ["j", "JUNO"],
        ["ArrowDown", "PIKE"],
        ["k", "JUNO"],
        ["ArrowUp", "MARA"],
      ]) {
        await page.keyboard.press(key);
        await expect(page.locator("main h2")).toContainText(name);
      }
      await table.getByText("REED").click();
      await expect(page.locator("main h2")).toContainText("REED");
      await page.keyboard.press("ArrowRight");
      await expect(page).toHaveURL("/roster?crew=blue");
      await expect(row).toHaveCSS("background-color", "rgb(23, 32, 43)");
      await expect(row).toContainText("INES");
      await page.keyboard.press("p");
      await expect(page).toHaveURL("/roster/print?crew=blue");
      await page.getByRole("link", { name: /back to roster/ }).click();
      await expect(page).toHaveURL("/roster?crew=blue");
      await page.keyboard.press("ArrowLeft");
      await expect(row).toContainText("MARA");
      await page.locator("[data-roster-print]").click();
      await expect(page).toHaveURL("/roster/print");
    });

    test("both crews print with six cut sheets and empty tracks per page", async ({ page }) => {
      await page.goto("/roster/print");
      await expect(page.getByRole("article")).toHaveCount(12);
      await page.evaluate(() => {
        window.print = () => document.body.setAttribute("data-printed", "yes");
      });
      await page.keyboard.press("p");
      await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
      await expect(page.locator("article i")).toHaveCount(86);
      // A4's 190 mm printable width is the tighter of the two paper formats.
      await page.setViewportSize({ width: 718, height: 1047 });
      await page.emulateMedia({ media: "print" });
      const articles = page.getByRole("article");
      await expect(articles.first()).toHaveCSS("border-top-style", "dashed");
      expect(
        await articles.evaluateAll((cards) =>
          cards.every((card) => card.scrollHeight <= card.clientHeight + 1),
        ),
      ).toBe(true);
      await paper(page, 2);
    });

    test("board map, inline marker notes, checklist persistence and mode keys", async ({ page }) => {
      await page.goto("/battle/setup");
      const map = page.locator('img[src="/map.png"]');
      await expect(map).toBeHidden();
      await page.getByRole("button", { name: /show map/ }).click();
      await expect
        .poll(() => map.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBeGreaterThan(0);
      await expect(map).toBeVisible();
      await page.getByRole("button", { name: /hide map/ }).click();
      const markers = page.getByRole("table", { name: "Board markers" });
      await expect(markers.getByRole("row")).toHaveCount(8);
      if (mobile) await markers.getByRole("button", { name: /Roller gate/ }).click();
      await inspect(page, markers.getByRole("button", { name: "V2-181" }), true);
      const boxes = page.getByRole("checkbox");
      await expect(boxes).toHaveCount(7);
      await boxes.first().click();
      await page.keyboard.press("j");
      await page.keyboard.press("Enter");
      await page.reload();
      await expect(boxes.first()).toBeChecked();
      await expect(boxes.nth(1)).toBeChecked();
      await expect(page.locator(".checklist .tui-meter")).toHaveText("2/7 steps");
      await page.emulateMedia({ media: "print" });
      await expect(map).toHaveCSS("filter", "grayscale(1)");
      await expect(page.getByText(/After round 6/)).toBeVisible();
      await page.emulateMedia({ media: "screen" });
      await page.getByRole("button", { name: "[reset]" }).click();
      await expect(page.locator("[aria-checked=true]")).toHaveCount(0);
      await page.keyboard.press("ArrowRight");
      await expect(page).toHaveURL("/battle/scratchpad");
      await page.locator(".modes a").last().click();
      await expect(page).toHaveURL("/battle/cheat-sheet");
      await page.keyboard.press("]");
      await expect(page).toHaveURL("/battle/setup");
    });

    test("battle scores, round, state, pips and conditions survive reload and reset inline", async ({
      page,
    }) => {
      await page.goto("/battle/scratchpad");
      const pad = page.locator(".pad");
      const round = page.locator(".round .tui-meter").first();
      const next = page.getByRole("button", { name: "Increase round" });
      await expect(pad.locator("[data-fighter]")).toHaveCount(12);
      await next.click();
      await expect(round).toHaveText("rnd 02/06");
      await page.getByRole("button", { name: "Decrease round" }).click();
      await page.getByRole("button", { name: "Increase red VP" }).click();
      await page.getByRole("group", { name: "red score" }).getByText(/crate/).click();
      await page.getByRole("group", { name: "Phase" }).getByText(/ACT/).click();
      await page.getByRole("group", { name: "First player" }).getByText("BLUE").click();
      const leaders = ["MARA", "SOL"];
      for (const name of leaders) {
        const row = pad
          .getByRole("row")
          .filter({ has: page.getByText(name, { exact: false }) })
          .first();
        await row.getByRole("button", { name: /ACT/ }).click();
        if (mobile) await row.locator(".compact-stat").first().click();
        const stats = mobile ? row.locator("xpath=..").locator(".phone-stats:visible") : row;
        await stats
          .getByRole("button", { name: /Decrease .* wounds/ })
          .first()
          .click();
        await stats
          .getByRole("button", { name: /Increase .* stress/ })
          .first()
          .click();
        await row.getByText("●OK").click();
        await row.getByText("●PIN").click();
        if (mobile)
          await expect(pad.getByRole("button", { name: name + " cond and details", exact: true })).toHaveAttribute(
            "aria-expanded",
            "true",
          );
        const tracks = page.getByRole("group", { name: name + " conditions and tracks" });
        for (const condition of conditions)
          await tracks.getByText(condition.split(" ")[0], { exact: false }).click();
        await tracks.getByRole("button", { name: "ORD 1 spent" }).click();
      }
      await page.reload();
      await expect(page.locator(".scores .tui-meter").first()).toContainText("01");
      await expect(page.locator(".round [aria-pressed=true]")).toHaveText([
        "●ACT",
        "BLUE",
        "crate: [x]",
      ]);
      const saved = await page.evaluate(() =>
        JSON.parse(localStorage.getItem("settlements.scratchpad.v1")!),
      );
      for (const id of ["R1", "B1"]) {
        expect(saved.fighters[id]).toEqual({
          activated: true,
          wounds: 1,
          stress: 1,
          casualty: "DOWN",
          downRound: 1,
          conditions: [...conditions],
          spent: [true, false],
        });
      }
      await expect(pad.getByText("✗DOWN")).toHaveCount(2);
      await next.click();
      await expect(round).toHaveText("rnd 02/06");
      if (mobile) {
        await expect(pad.locator(".mobile-tracks:visible")).toHaveCount(0);
        for (const name of leaders)
          await pad.getByRole("button", { name: name + " cond and details", exact: true }).click();
      }
      await expect(pad.locator(".tracks:visible [aria-pressed=true]")).toHaveCount(14);
      await expect(pad.getByText("●ACT", { exact: true })).toHaveCount(0);
      await pad.getByText("✗DOWN").first().click();
      await expect(pad.getByText("✗UNCON")).toBeVisible();
      expect(
        await pad
          .locator(".crew .tui-pane-body")
          .evaluateAll((panes) => panes.every((pane) => pane.scrollWidth <= pane.clientWidth)),
      ).toBe(true);
      await pad.getByText("✗UNCON").click();
      await pad.getByRole("button", { name: "PIKE", exact: true }).click();
      if (mobile) await pad.getByRole("button", { name: "PIKE cond and details", exact: true }).click();
      await pad.getByRole("button", { name: "SMOKE 2 spent" }).click();
      await page.keyboard.press("r");
      await expect(pad.locator(".confirm")).toBeVisible();
      await expect(page.locator("dialog")).toHaveCount(0);
      await page.keyboard.press("n");
      await expect(round).toHaveText("rnd 02/06");
      await pad.getByText("[r] reset").click();
      await page.keyboard.press("Escape");
      await expect(pad.getByText("[r] reset")).toBeFocused();
      await page.keyboard.press("r");
      await page.keyboard.press("y");
      await expect(round).toHaveText("rnd 01/06");
      await expect(pad.locator(".tracks [aria-pressed=true]")).toHaveCount(0);
      await expect(pad.locator('[data-state="OK"]')).toHaveCount(12);
      await expect(pad.locator(".crew tr[data-selected] .tui-pip-btn[data-filled=true]")).toHaveCount(14);
      if (mobile)
        await expect(pad.locator(".phone-stats:visible .tui-pip-btn[data-filled=true]")).toHaveCount(3);
    });

    test("sheet references, direct and inspected flags, single-page PDF", async ({ page }) => {
      await page.goto("/battle");
      const tabs = page.getByRole("tablist", { name: "Battle mode" });
      await expect(tabs.getByRole("tab")).toHaveText(["1. setup", "2. tracker", "3. quick ref"]);
      await expect(tabs.getByRole("tab", { selected: true })).toHaveText("1. setup");
      await expect(page.locator(".setup")).toBeVisible();
      await tabs.getByRole("tab", { name: /2\. tracker/ }).click();
      await expect(page.locator(".pad")).toBeVisible();
      await tabs.getByRole("tab", { name: /3\. quick ref/ }).click();
      await expect(page).toHaveURL("/battle/cheat-sheet");
      await page.evaluate(() => {
        window.print = () => document.body.setAttribute("data-printed", "yes");
      });
      await page.getByRole("button", { name: /print 1-page sheet/ }).click();
      await expect(page.locator("body")).toHaveAttribute("data-printed", "yes");
      const topics = page.locator(".topic");
      await expect(topics).toHaveCount(9);
      await expect(topics.locator("[data-section-flag]")).toHaveCount(9);
      const ids = cheatSheet.flatMap((section) => section.ids);
      const refs = topics.locator("[data-inspect-id]");
      expect(
        await refs.evaluateAll((nodes) => nodes.map((n) => n.getAttribute("data-inspect-id")).sort()),
      ).toEqual([...ids].sort());
      for (const id of mobile ? ["V2-139", "V2-090"] : ids)
        await inspect(page, topics.locator(`[data-inspect-id="${id}"]`), id === "V2-139");
      const flag = topics.getByRole("button", { name: "Flag V2-073" });
      await flag.click();
      await expect(page.getByRole("form")).toContainText("V2-073");
      await page.keyboard.press("Escape");
      await expect(flag).toBeFocused();
      await page.route("**/api/rule-flags", (route) =>
        route.fulfill({ status: 201, json: { status: "saved" } }),
      );
      await topics.locator('[data-inspect-id="V2-139"]').click();
      await page.locator("[data-drawer-flag]").click();
      await page.getByRole("textbox").fill("clarify morale");
      const request = page.waitForRequest("**/api/rule-flags");
      await page.getByRole("button", { name: /submit/ }).click();
      expect((await request).postDataJSON()).toMatchObject({
        cardId: "V2-139",
        contextRoute: "/battle/cheat-sheet",
        note: "clarify morale",
      });
      await expect(page.locator("[data-drawer-flag]")).toContainText("● 1");
      await paper(page, 1);
    });

    for (const path of [
      "/roster",
      "/roster/print",
      "/battle",
      "/battle/setup",
      "/battle/scratchpad",
      "/battle/cheat-sheet",
    ]) {
      test(path + " tile geometry and axe", async ({ page }) => {
        const paneGap = viewport.width < 1024 ? 12 : 16;
        await page.goto(path);
        await expect(page.locator("main h1")).toBeVisible();
        await checkTui(page);
        if (!mobile)
          expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(viewport.height);
        if (path === "/roster") {
          const [a, b] = await page
            .locator("main .tui-pane")
            .evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect()));
          expect(b.top - a.bottom).toBe(paneGap);
          if (!mobile) expect(a.height / (a.height + b.height)).toBeCloseTo(0.42);
        } else if (path.startsWith("/battle")) {
          const tiles = page.locator(".crew, .setup > section, .topics > div");
          const rects = await tiles.evaluateAll((nodes) => nodes.map((n) => n.getBoundingClientRect()));
          expect(rects).toHaveLength(path.endsWith("sheet") ? 3 : 2);
          for (const [i, tile] of rects.slice(1).entries()) {
            expect(mobile ? tile.top - rects[i].bottom : tile.left - rects[i].right).toBeCloseTo(paneGap);
          }
          if (mobile && path.endsWith("scratchpad")) {
            for (const crew of ["red", "blue"]) {
              const section = page.locator('.crew[data-crew="' + crew + '"]');
              await section.locator(".cond-toggle").first().click();
            }
            await expect(page.locator(".phone-stats:visible")).toHaveCount(2);
            expect(
              await page
                .locator(".tui-pip-btn:visible")
                .evaluateAll((nodes) => nodes.every((n) => n.clientWidth >= 24 && n.clientHeight >= 36)),
            ).toBe(true);
          }
        }
      });
    }
  });
}

test("corrupt saves are backed up and storage denial leaves controls usable", async ({ page }) => {
  // Let shell telemetry initialize before seeding either store. Otherwise hydration
  // can consume the corrupt save and dismiss its warning on the next navigation.
  await page.goto("/");
  await page.waitForFunction(() => localStorage.getItem("settlements.scratchpad.v1") !== null);
  for (const name of ["setup", "scratchpad"]) {
    await page.evaluate((name) => localStorage.setItem("settlements." + name + ".v1", "{broken"), name);
    await page.goto("/battle/" + name);
    await expect(page.getByText(/corrupt save backed up/)).toBeVisible();
    expect(
      await page.evaluate(
        (name) =>
          Object.entries(localStorage).some(
            ([k, v]) => k.startsWith("settlements." + name + ".corrupt.") && v === "{broken",
          ),
        name,
      ),
    ).toBe(true);
    await page.getByRole("button", { name: /dismiss/ }).click();
    await expect(page.locator(".storage")).toHaveCount(0);
    const restored = await page.evaluate(
      (name) => localStorage.getItem("settlements." + name + ".v1"),
      name,
    );
    expect(JSON.parse(restored!)).toEqual(name === "setup" ? Array(7).fill(false) : initialGame());
  }
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Denied");
      },
    }),
  );
  await page.reload();
  await expect(page.getByText(/storage unavailable · in memory only/)).toBeVisible();
  await page.getByRole("button", { name: "Increase round" }).click();
  await expect(page.locator(".round .tui-meter").first()).toHaveText("rnd 02/06");
});

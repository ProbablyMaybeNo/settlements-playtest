import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page, type Locator } from "@playwright/test";

async function inspect(page: Page, chip: Locator, mobile: boolean) {
  await chip.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const scroll = await page.evaluate(() => scrollY);
  const id = await chip.getAttribute("data-inspect-id");
  await chip.click();
  const dialog = page.locator("dialog[data-inspector]");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(id!);
  await expect(dialog.getByRole("button", { name: /FLAG/ })).toBeVisible();
  expect(await dialog.evaluate((el) => el.matches(":modal"))).toBe(mobile);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(chip).toBeFocused();
  expect(await page.evaluate(() => scrollY)).toBe(scroll);
}

async function paper(page: Page, pages: number) {
  await page.emulateMedia({ media: "print" });
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await expect(page.locator("main")).toHaveCSS("color", "rgb(0, 0, 0)");
  await expect(
    page.locator("nav, header, footer, button, [role=tablist]").filter({ visible: true }),
  ).toHaveCount(0);
  for (const format of ["Letter", "A4"] as const) {
    const pdf = await page.pdf({ format, printBackground: true });
    // Chromium emits one /Type /Page dictionary per physical page (exclude /Pages).
    expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g), format).toHaveLength(pages);
  }
  await page.emulateMedia({ media: "screen" });
}

for (const [name, viewport] of [
  ["desktop", { width: 1280, height: 800 }],
  ["mobile", { width: 390, height: 844 }],
] as const) {
  test.describe(name, () => {
    test.use({ viewport });
    const mobile = name === "mobile";

    test("crew tabs, profile inspection and selected print link", async ({ page }) => {
      await page.goto("/roster");
      const red = page.getByRole("tab", { name: /RED CREW/ });
      const blue = page.getByRole("tab", { name: /BLUE CREW/ });
      await expect(red).toHaveAttribute("aria-selected", "true");
      await expect(page.getByRole("article")).toHaveCount(6);
      await expect(page.getByRole("tabpanel")).toContainText("750 / 750 CR");
      const leader = page.getByRole("article", { name: "MARA" });
      for (const id of ["V2-293", "V2-254", "V2-314", "V2-231", "V2-033", "V2-462"])
        await inspect(page, leader.locator(`[data-inspect-id="${id}"]`), mobile);
      await red.press("ArrowRight");
      await expect(blue).toHaveAttribute("aria-selected", "true");
      await expect(page).toHaveURL("/roster?crew=blue");
      await expect(page.getByRole("article")).toHaveCount(6);
      await expect(page.getByRole("tabpanel")).toContainText("750 / 750 CR");
      await expect(page.getByRole("article", { name: "SOL" })).toBeVisible();
      await page.getByRole("link", { name: /PRINT ROSTER/ }).click();
      await expect(page).toHaveURL("/roster/print?crew=blue");
      await expect(blue).toHaveAttribute("aria-selected", "true");
      await page.getByRole("link", { name: /BACK TO ROSTER/ }).click();
      await red.click();
      await expect(page).toHaveURL("/roster?crew=red");
    });

    test("one physical sheet per crew on both paper sizes", async ({ page }) => {
      await page.goto("/roster/print");
      for (const [label, count] of [
        ["RED CREW", 6],
        ["BLUE CREW", 6],
        ["BOTH CREWS", 12],
      ] as const) {
        const tab = page.getByRole("tab", { name: label });
        await tab.click();
        await expect(tab).toHaveAttribute("aria-selected", "true");
        await expect(page.getByRole("article")).toHaveCount(count);
        await expect(page.locator("article i")).toHaveCount((43 * count) / 6);
        await paper(page, count / 6);
      }
    });

    test("board, marker inspector, checklist and battle navigation", async ({ page }) => {
      await page.goto("/battle/setup");
      await expect(page.locator("nav [aria-current]")).toContainText("BATTLE");
      await expect(page.getByRole("banner")).toContainText("SYS://SETTLEMENTS/BATTLE/SETUP");
      const map = page.locator('img[src="/map.png"]');
      await expect.poll(() => map.evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(0);
      await page.getByRole("button", { name: "Enlarge board map" }).click();
      await expect(page.getByRole("dialog", { name: "BOARD MAP" })).toBeVisible();
      await page.keyboard.press("Escape");
      const markers = page.getByRole("table", { name: "Markers" });
      await expect(markers.getByRole("row")).toHaveCount(8);
      await inspect(page, markers.getByRole("button", { name: "V2-181" }), mobile);
      const boxes = page.getByRole("checkbox");
      await expect(boxes).toHaveCount(7);
      await boxes.first().check();
      await boxes.last().check();
      await page.reload();
      await expect(boxes.first()).toBeChecked();
      await expect(boxes.last()).toBeChecked();
      await expect(page.getByRole("heading", { name: /SETUP 2\/7 DONE/ })).toBeVisible();
      await page.emulateMedia({ media: "print" });
      await expect(page.locator(".step input").first()).toBeHidden();
      await expect(map).toHaveCSS("filter", "grayscale(1)");
      await expect(page.getByText(/After round 6/)).toBeVisible();
      await page.emulateMedia({ media: "screen" });
      await page.getByRole("button", { name: /RESET CHECKLIST/ }).click();
      await expect(page.locator("input:checked")).toHaveCount(0);
      await page.getByRole("tab", { name: /SETUP/ }).press("ArrowRight");
      await expect(page).toHaveURL("/battle/scratchpad");
      await expect(page.getByRole("tab", { name: /SCRATCHPAD/ })).toBeFocused();
    });

    test("scratchpad saves both crews and confirms destructive resets", async ({ page }) => {
      await page.goto("/battle/scratchpad");
      const round = page.getByRole("status", { name: "round" });
      const btn = (name: string | RegExp) => page.getByRole("button", { name, exact: true });
      await expect(page.getByRole("article")).toHaveCount(12);
      await btn("Increase round").click();
      await expect(round).toHaveText("2");
      await btn("Decrease round").click();
      await btn("Increase red VP").click();
      await btn("[ NEXT PHASE ↵ ]").click();
      const rows = ["MARA", "SOL"].map((name) => page.getByRole("article", { name }));
      for (const row of rows) {
        for (const label of [
          / ACT$/,
          /Decrease .* wounds/,
          /Increase .* stress/,
          / ALERT$/,
          / HIDDEN$/,
          / ORD 1$/,
        ])
          await row.getByRole("button", { name: label }).click();
      }
      await page.reload();
      await expect(page.getByRole("status", { name: "red VP" })).toHaveText("1");
      await expect(btn("[ ACTIVATIONS ]")).toHaveAttribute("aria-pressed", "true");
      for (const row of rows) {
        await expect(row.getByRole("status", { name: /wounds/ })).toHaveText("1/2");
        await expect(row.getByRole("status", { name: /stress/ })).toHaveText("1");
        for (const label of [/ ACT$/, / ALERT$/, / HIDDEN$/, / ORD 1$/])
          await expect(row.getByRole("button", { name: label })).toHaveAttribute("aria-pressed", "true");
      }
      await btn("[ NEXT ROUND ]").click();
      await expect(round).toHaveText("2");
      for (const row of rows) {
        for (const label of [/ ACT$/, / ALERT$/])
          await expect(row.getByRole("button", { name: label })).toHaveAttribute("aria-pressed", "false");
        await expect(row.getByRole("button", { name: / HIDDEN$/ })).toHaveAttribute("aria-pressed", "true");
      }
      await btn("[ RESET ]").click();
      await expect(btn("[ CANCEL ]")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(btn("[ RESET ]")).toBeFocused();
      await expect(round).toHaveText("2");
      await btn("[ RESET ]").click();
      await page
        .getByRole("dialog")
        .getByRole("button", { name: /CONFIRM RESET/ })
        .click();
      await expect(round).toHaveText("1");
      await expect(rows[0].getByRole("status", { name: /wounds/ })).toHaveText("2/2");
      await expect(rows[1].getByRole("status", { name: /stress/ })).toHaveText("0");
    });

    test("all nine cheat sections, live references, section flags and PDF", async ({ page }) => {
      await page.goto("/battle/cheat-sheet");
      await expect(page.locator("main section")).toHaveCount(9);
      await expect(page.locator("main [data-inspect-id]")).toHaveCount(27);
      await expect(page.getByRole("button", { name: /FLAG/ })).toHaveCount(9);
      await inspect(page, page.getByRole("button", { name: "V2-139" }), mobile);
      const flag = page.getByRole("region", { name: "Failed Break" }).getByRole("button", { name: /FLAG/ });
      await flag.click();
      await expect(page.getByRole("dialog")).toContainText("V2-139");
      await page.keyboard.press("Escape");
      await expect(flag).toBeFocused();
      await paper(page, 1);
    });

    for (const route of [
      "/roster",
      "/roster/print",
      "/battle/setup",
      "/battle/scratchpad",
      "/battle/cheat-sheet",
    ]) {
      test(route + " terminal geometry and axe", async ({ page }) => {
        await page.goto(route);
        await expect(page.locator("main h1")).toBeVisible();
        expect(
          await page.locator("*:visible").evaluateAll((els) =>
            els.flatMap((el) => {
              const css = getComputedStyle(el);
              return css.borderRadius !== "0px" || css.boxShadow !== "none"
                ? [el.outerHTML.slice(0, 90)]
                : [];
            }),
          ),
        ).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
        if (mobile)
          expect(
            await page
              .locator("main :is(a,button,input):visible")
              .evaluateAll((nodes) =>
                nodes
                  .filter(
                    (n) => n.getBoundingClientRect().width < 44 || n.getBoundingClientRect().height < 44,
                  )
                  .map((n) => n.outerHTML.slice(0, 80)),
              ),
          ).toEqual([]);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
      });
    }
  });
}

test("corrupt saves are backed up and storage denial leaves controls usable", async ({ page }) => {
  await page.goto("/battle/scratchpad");
  await page.evaluate(() => localStorage.setItem("settlements.scratchpad.v1", "{broken"));
  await page.reload();
  await expect(page.getByText(/CORRUPT SAVE BACKED UP/)).toBeVisible();
  expect(
    await page.evaluate(() =>
      Object.entries(localStorage).some(
        ([k, v]) => k.startsWith("settlements.scratchpad.corrupt.") && v === "{broken",
      ),
    ),
  ).toBe(true);
  await page.getByRole("button", { name: /DISMISS/ }).click();
  await expect(page.getByText(/CORRUPT SAVE BACKED UP/)).toHaveCount(0);
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("Denied");
      },
    }),
  );
  await page.reload();
  await expect(page.getByText(/STORAGE UNAVAILABLE — IN-MEMORY ONLY/)).toBeVisible();
  await page.getByRole("button", { name: "Increase round" }).click();
  await expect(page.getByRole("status", { name: "round" })).toHaveText("2");
});

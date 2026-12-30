import { expect, test, type Locator, type Page } from "@playwright/test";

const edges = ["center", "top", "bottom", "left", "right"] as const;
type Edge = typeof edges[number];

async function ready(page: Page) {
  await expect(page.locator("html")).toHaveAttribute("data-shortcuts-ready", "true");
  await page.evaluate(() => document.fonts.ready);
}

async function tapEdge(page: Page, locator: Locator, edge: Edge) {
  await locator.evaluate((el) => el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" }));
  await page.evaluate(() => new Promise<void>((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  ));
  const point = await locator.evaluate((el, edge) => {
    const r = el.getBoundingClientRect();
    const o = el.getAttribute("data-hit-offsets")!.split(",").map(Number);
    const left = r.left + o[0];
    const top = r.top + o[1];
    const right = r.right + o[2];
    const bottom = r.bottom + o[3];
    const x = (left + right) / 2;
    const y = (top + bottom) / 2;
    if (edge === "top") return { x, y: top + 1 };
    if (edge === "bottom") return { x, y: bottom - 1.5 };
    if (edge === "left") return { x: left + 1, y };
    if (edge === "right") return { x: right - 1.5, y };
    return { x, y };
  }, edge);
  await page.touchscreen.tap(point.x, point.y);
  return edge + " at " + point.x.toFixed(1) + "," + point.y.toFixed(1);
}

async function backToBrowse(page: Page) {
  await page.goto("/rules?mode=browse");
  await ready(page);
  await expect(page.getByRole("searchbox", { name: "Search rules and items" })).toBeVisible();
}

for (const [width, height] of [[768, 1024], [390, 844], [320, 700]] as const) {
  test.describe("R4-01 at " + width, () => {
    test.use({ viewport: { width, height }, hasTouch: true });

    test("R4-01: touches on the edges of Rules search and tabs activate only that control", async ({ page }) => {
      await backToBrowse(page);
      const input = page.getByRole("searchbox", { name: "Search rules and items" });
      const tabs = page.getByRole("tablist", { name: "Rules mode" });
      const browse = tabs.getByRole("tab", { name: /browse/ });
      const learn = tabs.getByRole("tab", { name: /learn/ });
      expect((await input.boundingBox())!.height).toBeGreaterThanOrEqual(44);

      const separation = await input.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const o = el.getAttribute("data-hit-offsets")!.split(",").map(Number);
        return [...document.querySelectorAll('[aria-label="Rules mode"] [role="tab"]')].map((tab) => {
          const t = tab.getBoundingClientRect();
          const to = tab.getAttribute("data-hit-offsets")!.split(",").map(Number);
          return (r.top + o[1]) - (t.bottom + to[3]);
        });
      });
      for (const gap of separation) expect(gap).toBeGreaterThanOrEqual(0);

      for (const edge of edges) {
        const label = await tapEdge(page, input, edge);
        await expect(input, label).toBeFocused();
        await expect(page, label).toHaveURL(/\/rules\?mode=browse$/);
        await expect(browse, label).toHaveAttribute("aria-selected", "true");
        await input.blur();
      }

      for (const edge of edges) {
        let label = await tapEdge(page, learn, edge);
        await expect(learn, label).toHaveAttribute("aria-selected", "true");
        await expect(input, label).toHaveCount(0);
        await expect(browse, label).toHaveAttribute("aria-selected", "false");
        label = await tapEdge(page, browse, edge);
        await expect(browse, label).toHaveAttribute("aria-selected", "true");
        await expect(input, label).not.toBeFocused();
      }
    });

    test("R4-01: touches on condition tags and help buttons activate only that control", async ({ page }) => {
      await page.goto("/battle/setup");
      await ready(page);
      await page.getByRole("button", { name: /start battle with selected crews/ }).click();
      await expect(page).toHaveURL(/\/battle\/scratchpad/);
      await expect(page.locator(".pad")).toBeVisible();
      await ready(page);

      if (width < 768) {
        await page.getByRole("button", { name: /cond and details/ }).first().click();
      }
      const tracks = page.locator(".battle .crew .tracks:visible").first();
      const toggles = tracks.locator('button[aria-label^="Toggle "]');
      await expect(toggles.first()).toBeVisible();
      const names = await toggles.evaluateAll((els) =>
        els.map((el) => el.getAttribute("aria-label")!.slice("Toggle ".length)),
      );
      const conditions = () => toggles.evaluateAll((els) => els.map((el) => el.getAttribute("aria-pressed")));
      const initial = await conditions();
      const inspectors = page.locator('.battle [data-inspect-id][aria-expanded="true"]');

      for (let i = 0; i < names.length; i++) {
        const name = names[i];
        const toggle = tracks.getByRole("button", { name: "Toggle " + name, exact: true });
        const help = tracks.getByRole("button", { name: "Inspect " + name, exact: true });
        const t = (await toggle.boundingBox())!;
        const h = (await help.boundingBox())!;
        expect(h.x - (t.x + t.width), name + " visible spacing").toBeGreaterThanOrEqual(4);

        for (const edge of edges) {
          const label = name + " help " + await tapEdge(page, help, edge);
          await expect(help, label).toHaveAttribute("aria-expanded", "true");
          await expect(inspectors, label).toHaveCount(1);
          expect(await conditions(), label).toEqual(initial);
          await page.getByRole("complementary", { name: "Keyword inspector" })
            .getByRole("button", { name: "[esc] close" }).click();
          await expect(help).toHaveAttribute("aria-expanded", "false");
        }
      }

      // Check each edge of the neighbouring condition toggles as well.
      for (const index of [...new Set([0, names.indexOf("REACTED"), names.indexOf("HIDDEN"), names.length - 1])]) {
        const name = names[index];
        const toggle = tracks.getByRole("button", { name: "Toggle " + name, exact: true });
        for (const edge of edges) {
          const label = name + " toggle " + await tapEdge(page, toggle, edge);
          const expected = [...initial];
          expected[index] = initial[index] === "true" ? "false" : "true";
          await expect.poll(conditions, { message: label }).toEqual(expected);
          await expect(inspectors, label).toHaveCount(0);
          // Restore using the control itself so each edge starts from the same state.
          await toggle.evaluate((el: HTMLButtonElement) => el.click());
          await expect.poll(conditions).toEqual(initial);
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
        .toBeLessThanOrEqual(0);
    });
  });
}

async function screen(page: Page) {
  return page.evaluate(() => ({
    url: location.pathname + location.search,
    dialogs: [...document.querySelectorAll("dialog[open]")].length,
    text: document.querySelector("main")?.innerText ?? document.body.innerText,
  }));
}

for (const [width, height] of [[1280, 800], [768, 1024], [390, 844], [320, 700]] as const) {
  test.describe("R4-02 at " + width, () => {
    test.use({ viewport: { width, height } });

    test("R4-02: every Back visibly changes the screen after following a dialog link through setup", async ({ page }) => {
      await page.goto("/");
      await ready(page);
      const visible = async () => JSON.stringify(await screen(page));
      await page.getByRole("link", { name: /Testing/ }).first().click();
      await expect(page).toHaveURL(/\/testing$/);
      await page.getByRole("button", { name: /SETUP TEST BATTLE/ }).first().click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      for (let i = 0; i < 5; i++) await dialog.getByRole("button", { name: /next/ }).click();
      await dialog.getByRole("link", { name: /open battle setup checklist/ }).click();
      await expect(page).toHaveURL(/\/battle\/setup$/);
      await expect(dialog).toHaveCount(0);
      await page.getByRole("button", { name: /start battle with selected crews/ }).click();
      await expect(page).toHaveURL(/\/battle\/scratchpad$/);

      for (const url of [/\/battle\/setup$/, /\/testing$/, /\/\/[^/]+\/$/]) {
        const before = await visible();
        await page.goBack();
        await expect(page).toHaveURL(url);
        await expect(page.locator("dialog[open]")).toHaveCount(0);
        await expect.poll(visible).not.toEqual(before);
      }
      await expect(page).toHaveURL(/\/\/[^/]+\/$/);

      // Another dialog link also returns directly to the page that opened the dialog.
      await page.getByRole("link", { name: /Testing/ }).first().click();
      await expect(page).toHaveURL(/\/testing$/);
      await page.getByRole("button", { name: /SETUP TEST BATTLE/ }).first().click();
      await dialog.getByRole("link", { name: "[open full guide ↗]" }).click();
      await expect(page).toHaveURL(/\/rules\?mode=learn/);
      await page.goBack();
      await expect(page).toHaveURL(/\/testing$/);
      await page.goForward();
      await expect(page).toHaveURL(/\/rules\?mode=learn/);
      await page.goBack();
      await expect(page).toHaveURL(/\/testing$/);
      await page.goBack();
      await expect(page).toHaveURL(/\/\/[^/]+\/$/);
    });
  });
}

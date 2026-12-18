import { test, expect } from "@playwright/test";
import { checkTui, screens } from "./tui";

const paths = ["/", "/rules", "/roster", "/battle", "/battle/cheat-sheet", "/settlement", "/map"];

for (const viewport of screens) {
  test.describe(`${viewport.width}px shell`, () => {
    test.use({ viewport });
    test("tiled intro, accessible status bars and offline panes", async ({ page }) => {
      await page.goto("/");
      const desktop = viewport.width >= 1024;
      const nav = page.getByRole("navigation");
      const bar = page.getByRole("contentinfo");
      await expect(page.locator("main .tui-pane-title")).toHaveText([
        "¹overview",
        "²session & quick-jump",
        "³5-step battle flow",
        "⁴default 750cr crews",
      ]);
      await expect(page.locator("main li")).toHaveCount(5);
      await expect(page.locator("[data-jump]")).toHaveCount(7);
      await expect(nav.locator("a:visible")).toHaveCount(desktop ? 7 : 5);
      await expect(page.getByRole("banner")).toHaveCSS("height", desktop ? "26px" : "36px");
      await expect(bar).toHaveCSS("height", desktop ? "26px" : "36px");
      if (desktop) {
        await expect(page.getByRole("banner")).toContainText(/rules 81\s*items 200/);
        await expect(bar).toContainText("281 cards");
        expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(viewport.height);
      }
      await checkTui(page);
      for (const path of paths.slice(-2)) {
        if (!desktop) await nav.getByRole("button", { name: "More panes" }).click();
        await page.locator(`${desktop ? "nav" : "dialog"} a[href="${path}"]`).click();
        await expect(page).toHaveURL(path);
        await expect(page.getByRole("main")).toContainText("OFFLINE / COMING SOON");
        await expect(page.locator("main a")).toHaveCount(3);
        await checkTui(page);
      }
      await bar.getByRole("button", { name: /help/ }).click();
      await expect(page.getByRole("dialog", { name: "keybind help" })).toBeVisible();
      await page.keyboard.press("?");
      await expect(page.getByRole("dialog")).toHaveCount(0);
    });
  });
}

test("all seven keys, modal focus and suppressed typing", async ({ page }) => {
  await page.goto("/");
  const trigger = page.getByRole("contentinfo").getByRole("button", { name: /help/ });
  await trigger.focus();
  await page.keyboard.press("?");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("dialog").getByRole("button")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  for (const n of [2, 3, 4, 5, 6, 7, 1]) {
    await page.keyboard.press(String(n));
    await expect(page).toHaveURL(paths[n - 1]);
    await expect(page.locator("nav [aria-current]")).toHaveAttribute("href", paths[n - 1]);
  }
  for (const tag of ["input", "textarea", "select", "div"]) {
    await page.evaluate((tag) => {
      const el = document.createElement(tag);
      if (tag === "div") el.contentEditable = "true";
      document.body.append(el);
      el.focus();
    }, tag);
    await page.keyboard.type("2345?/f");
    await page.keyboard.press("F9");
    await expect(page).toHaveURL("/");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});

test("skip link, quick-jump selection, crew links and clickable hints", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  const bar = page.getByRole("contentinfo");
  await bar.getByRole("button", { name: /select/ }).click();
  await expect(page.locator('[data-jump="1"]')).toBeFocused();
  await bar.getByRole("button", { name: /open/ }).click();
  await expect(page).toHaveURL("/roster");
  await bar.getByRole("button", { name: /pane/ }).click();
  await page.getByRole("dialog").getByRole("link", { name: /intro/ }).click();
  await page.getByRole("row", { name: /BLUE Sol/ }).click();
  await expect(page).toHaveURL("/roster?crew=blue");
  await bar.getByRole("button", { name: /print/ }).click();
  await expect(page).toHaveURL("/roster/print?crew=blue");
  await page.keyboard.press("1");
  await page.locator('[data-jump="4"]').click();
  await expect(page.getByRole("dialog")).toContainText("playtest report");
});

test("live round, phase, scores and connectivity", async ({ page, context }) => {
  await page.goto("/");
  const telemetry = page.locator('header a[href="/battle/scratchpad"]');
  await expect(telemetry).toContainText(/rnd 01\s+INIT\s+R:0 B:0\s+● saved/);
  await telemetry.click();
  await page.getByRole("button", { name: "Increase round" }).click();
  await page.getByRole("button", { name: "Increase red VP" }).click();
  await page.getByRole("group", { name: "Phase" }).getByRole("button", { name: /ACT/ }).click();
  await expect(telemetry).toContainText(/rnd 02\s+ACT\s+R:1 B:0/);
  await context.setOffline(true);
  await expect(telemetry).toContainText("◌ local");
  await context.setOffline(false);
  await expect(telemetry).toContainText("● saved");
});

test("404 returns to intro", async ({ page }) => {
  expect((await page.goto("/does-not-exist"))?.status()).toBe(404);
  await page.getByRole("link", { name: /return to intro/ }).click();
  await expect(page).toHaveURL("/");
});

for (const path of [
  "/roster",
  "/roster/print",
  "/battle",
  "/battle/setup",
  "/battle/scratchpad",
  "/battle/cheat-sheet",
]) {
  test(`tiled shell at 320px on ${path}`, async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    await checkTui(page);
  });
}

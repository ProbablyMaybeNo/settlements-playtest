import { test, expect, type Page } from "@playwright/test";
import { screens, checkTui } from "./tui";

async function trap(page: Page) {
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAttribute("aria-modal", "true");
  const first = dialog.getByRole("button").first();
  await first.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(dialog.locator(":focus")).toHaveCount(1);
  await page.keyboard.press("Tab");
  await expect(first).toBeFocused();
}

test("login, signup, offline notice, guest and CRT", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByRole("banner")).toContainText("settlements v0.7");
  await page.getByText("Sign Up", { exact: true }).click();
  await expect(page.getByLabel(/Username/)).toBeVisible();
  await page.getByText("Back to Login").click();
  const password = page.getByLabel("Password", { exact: true });
  await page.getByLabel("Email").fill("playtest@example.invalid");
  await password.fill("12345678");
  await page.getByText("[show]").click();
  await expect(password).toHaveAttribute("type", "text");
  await page.getByText("[hide]").click();
  await expect(password).toHaveAttribute("type", "password");
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    await page.getByRole("button", { name: "> LOGIN >" }).click();
    await expect(page.locator("form").getByRole("alert")).toContainText("Supabase not configured");
  }
  await page.getByText("crt:on").click();
  await page.reload();
  await expect(page.getByText("crt:off")).toBeVisible();
  await page.getByText(/continue as guest →/).click();
  await expect(page).toHaveURL("/");
  expect(await page.evaluate(() => localStorage.getItem("settlements.authMode"))).toBe("guest");
  await page.getByText("crt:off").click();
  await page.reload();
  await expect(page.getByText("crt:on")).toBeVisible();
});
test("menu wraps, opens and exposes decorative numbers only visually", async ({ page, request }) => {
  const redirect = await request.get("/intro", { maxRedirects: 0 });
  expect(redirect.status()).toBe(308);
  expect(redirect.headers().location).toBe("/");
  await page.goto("/");
  // Retry only while hydration leaves the key unhandled, so one move must wrap.
  await expect(async () => {
    await page.keyboard.press("ArrowUp");
    await expect(page.getByRole("navigation", { name: "Main Menu" }).locator(":focus")).toHaveCount(
      1,
      { timeout: 500 },
    );
  }).toPass({ timeout: 5000 });
  await expect(page.getByRole("link", { name: "Map" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("link", { name: "Testing" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("link", { name: "Battle" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/battle");
  await expect(page.locator("header nav a span[aria-hidden=true]")).toHaveText([..."⁰¹²³⁴⁵⁶"]);
  await expect(page.getByRole("heading", { level: 1 })).toHaveAccessibleName("battle");
  await expect(page.locator(".prompt")).toBeVisible();
  await page.keyboard.press("t");
  await expect(page.getByRole("dialog")).toContainText("Step 1 of 5");
  await page.keyboard.press("Escape");
  await page.keyboard.press("m");
  await expect(page).toHaveURL("/");
});
test("quick notes and full reports share the endpoint and update milestones", async ({ page }) => {
  await page.route("**/api/feedback", (r) => r.fulfill({ json: { status: "saved" } }));
  await page.goto("/testing");
  const panel = page.getByRole("dialog");
  await expect(async () => {
    await page.keyboard.press("f");
    await expect(panel).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 5000 });
  await trap(page);
  const quick = panel.getByRole("tab", { name: "Quick Note" });
  await expect(quick).toHaveAttribute("aria-selected", "true");
  await expect(panel.locator("input,select")).toHaveCount(3);
  await quick.press("ArrowRight");
  await expect(panel.getByLabel("Session code")).toBeVisible();
  await panel.getByRole("tab", { name: "Full Battle Report" }).press("ArrowLeft");
  await panel.getByLabel("Summary").fill("Gate question");
  const sent = page.waitForRequest("**/api/feedback");
  await panel.getByText(/submit/).click();
  expect((await sent).postDataJSON().summary).toBe("Gate question");
  await expect(panel).toContainText("saved ✓");
  await page.keyboard.press("Escape");
  await page.reload();
  const report = page.locator(".path button").last();
  await expect(report).toContainText("✓ 3");
  await report.click();
  await expect(panel.getByLabel("Rounds played")).toBeVisible();
});
for (const viewport of screens) {
  test.describe(viewport.width + "px overhaul", () => {
    test.use({ viewport });
    test("walkthrough, progress, playtest path and changelog", async ({ page }) => {
      await page.goto("/testing");
      await expect(page.locator(".overview")).toHaveCSS("border-left", "1px solid rgb(127, 180, 202)", {
        pseudo: "before",
      });
      await expect(page.getByText("What you need to play")).toBeVisible();
      await expect(page.locator("dt")).toHaveCount(6);
      await expect(page.locator(".overview h2")).toHaveText([
        "1. Learn the basics 5 min",
        "2. Play a test battle 60–90 min",
        "3. Record your test 2 min",
      ]);
      for (const route of ["/rules?mode=learn", "/roster", "/battle/setup", "/battle/scratchpad"])
        await expect(page.locator('.overview a[href="' + route + '"]')).toBeVisible();
      await expect(page.getByRole("button", { name: /LOG TEST FEEDBACK/ })).toBeVisible();
      const mobile = viewport.width < 768;
      await expect(page.locator(".project")).toBeVisible({ visible: !mobile });
      if (mobile) await page.setViewportSize({ width: 1280, height: 800 });
      await expect(page.getByRole("img", { name: /battles logged/ })).toBeVisible();
      await expect(page.locator(".tui-meter")).toHaveCount(3);
      await expect(page.locator("time")).toHaveCount(3);
      if (mobile) await page.setViewportSize(viewport);
      await checkTui(page);
      const start = page.getByRole("button", { name: "> START TEST BATTLE >" });
      await start.click();
      const modal = page.getByRole("dialog");
      await trap(page);
      await checkTui(page);
      for (let n = 1; n <= 5; n++) {
        await expect(modal.getByRole("heading", { level: 3 })).toContainText("Step " + n + " of 5");
        for (const route of ["/roster", "/battle/setup", "/battle/scratchpad", "/battle/cheat-sheet"])
          await expect(modal.locator('a[href="' + route + '"]')).toBeVisible();
        if (n < 5) await modal.getByText(/next →/).click();
      }
      await modal.getByText(/← prev/).click();
      await expect(modal).toContainText("End Phase");
      await page.keyboard.press("Escape");
      await expect(start).toBeFocused();
      if (mobile) await page.setViewportSize({ width: 1280, height: 800 });
      await page.getByRole("checkbox").click();
      await page.reload();
      await expect(page.locator(".path button")).toHaveText([
        /✓ 1.*done/,
        /✓ 2.*done/,
        /▸ 3.*in progress/,
      ]);
    });
    test("routes load without console or HTTP errors and meet touch geometry", async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      page.on("response", (r) => {
        if (r.status() >= 400) errors.push(r.url());
      });
      for (const path of [
        "/login",
        "/",
        "/testing",
        "/rules",
        "/rules/V2-570",
        "/roster",
        "/roster/print",
        "/battle",
        "/battle/setup",
        "/battle/scratchpad",
        "/battle/cheat-sheet",
        "/settlement",
        "/map",
      ]) {
        await page.goto(path);
        await page.evaluate(() => document.fonts.ready);
        await expect(page.locator("main section").first()).toBeAttached();
        if (path === "/login") await checkTui(page);
        expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBe(
          viewport.width,
        );
        if (viewport.width < 768) {
          const bad = await page
            .locator(
              "a:visible,button:visible,input:visible,select:visible,textarea:visible,summary:visible",
            )
            .evaluateAll((nodes) =>
              nodes
                .filter((n) => {
                  const { width, height } = n.getBoundingClientRect();
                  return (
                    width < 36 ||
                    height <
                      (n.matches("[data-jump],.primary,.login input,.login button,.tui-pip-btn")
                        ? 44
                        : 36)
                  );
                })
                .map((n) => n.outerHTML.slice(0, 90)),
            );
          expect(bad, path).toEqual([]);
        }
      }
      expect(errors).toEqual([]);
    });
    if (viewport.width < 768)
      test("drill-down restores the filtered list and position", async ({ page }) => {
        await page.goto("/rules?type=items");
        const list = page.getByRole("table", { name: "Rule and item index" });
        const row = page.locator("[data-result]").nth(80);
        await row.scrollIntoViewIfNeeded();
        const offset = () =>
          page
            .locator(".tui-pane-body")
            .first()
            .evaluate((el) => el.scrollTop);
        const before = await offset();
        expect(before).toBeGreaterThan(0);
        for (const esc of [false, true]) {
          await row.click();
          await expect(list).toBeHidden();
          await expect(page.getByRole("article")).toBeVisible();
          if (esc) await page.keyboard.press("Escape");
          else await page.getByText("[← list]").click();
          await expect(list).toBeVisible();
          await expect(page.getByRole("article")).toHaveCount(0);
          await expect(page).toHaveURL("/rules?type=items");
          await expect.poll(offset).toBe(before);
        }
      });
  });
}

test("flag dialog wraps focus, restores the trigger and passes axe", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/rules/V2-002");
  const trigger = page.locator("main").getByRole("button", { name: /flag/ });
  await trigger.click();
  const note = page.getByRole("dialog").getByRole("textbox");
  await expect(note).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(page.getByRole("button", { name: /cancel/ })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(note).toBeFocused();
  await checkTui(page);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
});
test("rules and round changes advance the path, and battle tabs retain keyboard focus", async ({
  page,
}) => {
  await page.goto("/rules");
  await page.getByRole("tab", { name: /browse/ }).click();
  await expect(page.getByRole("searchbox")).toBeVisible();
  await page.keyboard.press("2");
  const setup = page.getByRole("tab", { name: "1. setup" });
  await expect(setup).toHaveAttribute("aria-selected", "true");
  const tab = page.getByRole("tab", { name: /2\. tracker/ });
  await setup.press("ArrowRight");
  await expect(tab).toBeFocused();
  await tab.press("ArrowLeft");
  await expect(setup).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(tab).toBeFocused();
  await page.getByRole("button", { name: "Increase round" }).click();
  await page.keyboard.press("1");
  await expect(page.locator(".path button")).toHaveText([/✓ 1/, /✓ 2/, /▸ 3/]);
  await page.keyboard.press("2");
  await expect(page.locator(".round .tui-meter").first()).toHaveText("rnd 02/06");
  await expect(page.locator(".prompt")).toHaveCount(0);
});

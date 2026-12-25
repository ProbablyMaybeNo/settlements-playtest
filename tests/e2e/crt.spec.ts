import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { screens } from "./tui";

const toggle = (page: Page) => page.getByRole("button", { name: /^crt:\s*(on|off)$/ });

function after(locator: Locator) {
  return locator.evaluate((element) => {
    const css = getComputedStyle(element, "::after");
    return {
      rendered: css.content !== "none" && css.display !== "none",
      background: css.backgroundImage,
      pointerEvents: css.pointerEvents,
      position: css.position,
      shadow: css.boxShadow,
    };
  });
}

async function expectGlass(locator: Locator) {
  const glass = await after(locator);
  expect(glass).toMatchObject({
    rendered: true,
    background: expect.stringContaining("repeating-linear-gradient"),
    pointerEvents: "none",
    position: "fixed",
  });
  expect(glass.background).toContain("radial-gradient");
}

test("CRT defaults on and follows a native modal without blocking clicks", async ({ page }) => {
  await page.goto("/rules?mode=browse");
  await expect(page.locator("main .tui-pane")).toHaveCount(2);
  await expect(page.locator("html")).toHaveAttribute("data-crt", "on");
  await expect(toggle(page)).toHaveText("crt:on");
  await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
  const body = page.locator("body");
  await expectGlass(body);
  await expect(body).not.toHaveCSS("text-shadow", "none");
  expect((await after(page.locator('.tui-pane[data-focused="true"]'))).shadow).toContain("inset");
  expect((await after(page.locator('.tui-pane:not([data-focused="true"])').first())).shadow).toBe("none");

  await page.keyboard.press("?");
  const dialog = page.getByRole("dialog");
  await expectGlass(dialog);
  expect((await after(body)).rendered).toBe(false);
  await dialog.getByRole("button", { name: /close/ }).click();
  await expectGlass(body);
});

test("CRT toggle persists both states across reloads", async ({ page }) => {
  await page.goto("/rules");
  const button = toggle(page);
  await expect(button).toHaveText("crt:on");
  for (const state of ["off", "on"]) {
    await button.click();
    for (const reload of [false, true]) {
      if (reload) await page.reload();
      const enabled = state === "on";
      await expect(page.locator("html")).toHaveAttribute("data-crt", state);
      await expect(button).toHaveText("crt:" + state);
      await expect(button).toHaveAttribute("aria-pressed", String(enabled));
      expect(await page.evaluate(() => localStorage.getItem("settlements.crt.v1"))).toBe(state);
      const body = page.locator("body");
      expect((await after(body)).rendered).toBe(enabled);
      if (enabled) await expect(body).not.toHaveCSS("text-shadow", "none");
      else {
        await expect(body).toHaveCSS("text-shadow", "none");
        await expect(page.locator(".tui-pane-sup").first()).toHaveCSS("text-shadow", "none");
        expect((await after(page.locator('.tui-pane[data-focused="true"]'))).shadow).toBe("none");
      }
    }
  }
});

test("blocked storage leaves the CRT control usable in memory", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Storage blocked", "SecurityError");
      },
    });
  });
  await page.goto("/battle/scratchpad");
  const meter = page.locator(".tui-meter-fill").first();
  await expect(toggle(page)).toHaveText("crt:on");
  await expect(meter).toHaveCSS("filter", /drop-shadow/);
  await toggle(page).click();
  await expect(toggle(page)).toHaveText("crt:off");
  await expect(meter).toHaveCSS("filter", "none");
});

for (const path of ["/battle/cheat-sheet", "/roster/print"]) {
  test(`print suppresses CRT on ${path}`, async ({ page }) => {
    await page.goto(path);
    await expect(toggle(page)).toHaveText("crt:on");
    const title = page.locator(".tui-pane-title").last();
    await title.focus();
    const focused = page.locator('.tui-pane:is([data-focused="true"], :focus-within)').last();
    expect((await after(focused)).shadow).toContain("inset");
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("html")).toHaveAttribute("data-crt", "on");
    await expect(page.getByTitle("CRT effects")).toBeHidden();
    expect((await after(page.locator("body"))).rendered).toBe(false);
    await expect(page.locator("body")).toHaveCSS("text-shadow", "none");
    await expect(title).toHaveCSS("text-shadow", "none");
    await expect(focused).toHaveCSS("box-shadow", "none");
    expect((await after(focused)).shadow).toBe("none");
  });
}

for (const viewport of screens) {
  test(`CRT fits the header at ${viewport.width}px in both states`, async ({ page }) => {
    await page.setViewportSize(viewport);
    const mobile = viewport.width < 768;
    const paths = mobile ? ["/", "/login"] : ["/", "/login", "/rules", "/battle/scratchpad"];
    for (const path of paths) {
      await page.goto(path);
      await page.evaluate(() => document.fonts.ready);
      const button = toggle(page);
      for (const state of ["on", "off"]) {
        await expect(button).toHaveText("crt:" + state);
        await expect(button).toBeInViewport({ ratio: 1 });
        await expect(button).toHaveCSS("height", mobile ? "44px" : "26px");
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBe(0);
        expect(await page.getByRole("banner").evaluate((bar) => bar.scrollWidth - bar.clientWidth), path).toBe(0);
        await button.click();
      }
      await expect(button).toHaveText("crt:on");
    }
  });

  if (viewport.width === 320) continue;
  for (const path of ["/battle/scratchpad", "/rules"]) {
    test(`CRT accessibility on ${path} at ${viewport.width}px`, async ({ page }) => {
      await page.setViewportSize(viewport);
      await page.goto(path);
      await expect(page.locator("html")).toHaveAttribute("data-crt", "on");
      if (viewport.width >= 768) {
        await expect(toggle(page)).toHaveAttribute("aria-pressed", "true");
      }
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.filter((v) => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
    });
  }
}

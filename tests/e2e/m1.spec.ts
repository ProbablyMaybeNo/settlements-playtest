import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const modules = ["INTRO", "RULES", "ROSTER", "BATTLE", "SETTLEMENT", "MAP"];
const counts = "RULES: 81 | ITEMS: 200 | TOTAL: 281";

async function expectModule(page: Page, index: number) {
  const label = modules[index];
  await expect(page).toHaveURL(index ? "/" + label.toLowerCase() : "/");
  await expect(page.getByRole("banner")).toContainText(`SYS://SETTLEMENTS/${label}`);
  await expect(page.getByRole("contentinfo")).toContainText(`MODE: ${label}`);
  const main = page.getByRole("main");
  await expect(main).not.toContainText("ERR 404");
  if (index === 1) await expect(main).toContainText("RULES INDEX");
  if (index === 2 || index === 3) await expect(main).toContainText("MILESTONE 3");
  if (index >= 4) await expect(main).toContainText("OFFLINE / COMING SOON");
}

for (const [name, viewport] of [
  ["desktop", { width: 1280, height: 800 }],
  ["mobile", { width: 390, height: 844 }],
] as const) {
  test.describe(name, () => {
    test.use({ viewport });

    test.beforeEach(async ({ page }) => {
      await page.goto("/");
    });

    test("packet Intro, live counts and terminal geometry", async ({ page }) => {
      await expect(page.getByRole("banner").getByRole("link", { name: "SETTLEMENTS" })).toBeVisible();
      await expect(page.locator("h1")).toContainText("SETTLEMENTS");
      await expect(page.locator("body")).not.toContainText(/placeholder/i);
      await expect(page.getByRole("contentinfo")).toContainText(counts);
      await expect(page.getByRole("heading", { name: /Five pillars/i })).toBeVisible();
      await expect(page.locator("main li h3")).toHaveText([
        "The battlefield is the weapon.",
        "Combat is brutal and consequential.",
        "Civilians, not superheroes.",
        "Scars tell the story.",
        "Simple rules, complex outcomes.",
      ]);
      await expect(page.getByRole("main")).toContainText("Repeat for six rounds.");
      const offenders = await page.locator("*:visible").evaluateAll((elements) =>
        elements.flatMap((element) => {
          const css = getComputedStyle(element);
          return css.borderRadius === "0px" && css.boxShadow === "none"
            ? []
            : [element.outerHTML.slice(0, 100)];
        }),
      );
      expect(offenders).toEqual([]);
    });

    test("navigate every module, including both offline windows", async ({ page }) => {
      const nav = page.getByRole("navigation", { name: "Main modules" });
      if (name === "mobile") await expect(nav.locator("a:visible,button:visible")).toHaveCount(5);
      for (const index of [1, 2, 3, 4, 5, 0]) {
        if (index >= 4 && name === "mobile") {
          await nav.getByRole("button", { name: /MORE/ }).click();
          await page
            .getByRole("dialog")
            .getByRole("link", { name: new RegExp(modules[index]) })
            .click();
        } else {
          await nav.getByRole("link", { name: new RegExp(`F${index + 1} ${modules[index]}`) }).click();
        }
        await expectModule(page, index);
        await expect(page.getByRole("dialog")).toHaveCount(0);
      }
    });

    test("404 returns to Intro", async ({ page }) => {
      const response = await page.goto("/does-not-exist");
      expect(response?.status()).toBe(404);
      await expect(page.locator("h1")).toHaveText("ERR 404 // NODE NOT FOUND");
      await page.getByRole("link", { name: /RETURN TO INTRO/ }).click();
      await expectModule(page, 0);
    });

    test("keyboard navigation and modal focus", async ({ page }) => {
      const trigger = page.getByRole("banner").getByRole("button", { name: /KEYS/ });
      await trigger.focus();
      await page.keyboard.press("?");
      const help = page.getByRole("dialog", { name: "KEYS" });
      await expect(help).toBeVisible();
      await page.keyboard.press("Tab");
      await expect(help.getByRole("button")).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(help).toHaveCount(0);
      await expect(trigger).toBeFocused();
      for (const key of ["2", "3", "4", "5", "6", "1", "F2"]) {
        await page.keyboard.press(key);
        await expectModule(page, Number(key.at(-1)) - 1);
      }
    });

    if (name === "desktop") {
      test("Intro has no serious or critical axe violations", async ({ page }) => {
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
      });
    } else {
      test("MORE opens KEYS, restores focus and responds to Escape", async ({ page }) => {
        const more = page.getByRole("button", { name: /MORE/ });
        await more.click();
        await page.getByRole("dialog").getByRole("button", { name: /KEYS/ }).click();
        await expect(page.getByRole("dialog", { name: "KEYS" })).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(more).toBeFocused();
        await page.keyboard.press("7");
        await expect(page.getByRole("dialog", { name: "MORE" })).toBeVisible();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toHaveCount(0);
      });
    }
  });
}

test("tablet rail and narrow reflow", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/");
  const rail = page.getByRole("navigation");
  await expect(rail).toHaveCSS("width", "72px");
  await rail.getByRole("link", { name: /F5 SETTLEMENT/ }).click();
  await expectModule(page, 4);
  await page.setViewportSize({ width: 320, height: 640 });
  await page
    .getByRole("navigation")
    .getByRole("link", { name: /F1 INTRO/ })
    .click();
  await expectModule(page, 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("skip link, Intro actions and route focus", async ({ page }) => {
  await page.goto("/");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Skip to main content" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("main")).toBeFocused();
  for (const [i, name] of [
    [3, /start your first game/i],
    [2, /see the crews/i],
    [1, /rule index/i],
  ] as const) {
    await page.getByRole("main").getByRole("link", { name }).click();
    await expectModule(page, i);
    await expect(page.locator("h1")).toBeFocused();
    await page.getByRole(i === 1 ? "navigation" : "main").getByRole("link", { name: /Intro/i }).click();
    await expectModule(page, 0);
  }
});

test("connection changes and typing leave the current module intact", async ({ page, context }) => {
  await page.goto("/");
  await context.setOffline(true);
  await expect(page.getByRole("contentinfo")).toContainText("OFFLINE");
  await context.setOffline(false);
  await expect(page.getByRole("contentinfo")).toContainText("ONLINE");
  await page.evaluate(() => document.body.appendChild(document.createElement("input")).focus());
  await page.keyboard.type("2345?");
  await expect(page.locator("input")).toHaveValue("2345?");
  await expectModule(page, 0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

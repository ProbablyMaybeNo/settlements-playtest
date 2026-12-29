import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { setupSteps, setupSummary } from "../../src/data/setupSteps";

const learn = "/rules?mode=learn";
const setup = (page: Page) => page.getByRole("button", { name: "> SETUP TEST BATTLE >" });

async function fits(root: Locator) {
  expect(
    await root.evaluateAll((nodes) =>
      nodes
        .filter((node) => node.scrollWidth > node.clientWidth)
        .map((node) => node.outerHTML.slice(0, 90)),
    ),
  ).toEqual([]);
}

async function touchTargets(root: Locator) {
  expect(
    await root
      .locator("a:visible, button:visible, summary:visible")
      .evaluateAll((items) =>
        items
          .filter((item) => item.getBoundingClientRect().height < 44)
          .map((item) => item.textContent),
      ),
  ).toEqual([]);
}

for (const width of [320, 390, 768, 1024, 1280, 1440]) {
  const mobile = width < 768;
  const height = width === 320 ? 568 : 844;
  for (const crt of mobile ? ["on", "off"] : ["on"]) {
    test(`PRB-01/08 guide layout at ${width}px with CRT ${crt}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.addInitScript((value) => localStorage.setItem("settlements.crt.v1", value), crt);
      await page.goto(learn);
      await expect(page.locator("html")).toHaveAttribute("data-crt", crt);
      const pane = page.locator("main .tui-pane");
      await expect(pane).toHaveCount(1);
      await expect(page.locator("main article, dialog")).toHaveCount(0);
      expect((await pane.boundingBox())!.width).toBeLessThanOrEqual(760);
      await expect(pane.locator("details[open]")).toHaveCount(mobile ? 1 : 6);
      const jumps = pane.getByRole("navigation", { name: "Setup guide steps" });
      await expect(jumps.getByRole("link")).toHaveCount(6);
      await jumps.getByText("[3 Crews]").click();
      await expect(page.locator("#step-3 summary")).toBeFocused();
      await expect(page.locator("#step-3")).toHaveJSProperty("open", true);
      if (mobile) {
        await jumps.getByText("[expand all]").click();
        await expect(pane.locator("details[open]")).toHaveCount(6);
        await touchTargets(pane);
      }
      await fits(page.locator("html, main, .tui-pane-body, main details"));
      if (width >= 1024) {
        await pane.getByRole("tab", { name: /browse/ }).click();
        await expect(pane).toHaveCount(2);
        const left = (await pane.first().boundingBox())!;
        const right = (await pane.last().boundingBox())!;
        expect(left.x + left.width).toBeLessThan(right.x);
      }
      await page.goto("/testing");
      await expect(page.locator("html")).toHaveAttribute("data-crt", crt);
      if (mobile) await touchTargets(page.locator(".overview"));
      await setup(page).click();
      const dialog = page.getByRole("dialog");
      const rect = (await dialog.boundingBox())!;
      expect(
        Math.min(rect.x, rect.y, width - rect.x - rect.width, height - rect.y - rect.height),
      ).toBeGreaterThanOrEqual(16);
      const tabs = dialog.getByRole("tab");
      const columns = width < 360 ? 2 : mobile ? 3 : 6;
      expect(
        await tabs.evaluateAll(
          (items) => new Set(items.map((el) => el.getBoundingClientRect().x)).size,
        ),
      ).toBe(columns);
      const board = tabs.nth(1);
      await board.hover();
      await page.mouse.down();
      await expect(board).toHaveCSS("text-shadow", "none");
      const inverse = await board.evaluate((node) => {
        const sample = document.createElement("span");
        sample.style.backgroundColor = "var(--st-surface-inverse)";
        node.append(sample);
        const color = getComputedStyle(sample).backgroundColor;
        sample.remove();
        return color;
      });
      await expect(board).toHaveCSS("background-color", inverse);
      await page.mouse.up();
      for (const tab of await tabs.all()) {
        await tab.click();
        await fits(
          page.locator(
            "html, dialog, dialog .tui-pane-top, [role=tabpanel]:visible, dialog button",
          ),
        );
        if (mobile) await touchTargets(dialog);
      }
    });
  }
}

test("PRB-02/03 both guides use the same six steps and current rules", async ({ page }) => {
  await page.goto(learn);
  await expect(page.getByRole("heading", { name: setupSummary })).toBeVisible();
  await expect(page.locator("main")).not.toContainText(/\baim\b/i);
  await expect(page.locator("main")).toContainText("d20s and a d6.");
  await expect(page.locator("main")).toContainText("48″ × 48″");
  expect(setupSteps).toHaveLength(6);
  for (const step of setupSteps) {
    const body = page.locator("#step-" + step.stepNumber);
    await expect(body.locator("summary")).toContainText(step.title);
    await expect(body.locator("li")).toHaveText(step.checklist);
    if (step.formula) await expect(body.locator("strong")).toHaveText(step.formula);
  }
  await page.goto("/testing?setup=1");
  await expect(page).toHaveURL("/testing");
  const dialog = page.getByRole("dialog");
  for (const step of setupSteps) {
    const panel = dialog.getByRole("tabpanel");
    await expect(panel.locator("h3")).toContainText(
      `STEP ${step.stepNumber} OF 6 — ${step.title.toUpperCase()}`,
    );
    await expect(panel.locator("li")).toHaveText(step.checklist);
    if (step.formula) await expect(panel.locator("strong")).toHaveText(step.formula);
    await expect(panel).not.toContainText(/\baim\b/i);
    if (step.stepNumber < 6) await dialog.getByText("[next →]").click();
  }
  await expect(dialog.locator("a.primary")).toHaveAttribute("href", "/battle/setup");
  await expect(dialog.getByText("[→ open live scratchpad]")).toHaveAttribute(
    "href",
    "/battle/scratchpad",
  );
});

async function accessible(page: Page) {
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.filter(({ impact }) => impact === "critical" || impact === "serious")).toEqual(
    [],
  );
}

for (const width of [390, 1280]) {
  test(`PRB-04/05/09 accessible guides and quick-reader at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(learn);
    await accessible(page);
    await page.getByText("[5 Round 1]").click();
    const chip = page.getByRole("link", { name: "[V2-017 Tests]" });
    await expect(chip).toHaveAttribute("href", "/rules/V2-017");
    await chip.click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toHaveAccessibleName("V2-017 Ordinary tests and modifiers");
    await expect(dialog.getByText("[↗ open full card]")).toHaveAttribute("href", "/rules/V2-017");
    await accessible(page);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(chip).toBeFocused();
    await page.goto("/testing");
    await expect(page.locator("dialog")).toHaveCount(0);
    await expect(page.locator(".overview .primary")).toHaveText(["> SETUP TEST BATTLE >"]);
    await expect(page.locator(".overview .outline-cta")).toHaveText([
      "> PICK CREWS & PLAY >",
      "> LOG TEST FEEDBACK >",
    ]);
    await accessible(page);
    await setup(page).click();
    await expect(dialog).toHaveAccessibleName("SETUP TEST BATTLE");
    await accessible(page);
  });
}

test("PRB-06/07 keyboard navigation, focus trap and inline excerpts", async ({ page }) => {
  await page.goto("/testing");
  await setup(page).click();
  const dialog = page.getByRole("dialog");
  const tabs = dialog.getByRole("tablist", { name: "Setup steps" }).getByRole("tab");
  const close = dialog.getByText("[esc] close");
  const next = dialog.getByText("[next →]");
  await expect(dialog.locator("h3")).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(tabs.first()).toBeFocused();
  await expect(dialog.getByText("[← prev]")).toBeDisabled();
  await close.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(next).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(tabs.first()).toBeFocused();
  for (const [key, i] of [
    ["ArrowLeft", 5],
    ["ArrowRight", 0],
    ["End", 5],
    ["Home", 0],
    ["ArrowRight", 1],
  ] as const) {
    await page.keyboard.press(key);
    await expect(tabs.nth(i)).toBeFocused();
    await expect(tabs.nth(i)).toHaveAttribute("aria-selected", "true");
    await expect(dialog.getByRole("tabpanel")).toHaveAttribute("aria-labelledby", "setup-tab-" + i);
    if (i === 5) await expect(next).toBeDisabled();
    else await expect(next).toBeEnabled();
  }
  await dialog.getByText("[V2-044 Setup]").click();
  await expect(page.locator("dialog")).toHaveCount(1);
  await expect(dialog.locator("details[open] p")).toBeVisible();
  await expect(dialog.locator("details[open] a")).toHaveAttribute("href", "/rules/V2-044");
  await page.keyboard.press("Escape");
  await expect(setup(page)).toBeFocused();
  await page.goto("/testing?guide=1");
  await expect(dialog).toHaveAccessibleName("HOW A ROUND WORKS");
  await dialog.getByText(/need table setup/).click();
  await expect(dialog).toHaveAccessibleName("SETUP TEST BATTLE");
  await expect(page.locator("dialog")).toHaveCount(1);
});

test("printing a collapsed guide includes every checklist", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(learn);
  await expect(page.locator("main details[open]")).toHaveCount(1);
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("main nav")).toBeHidden();
  await expect(page.locator("main details ul:visible")).toHaveCount(6);
});

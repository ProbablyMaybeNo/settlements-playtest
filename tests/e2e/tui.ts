import { expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

export const screens = [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
  { width: 320, height: 568 },
];

export async function checkTui(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(() => {
      const html = document.documentElement;
      const css = getComputedStyle(html);
      const local = css.getPropertyValue("--jetbrains").trim().replaceAll('"', "");
      return {
        width: html.scrollWidth - innerWidth,
        font:
          !!local &&
          css.fontFamily.includes(local) &&
          !/vt323/i.test(css.fontFamily) &&
          [...document.fonts].some((f) => f.family === local && f.status === "loaded"),
        numbers: css.fontVariantNumeric,
      };
    }),
  ).toEqual({ width: 0, font: true, numbers: "tabular-nums" });
  await expect(page.locator("body")).not.toContainText(/SYS:\/\/|LOCAL_MEM: SYNCED|BOOT_SEQ/);
  await expect(
    page.locator("main nav:not([aria-label='Main Menu']), aside nav, [class*=sidebar]"),
  ).toHaveCount(0);
  expect(
    await page.locator("body, body *:visible").evaluateAll((nodes) => {
      const font = getComputedStyle(document.documentElement).fontFamily;
      return nodes.flatMap((node) => {
        const css = getComputedStyle(node);
        if (
          css.borderRadius !== "0px" ||
          css.boxShadow !== "none" ||
          css.fontFamily !== font ||
          (node.matches(".home-header > pre.home-wordmark")
            ? parseFloat(css.fontSize) !== Math.min(20, Math.max(13, innerWidth / 25))
            : !["13px", "14px"].includes(css.fontSize)) ||
          css.fontVariantNumeric !== "tabular-nums" ||
          (node.matches("header, footer, .tui-pane-top, dialog, .tui-pane-body") &&
            node.scrollWidth > node.clientWidth + 1)
        )
          return [node.outerHTML.slice(0, 120)];
        return [];
      });
    }),
  ).toEqual([]);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations
      .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
      .map((v) => [v.id, v.nodes.slice(0, 3)]),
  ).toEqual([]);
}

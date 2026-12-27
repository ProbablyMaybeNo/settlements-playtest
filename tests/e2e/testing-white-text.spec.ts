import { expect, test, type Page } from "@playwright/test";

// GVMCuE3ybNDE: /testing body copy renders pure white; semantic accents stay.
const WHITE = "rgb(255, 255, 255)";

async function color(page: Page, selector: string) {
  return page.locator(selector).first().evaluate((el) => getComputedStyle(el).color);
}

test("/testing body text is white in both columns with accents preserved", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/testing");

  for (const selector of [
    ".testing .overview p",
    ".testing dd",
    ".testing dd p",
    '.testing .roadmap li[data-status="upcoming"]',
    ".testing .progress .tui-meter > :first-child",
    ".testing .path button:not([aria-current])",
    ".testing .project p",
  ]) {
    expect(await color(page, selector), selector).toBe(WHITE);
  }

  expect(await color(page, ".testing dt")).not.toBe(WHITE);
  expect(await color(page, '.testing .roadmap li[data-status="current"] span')).not.toBe(WHITE);
});

test("/testing print stays black on white", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.emulateMedia({ media: "print" });
  await page.goto("/testing");
  for (const selector of [".testing dd", '.testing .roadmap li[data-status="upcoming"]', ".testing .project p"]) {
    expect(await color(page, selector), selector).toBe("rgb(0, 0, 0)");
  }
});

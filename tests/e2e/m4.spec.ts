import { expect, test, type Page } from "@playwright/test";
import meta from "../../src/data/generated/meta.json";
import { checkTui } from "./tui";

const draftKey = "settlements.playtest.feedback.draft.v1";
const queueKey = "settlements.playtest.feedback.queue.v1";
const saved = { status: 201, json: { id: "receipt", status: "saved" } };
const dialog = (page: Page) => page.getByRole("dialog");
const stored = (page: Page, key: string) =>
  page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? "null"), key);
const send = (page: Page) => dialog(page).getByRole("button", { name: /submit/ });

async function full(page: Page) {
  await dialog(page).getByRole("tab", { name: "Full Battle Report" }).click();
}
async function fill(page: Page) {
  await full(page);
  const panel = dialog(page);
  await panel.getByLabel("Session code").fill("GATE-9");
  await panel.getByLabel("Crew / scenario").fill("RED");
  await panel.getByLabel("Summary").fill("Crate decided the last round");
}

test.use({ viewport: { width: 1280, height: 800 } });

test("entry points, summary validation, draft guard and recovery", async ({ page }) => {
  await page.goto("/");
  const top = page.getByRole("contentinfo").getByRole("button", { name: /feedback/ });
  await top.click();
  const panel = dialog(page);
  await expect(panel).toHaveAccessibleName("feedback ── playtest report");
  await full(page);
  const code = panel.getByLabel("Session code");
  await expect(panel.getByLabel("Crew / scenario")).toHaveAttribute("maxlength", "120");
  await expect(panel.getByLabel("Summary")).toHaveAttribute("maxlength", "240");
  await send(page).click();
  await expect(panel.getByLabel("Summary")).toBeFocused();
  await expect(panel.getByRole("alert")).toContainText("CHECK REQUIRED FIELDS");
  await expect(panel.getByText("[✗] ENTER A SUMMARY", { exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(top).toBeFocused();
  await page.keyboard.press("F9");
  await fill(page);
  await expect
    .poll(() => stored(page, draftKey))
    .toMatchObject({ answers: { code: "GATE-9", crew: "RED" } });
  await page.keyboard.press("Escape");
  await expect(panel.getByRole("button", { name: /KEEP EDITING/ })).toBeFocused();
  await panel.getByRole("button", { name: /KEEP EDITING/ }).click();
  await expect(code).toHaveValue("GATE-9");
  await page.reload();
  await top.click();
  await expect(panel).toContainText("DRAFT RESTORED");
  await expect(code).toHaveValue("GATE-9");
  await panel.getByRole("button", { name: /esc/ }).click();
  await expect(panel.getByRole("button", { name: /KEEP EDITING/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await page.mouse.click(8, 8);
  await panel.getByRole("button", { name: "[ DISCARD ]", exact: true }).click();
  await expect(panel).toHaveCount(0);
  expect(await stored(page, draftKey)).toBeNull();
  await page.keyboard.press("f");
  await full(page);
  await expect(code).toHaveValue("");
});

test("session flags, scratchpad, answers and report reach the receipt", async ({ page }) => {
  let payload;
  await page.route("**/api/rule-flags", (route) => route.fulfill(saved));
  await page.route("**/api/feedback", async (route) => {
    payload = route.request().postDataJSON();
    await route.fulfill(saved);
  });
  await page.goto("/rules/V2-570");
  await page.getByRole("main").getByRole("button", { name: /flag/ }).click();
  await page.getByRole("button", { name: /submit/ }).click();
  await expect(page.getByRole("main")).toContainText("flag ● 1");
  await page.evaluate(() => {
    const key = "settlements.scratchpad.v1";
    const game = JSON.parse(localStorage.getItem(key)!);
    localStorage.setItem(key, JSON.stringify({ ...game, round: 4 }));
  });
  await page.goto("/map");
  await page
    .getByRole("contentinfo")
    .getByRole("button", { name: /feedback/ })
    .click();
  const panel = dialog(page);
  await full(page);
  await expect(panel.getByLabel("Rounds played")).toHaveValue("4");
  await expect(panel).toContainText("V2-570 Claymore");
  await fill(page);
  await panel.getByRole("button", { name: "Scenario", exact: true }).click();
  await panel
    .getByRole("group", { name: "Would play again" })
    .getByRole("button", { name: "5" })
    .click();
  await panel.getByText("balance notes").click();
  await panel.getByLabel("Too weak").fill("Armour");
  await panel.getByText("packet questions (10)").click();
  await panel.getByLabel(/3. The moment/).fill("A last-second revive");
  await expect(panel).toContainText("answered 3/17");
  await panel.getByText(/battle report/).click();
  await panel.getByLabel("Round 6 Red VP").fill("3");
  await panel.getByLabel("Round 6 What happened").fill("Crate secured");
  await expect(panel).toContainText("TOTALS · RED 3 VP");
  await send(page).click();
  await expect(panel).toContainText("● saved");
  await expect(panel).toContainText("SESSION GATE-9 CREW RED");
  await expect(panel).toContainText("FLAGS INCLUDED 1");
  expect(payload).toMatchObject({
    rating: 5,
    crewOrScenario: "RED",
    category: "Scenario",
    contextRoute: "/map",
    clientSessionId: await page.evaluate(() => localStorage.getItem("settlements.playtest.session.v1")),
    details: expect.stringContaining("Crate secured"),
  });
  expect(await stored(page, draftKey)).toBeNull();
  await panel.getByRole("button", { name: /SEND ANOTHER/ }).click();
  await expect(panel.getByLabel("Session code")).toHaveValue("");
  await expect(panel).toContainText("answered 0/17");
});

for (const mode of ["502", "offline", "footer"] as const) {
  test(`${mode} queues once and recovers via retry or reconnect`, async ({ page, context }) => {
    let fail = true;
    let requests = 0;
    await page.route("**/api/feedback", (route) => {
      requests++;
      return route.fulfill(fail ? { status: 502, json: { error: "Unavailable" } } : saved);
    });
    await page.goto("/roster");
    await page
      .getByRole("contentinfo")
      .getByRole("button", { name: /feedback/ })
      .click();
    await fill(page);
    if (mode === "offline") await context.setOffline(true);
    await send(page).click();
    const panel = dialog(page);
    await expect(panel.getByRole("alert")).toContainText("◌ queued offline");
    await expect(panel.getByLabel("Session code")).toHaveValue("GATE-9");
    expect(await stored(page, queueKey)).toHaveLength(1);
    expect(await stored(page, draftKey)).toBeTruthy();
    fail = false;
    if (mode === "footer") {
      await page.keyboard.press("Escape");
      await panel.getByRole("button", { name: "[ DISCARD ]", exact: true }).click();
      const status = page.getByRole("contentinfo");
      await expect(status).toContainText("◌ 1 retry");
      await status.getByRole("button", { name: /retry/i }).click();
      await expect(status).not.toContainText("retry");
    } else {
      if (mode === "offline") await context.setOffline(false);
      else await panel.getByRole("button", { name: /retry/i }).click();
      await expect(panel).toContainText("● saved");
    }
    expect(await stored(page, queueKey)).toEqual([]);
    expect(await stored(page, draftKey)).toBeNull();
    expect(requests).toBe(mode === "offline" ? 1 : 2);
  });
}

for (const [width, height] of [
  [1280, 800],
  [390, 844],
  [320, 568],
]) {
  test(`feedback reflows with accessible terminal controls at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/battle/setup");
    await page
      .getByRole("contentinfo")
      .getByRole("button", { name: /feedback/ })
      .click();
    const panel = dialog(page);
    await full(page);
    await expect(panel).toHaveCSS("border-left-width", "0px");
    await expect(panel.locator(":scope > div")).toHaveCSS("border-left", "1px solid rgb(228, 104, 118)", {
      pseudo: "before",
    });
    await expect(panel).toHaveCSS("max-width", "680px");
    await panel.getByText(/packet questions/).click();
    await panel.getByText(/balance notes/).click();
    await panel.getByText(/battle report/).click();
    await checkTui(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const problems = await panel.locator("*:visible").evaluateAll((nodes) => {
      // Transparent touch extensions may add a few pixels without moving visible content.
      // Measure the same nodes with those horizontal extensions removed to retain the content check.
      const styles: CSSStyleDeclaration[] = [];
      const visit = (rules: CSSRuleList) => {
        for (const rule of Array.from(rules)) {
          if (rule instanceof CSSStyleRule) {
            if (
              rule.selectorText.includes("button:not([data-inspect-id])") &&
              rule.style.minWidth === "44px"
            ) styles.push(rule.style);
          } else if ("cssRules" in rule) {
            visit((rule as CSSGroupingRule).cssRules);
          }
        }
      };
      for (const sheet of Array.from(document.styleSheets)) visit(sheet.cssRules);
      const expandedHitAreas = new Set<Element>();
      if (styles.length) {
        for (const style of styles) style.setProperty("min-width", "0px");
        try {
          for (const node of nodes) {
            if (!node.clientWidth || node.scrollWidth <= node.clientWidth + 1) expandedHitAreas.add(node);
          }
        } finally {
          for (const style of styles) style.setProperty("min-width", "44px");
        }
      }
      return nodes.flatMap((node) => {
        const css = getComputedStyle(node);
        const rect = node.getBoundingClientRect();
        if (
          css.borderRadius !== "0px" ||
          css.boxShadow !== "none" ||
          css.animationName !== "none" ||
          css.transitionDuration !== "0s" ||
          (node.clientWidth && node.scrollWidth > node.clientWidth + 1 && !expandedHitAreas.has(node)) ||
          (node.matches(".tui-pip-btn") &&
            (rect.width < 24 || rect.height < (innerWidth < 768 ? 36 : 24)))
        ) {
          return [node.outerHTML.slice(0, 140)];
        }
        return [];
      });
    });
    expect(problems).toEqual([]);
  });
}

test("offline core routes hydrate at 320px and leave APIs outside the cache", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  for (const route of [
    "/",
    "/roster",
    "/roster/print",
    "/battle",
    "/battle/setup",
    "/battle/scratchpad",
    "/battle/cheat-sheet",
    "/settlement",
    "/map",
    "/rules",
  ]) {
    const response = await page.goto(route);
    expect(response?.fromServiceWorker()).toBe(true);
    await expect(page.getByRole("banner")).toContainText("◌ local");
    expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBe(320);
    await page
      .getByRole("contentinfo")
      .getByRole("button", { name: /feedback/ })
      .click();
    await expect(dialog(page)).toHaveAccessibleName("feedback ── playtest report");
    await page.keyboard.press("Escape");
  }
  await expect(page.getByRole("tab", { selected: true })).toHaveText(/learn/);
  await page.getByRole("tab", { name: /browse/ }).click();
  await expect(page.locator("[data-result]")).toHaveCount(meta.totalCount);
  await page.getByRole("searchbox").focus();
  await page.keyboard.press("F9");
  await page.keyboard.press("9");
  await expect(page.getByRole("searchbox")).toHaveValue("9");
  await expect(dialog(page)).toHaveCount(0);
  expect(
    await page.evaluate(async () => {
      const cache = await caches.open("settlements-playtest-v0.7");
      return (await cache.keys()).some((request) => new URL(request.url).pathname.startsWith("/api/"));
    }),
  ).toBe(false);
  expect(
    await page.evaluate(async () => {
      const cache = await caches.open("settlements-playtest-v0.7");
      const cached = await Promise.all(
        ["/settlements-terminal-menu.webp", "/settlements-terminal-login.webp"].map(async (path) =>
          Boolean(await cache.match(path)),
        ),
      );
      return cached;
    }),
  ).toEqual([true, true]);
});

test("pending and rejected requests keep the sheet, blocked storage never promises a saved copy", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("disabled");
      },
    });
  });
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let reject = true;
  await page.route("**/api/feedback", async (route) => {
    await pending;
    await route.fulfill({ status: reject ? 400 : 503, json: { error: "Failed" } });
  });
  await page.goto("/?feedback=1");
  await fill(page);
  await send(page).click();
  await expect(dialog(page).getByRole("button", { name: /SENDING/ })).toBeDisabled();
  release();
  await expect(dialog(page)).toContainText("FEEDBACK REJECTED");
  await expect(dialog(page).getByLabel("Session code")).toHaveValue("GATE-9");
  reject = false;
  await send(page).click();
  await expect(dialog(page)).toContainText("COULD NOT SEND OR QUEUE");
  await expect(dialog(page)).not.toContainText("YOUR ANSWERS ARE SAVED");
});

import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const draftKey = "settlements.playtest.feedback.draft.v1";
const queueKey = "settlements.playtest.feedback.queue.v1";
const saved = { status: 201, json: { id: "receipt", status: "saved" } };
const dialog = (page: Page) => page.getByRole("dialog");
const stored = (page: Page, key: string) =>
  page.evaluate((name) => JSON.parse(localStorage.getItem(name) ?? "null"), key);
const send = (page: Page) => dialog(page).getByRole("button", { name: /SEND FEEDBACK/ });

async function fill(page: Page) {
  const panel = dialog(page);
  await panel.getByLabel("Session code").fill("GATE-9");
  await panel.getByRole("radiogroup", { name: "Crew" }).getByLabel("RED").check();
  await panel.getByLabel("Summary").fill("Crate decided the last round");
}

test.use({ viewport: { width: 1280, height: 800 } });

test("entry points, blur and submit validation, draft guard and recovery", async ({ page }) => {
  await page.goto("/");
  const top = page.getByRole("banner").getByRole("button", { name: "[F9 FEEDBACK]" });
  await top.click();
  const panel = dialog(page);
  await expect(panel).toHaveAccessibleName("FEEDBACK");
  const code = panel.getByLabel("Session code");
  await code.focus();
  await code.press("Tab");
  await expect(panel.getByText("[✗] ENTER A SESSION CODE", { exact: true })).toBeVisible();
  await send(page).click();
  await expect(code).toBeFocused();
  await expect(panel.getByRole("alert")).toContainText("CHECK REQUIRED FIELDS");
  await expect(panel.getByText("[✗] CHOOSE YOUR CREW", { exact: true })).toBeVisible();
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
  await page
    .getByRole("navigation")
    .getByRole("button", { name: /FEEDBACK/ })
    .click();
  await expect(panel).toContainText("DRAFT RESTORED");
  await expect(code).toHaveValue("GATE-9");
  await panel.getByRole("button", { name: /ESC/ }).click();
  await expect(panel.getByRole("button", { name: /KEEP EDITING/ })).toBeFocused();
  await page.keyboard.press("Escape");
  await page.mouse.click(8, 8);
  await panel.getByRole("button", { name: "[ DISCARD ]", exact: true }).click();
  await expect(panel).toHaveCount(0);
  expect(await stored(page, draftKey)).toBeNull();
  await page.keyboard.press("9");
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
  await page.getByRole("article").getByRole("button", { name: /FLAG/ }).click();
  await page.getByRole("button", { name: /SEND FLAG/ }).click();
  await expect(page.getByRole("article")).toContainText("FLAGGED");
  await page.evaluate(() => localStorage.setItem("settlements.scratchpad.v1", '{"round":4}'));
  await page.goto("/map");
  await page.getByText("[F9 FEEDBACK]", { exact: true }).click();
  const panel = dialog(page);
  await expect(panel.getByRole("group", { name: "Rounds played" })).toContainText("04");
  await expect(panel).toContainText("V2-570 Claymore");
  await fill(page);
  await panel.getByRole("radiogroup", { name: "Would play again" }).getByLabel("5").check();
  await panel.getByLabel(/3. The moment/).fill("A last-second revive");
  await expect(panel).toContainText("ANSWERED 3/17");
  await panel.getByRole("button", { name: /BATTLE REPORT/ }).click();
  await panel.getByLabel("Round 6 Red VP").fill("3");
  await panel.getByLabel("Round 6 What happened").fill("Crate secured");
  await expect(panel).toContainText("TOTALS · RED 3 VP");
  await send(page).click();
  await expect(panel).toHaveAccessibleName("FEEDBACK RECEIVED");
  await expect(panel).toContainText("SESSION GATE-9 CREW RED");
  await expect(panel).toContainText("FLAGS INCLUDED 1");
  expect(payload).toMatchObject({
    rating: 5,
    crewOrScenario: "RED",
    category: "Balance",
    contextRoute: "/map",
    clientSessionId: await page.evaluate(() => localStorage.getItem("settlements.playtest.session.v1")),
    details: expect.stringContaining("Crate secured"),
  });
  expect(await stored(page, draftKey)).toBeNull();
  await panel.getByRole("button", { name: /SEND ANOTHER/ }).click();
  await expect(panel.getByLabel("Session code")).toHaveValue("");
  await expect(panel).toContainText("ANSWERED 0/17");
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
    await page.getByText("[F9 FEEDBACK]", { exact: true }).click();
    await fill(page);
    if (mode === "offline") await context.setOffline(true);
    await send(page).click();
    const panel = dialog(page);
    await expect(panel.getByRole("alert")).toContainText("COULD NOT SEND. YOUR ANSWERS ARE SAVED.");
    await expect(panel.getByLabel("Session code")).toHaveValue("GATE-9");
    expect(await stored(page, queueKey)).toHaveLength(1);
    expect(await stored(page, draftKey)).toBeTruthy();
    fail = false;
    if (mode === "footer") {
      await page.keyboard.press("Escape");
      await panel.getByRole("button", { name: "[ DISCARD ]", exact: true }).click();
      const status = page.getByRole("contentinfo");
      await expect(status).toContainText("FEEDBACK: 1 QUEUED");
      await status.getByRole("button", { name: /RETRY/ }).click();
      await expect(status).not.toContainText("QUEUED");
    } else {
      if (mode === "offline") await context.setOffline(false);
      else await panel.getByRole("button", { name: /RETRY/ }).click();
      await expect(panel).toHaveAccessibleName("FEEDBACK RECEIVED");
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
    if (width === 390) {
      await page.getByRole("button", { name: /MORE/ }).click();
      await dialog(page)
        .getByRole("button", { name: /FEEDBACK/ })
        .click();
    } else await page.getByText("[F9 FEEDBACK]", { exact: true }).click();
    const panel = dialog(page);
    await expect(panel).toHaveCSS("border-style", "double");
    await panel.getByRole("button", { name: /BATTLE REPORT/ }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    const problems = await panel.locator("*:visible").evaluateAll((nodes) =>
      nodes.flatMap((node) => {
        const css = getComputedStyle(node);
        const rect = node.getBoundingClientRect();
        if (
          css.borderRadius !== "0px" ||
          css.boxShadow !== "none" ||
          css.animationName !== "none" ||
          css.transitionDuration !== "0s" ||
          (node.clientWidth && node.scrollWidth > node.clientWidth + 1) ||
          (node.matches("input, button, textarea, select") && (rect.width < 44 || rect.height < 44))
        ) {
          return [node.outerHTML.slice(0, 140)];
        }
        return [];
      }),
    );
    expect(problems).toEqual([]);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.filter((v) => v.impact === "critical" || v.impact === "serious")).toEqual([]);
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
    await expect(page.getByRole("contentinfo")).toContainText("[!] OFFLINE");
    expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBe(320);
    await page.getByText("[F9 FEEDBACK]", { exact: true }).click();
    await expect(dialog(page)).toHaveAccessibleName("FEEDBACK");
    await page.keyboard.press("Escape");
  }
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

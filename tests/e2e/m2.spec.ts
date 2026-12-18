import { expect, test, type Page } from "@playwright/test";
import { checkTui, screens } from "./tui";

const queueKey = "settlements.playtest.flags.queue.v1";
const getQueue = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "[]"), queueKey);
const saved = { status: 201, json: { id: "test-id", status: "saved" } };

for (const viewport of screens) {
  test.describe(`${viewport.width}px rules`, () => {
    test.use({ viewport });

    test("live search, scopes, grouped rows, history and empty state", async ({ page }) => {
      await page.goto("/");
      await page
        .getByRole("contentinfo")
        .getByRole("button", { name: /filter/ })
        .click();
      const search = page.getByRole("searchbox", { name: "Search rules and items" });
      await expect(search).toBeFocused();
      const rows = page.locator("[data-result]");
      await expect(rows).toHaveCount(281);
      await search.pressSequentially("stress");
      await expect(search).toHaveValue("stress");
      await expect(page).toHaveURL(/q=stress/);
      await expect(rows.first()).toHaveAttribute("data-result", "V2-139");
      await search.fill("zzzzzzzzzzz");
      await expect(page.getByText(/No match for/)).toBeVisible();
      await page.getByRole("button", { name: /show all/ }).click();
      await page.getByRole("button", { name: "items", exact: true }).click();
      await expect(rows).toHaveCount(200);
      await page.goBack();
      await expect(rows).toHaveCount(281);
      await page.goForward();
      await expect(rows).toHaveCount(200);
      await page.keyboard.press("[");
      await expect(rows).toHaveCount(81);
      await page.keyboard.press("]");
      await expect(rows).toHaveCount(200);
      await page.keyboard.press("ArrowRight");
      await expect(rows).toHaveCount(281);
      const group = page.getByRole("button", { name: /Core Mechanics/ });
      await group.click();
      await expect(group).toHaveAttribute("aria-expanded", "false");
      await expect(page.getByText("277/281 shown")).toBeVisible();
      await group.click();
      await expect(rows).toHaveCount(281);
      await page.keyboard.press("/");
      await expect(search).toBeFocused();
      await search.fill("V2-316");
      await expect(rows).toHaveCount(1);
      await expect(rows.first()).toContainText("Mark Target");
      await search.press("Escape");
      await expect(search).toHaveValue("");
      await search.press("Escape");
      await expect(search).not.toBeFocused();
    });

    test("keyboard selection, reader focus and clickable flag hint", async ({ page }) => {
      await page.goto("/rules");
      const current = page.locator('tr[data-selected="true"]');
      await expect(current).toContainText("V2-002");
      for (const [key, id] of [
        ["ArrowDown", "V2-015"],
        ["j", "V2-017"],
        ["k", "V2-015"],
        ["ArrowUp", "V2-002"],
      ]) {
        await page.keyboard.press(key);
        await expect(current).toContainText("▸" + id);
        await expect(current).toHaveCSS("background-color", "rgb(38, 23, 27)");
        await expect(page.locator("main h2").first()).toContainText(id);
      }
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL("/rules/V2-002");
      await expect(page.locator("main section").last()).toBeFocused();
      await page.keyboard.press("g");
      const note = page.getByLabel(/optional note/);
      await expect(note).toBeFocused();
      await note.fill("f9/123?g");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await note.press("Escape");
      await expect(note).toHaveCount(0);
      await page.getByRole("contentinfo").getByRole("button", { name: /flag/ }).click();
      await expect(note).toHaveAttribute("maxlength", "500");
      await page.getByRole("button", { name: /cancel/ }).click();
      await expect(note).toHaveCount(0);
    });

    test("deep links, item profile, copy and pinned keyword inspection", async ({ page, context }) => {
      await page.goto("/rules?q=V2-591");
      await expect(page.getByRole("article")).toContainText("Deferred");
      await page.goto("/rules?q=V2-57&type=items&cat=Weapon");
      await page.locator('[data-result="V2-570"]').click();
      await expect(page).toHaveURL(/\/rules\/V2-570\?q=V2-57&type=items&cat=Weapon/);
      await expect(page.getByRole("article")).toContainText("price provisional");
      await expect(page.getByRole("row", { name: "Damage 6" })).toBeVisible();
      const chip = page.locator('[data-inspect-term="Heavy"]');
      await chip.evaluate((el) => el.scrollIntoView({ block: "center" }));
      const y = await page.evaluate(() => scrollY);
      await chip.click();
      const inspector = page.getByRole("complementary", { name: "Keyword inspector" });
      await expect(inspector).toContainText("Heavy (V2-456)");
      await expect(page.getByRole("dialog")).toHaveCount(0);
      await expect(inspector.getByRole("link")).toHaveAttribute("href", /\/rules\/V2-456/);
      await page.keyboard.press("Escape");
      await expect(inspector).toHaveCount(0);
      await expect(chip).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(y);
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.getByRole("button", { name: /COPY LINK/i }).click();
      await expect(page.getByRole("button", { name: /COPIED/i })).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        new URL("/rules/V2-570", page.url()).href,
      );
      await page.getByRole("link", { name: "[index]" }).click();
      await expect(page.getByRole("searchbox")).toHaveValue("V2-57");
    });

    for (const path of ["/rules", "/rules/V2-570"]) {
      test(`${path} geometry and accessibility`, async ({ page }) => {
        await page.goto(path);
        await expect(page.getByRole("article")).toBeVisible();
        await expect(page.locator(".tui-pane-title").first()).toHaveText("²rules");
        await expect(page.locator("thead").first().locator("th:visible")).toHaveCount(
          viewport.width < 768 ? 3 : 4,
        );
        if (path.endsWith("570")) {
          await expect(page.locator('[aria-current="true"]')).toHaveText("Claymore");
          await expect(page.locator("main section").last()).toHaveAttribute("data-focused", "true");
        }
        await checkTui(page);
      });
    }
  });
}

test("save, queue on 503, retry and automatically drain on reconnect", async ({ page, context }) => {
  const sent: Record<string, unknown>[] = [];
  let fail = false;
  await page.route("**/api/rule-flags", async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill(fail ? { status: 503, json: { error: "Unavailable" } } : saved);
  });
  await page.goto("/rules/V2-570");
  const flag = page.getByRole("main").getByRole("button", { name: /flag/ });
  const status = page.getByRole("contentinfo");
  const send = page.getByRole("button", { name: /submit/ });
  await flag.click();
  const note = page.getByLabel(/optional note/);
  await note.fill("Why?");
  await expect(page.getByText("4/500")).toBeVisible();
  await note.press("Enter");
  await expect(flag).toHaveText("[g] flag ● 1");
  await expect(status).toContainText("FLAG SAVED");
  const session = await page.evaluate(() => localStorage.getItem("settlements.playtest.session.v1"));
  expect(session).toBeTruthy();
  expect(sent[0]).toEqual({
    cardId: "V2-570",
    cardTitle: "Claymore",
    note: "Why?",
    contextRoute: "/rules/V2-570",
    clientSessionId: session,
    appVersion: "0.1.0",
    isQaTest: false,
  });
  fail = true;
  await flag.click();
  await send.click();
  await expect(flag).toContainText("queued");
  await expect(status).toContainText("◌ 1 retry");
  expect(await getQueue(page)).toEqual([sent[1]]);
  fail = false;
  await status.getByRole("button", { name: /retry/ }).click();
  await expect(flag).toHaveText("[g] flag ● 2");
  expect(sent[2]).toEqual(sent[1]);
  await context.setOffline(true);
  await flag.click();
  await send.click();
  await expect(status).toContainText("◌ 1 retry");
  expect(sent).toHaveLength(3);
  await context.setOffline(false);
  await expect(flag).toHaveText("[g] flag ● 3");
  expect(await getQueue(page)).toEqual([]);
});

test("inspector preserves both scroll offsets and opens nested definitions", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/rules?card=V2-591");
  const chip = page.getByRole("article").locator('[data-inspect-term="Stress"]').last();
  await chip.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const offsets = () =>
    page.locator(".tui-pane-body").evaluateAll((nodes) => nodes.map((node) => node.scrollTop));
  const before = await offsets();
  expect(before.every((offset) => offset > 0)).toBe(true);
  await chip.click();
  const inspector = page.getByRole("complementary");
  await inspector.getByRole("button", { name: /close/ }).click();
  await expect(chip).toBeFocused();
  expect(await offsets()).toEqual(before);
  await chip.press("Enter");
  await inspector.getByRole("button", { name: "Down" }).click();
  await expect(inspector.getByRole("button", { name: /back/ })).toBeVisible();
  await expect(inspector.getByRole("link", { name: /open/ })).toHaveAttribute("href", /\/rules\/V2-122/);
  await inspector.getByRole("link", { name: "Wounds" }).click();
  await expect(page).toHaveURL(/\/rules\/V2-463/);
});

test("mount drains a durable queue and unknown cards return the terminal 404", async ({ page }) => {
  await page.goto("/rules/V2-570");
  await page.route("**/api/rule-flags", (route) => route.abort());
  await page.getByRole("main").getByRole("button", { name: /flag/ }).click();
  await page.getByRole("button", { name: /submit/ }).click();
  await expect(page.getByRole("contentinfo")).toContainText("◌ 1 retry");
  const pending = await getQueue(page);
  await page.route("**/api/rule-flags", (route) => route.fulfill(saved));
  const [request] = await Promise.all([page.waitForRequest("**/api/rule-flags"), page.reload()]);
  expect(request.postDataJSON()).toEqual(pending[0]);
  await expect(page.getByRole("contentinfo")).toContainText("FLAG SAVED");
  expect(await getQueue(page)).toEqual([]);
  expect((await page.goto("/rules/V2-999999"))?.status()).toBe(404);
  await expect(page.locator("h1")).toContainText("ERR 404");
});

test("slash reaches search from Intro and narrow print keeps rule terms", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/");
  await page.keyboard.press("/");
  await expect(page.getByRole("searchbox")).toBeFocused();
  await page.goto("/rules/V2-570");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByRole("button")).toHaveCount(0);
  await expect(
    page.getByRole("row", { name: /Characteristics Heavy, Piercing, Parry 1/ }),
  ).toBeVisible();
});

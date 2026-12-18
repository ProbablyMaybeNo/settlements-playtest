import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const queueKey = "settlements.playtest.flags.queue.v1";
const getQueue = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) || "[]"), queueKey);
const saved = { status: 201, json: { id: "test-id", status: "saved" } };

for (const [name, viewport] of [
  ["desktop", { width: 1280, height: 800 }],
  ["mobile", { width: 390, height: 844 }],
] as const) {
  test.describe(name, () => {
    test.use({ viewport });

    test("search, filter intersection, URL history, keyboard and empty state", async ({ page }) => {
      await page.goto("/rules");
      const search = page.getByRole("searchbox", { name: "Search rules and items" });
      const rows = page.locator("[data-result]");
      const categories = page.getByRole("group", { name: "Categories" });
      for (const label of ["ALL 281", "RULES 81", "ITEMS 200"]) {
        await expect(page.getByRole("button", { name: new RegExp(label) })).toBeVisible();
      }
      await expect(rows).toHaveCount(281);
      await page.keyboard.press("/");
      await expect(search).toBeFocused();
      await search.fill("stress");
      await expect(page).toHaveURL(/q=stress/);
      await expect(rows.first()).toContainText("V2-139");
      await page.getByRole("button", { name: /RULES 81/ }).click();
      await categories.getByRole("button", { name: /Fighting Battles/i }).click();
      await expect(page).toHaveURL(/q=stress&type=rules&cat=Fighting\+Battles/);
      await expect(rows.first()).toContainText("V2-139");
      await search.fill("zzzzzzzzzzz");
      await expect(page.getByText('NO MATCH FOR "zzzzzzzzzzz"')).toBeVisible();
      await page.getByRole("button", { name: /CLEAR SEARCH/ }).click();
      await expect(search).toHaveValue("");
      await page.getByRole("button", { name: /ITEMS 200/ }).click();
      await expect(rows).toHaveCount(200);
      await categories.getByRole("button", { name: /Skill 60/i }).click();
      await expect(rows).toHaveCount(60);
      await page.getByRole("button", { name: "[DEX]" }).click();
      await search.fill("V2-316");
      await expect(page).toHaveURL(/q=V2-316&type=items&cat=Skill&stat=DEX$/);
      await expect(rows).toHaveCount(1);
      await expect(rows.first()).toContainText("Mark Target");
      await search.press("Escape");
      await expect(search).toHaveValue("");
      await search.press("Escape");
      await expect(search).not.toBeFocused();
      await expect(page).toHaveURL(/type=items&cat=Skill&stat=DEX$/);
      await page.getByRole("button", { name: /DEX ×/ }).click();
      await expect(rows).toHaveCount(60);
      await page.goBack();
      await expect(page.getByRole("button", { name: "[DEX]" })).toHaveAttribute("aria-pressed", "true");
      await page.goForward();
      await expect(rows).toHaveCount(60);
    });

    test("deferred rule, preview selection and filtered return from Claymore", async ({
      page,
      context,
    }) => {
      await page.goto("/rules?q=V2-591");
      const rows = page.locator("[data-result]");
      await expect(rows.first()).toContainText("[DEFERRED]");
      await page.goto("/rules?q=V2-57&type=items&cat=Weapon");
      const claymore = rows.filter({ hasText: "V2-570" });
      if (name === "desktop") {
        await rows.nth(1).click();
        await claymore.click();
        await expect(page).toHaveURL(/&card=V2-570$/);
        await expect(page.getByRole("article")).toContainText("Claymore");
        await expect(claymore).toHaveAttribute("aria-current", "true");
        await page.getByRole("link", { name: "Open full card V2-570" }).click();
      } else await claymore.click();
      await expect(page).toHaveURL(/\/rules\/V2-570\?q=V2-57&type=items&cat=Weapon/);
      await expect(page.locator("h1")).toHaveText("Claymore");
      await expect(page.getByText("[PRICE PROVISIONAL]", { exact: true })).toBeVisible();
      await expect(page.getByText("PROFILE", { exact: true })).toBeVisible();
      await expect(page.getByRole("row", { name: "Damage 6" })).toBeVisible();
      await expect(page.getByText("RULE TEXT", { exact: true })).toBeVisible();
      await context.grantPermissions(["clipboard-read", "clipboard-write"]);
      await page.getByRole("button", { name: /COPY LINK/ }).click();
      await expect(page.getByRole("button", { name: /COPIED/ })).toBeVisible();
      expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
        new URL("/rules/V2-570", page.url()).href,
      );
      await page.getByRole("link", { name: /BACK TO RESULTS/ }).click();
      await expect(page).toHaveURL(/\/rules\?q=V2-57&type=items&cat=Weapon/);
      await expect(page.getByRole("searchbox")).toHaveValue("V2-57");
      await expect(claymore).toBeVisible();
    });

    test("inspect replaces content, restores focus and preserves exact page scroll", async ({
      page,
    }) => {
      await page.goto("/rules/V2-570");
      const chip = page.locator('[data-inspect-term="Heavy"]');
      await chip.evaluate((el) => el.scrollIntoView({ block: "center" }));
      const y = await page.evaluate(() => scrollY);
      expect(y).toBeGreaterThan(0);
      await chip.click();
      const dialog = page.getByRole("dialog", { name: "INSPECT: KEYWORD" });
      await expect(dialog).toContainText("V2-456");
      await expect(dialog).toHaveCSS("border-style", "double");
      const box = (await dialog.boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
      if (name === "mobile") {
        expect(box.y + box.height).toBeCloseTo(viewport.height, 0);
        expect(box.height).toBeLessThanOrEqual(viewport.height * 0.7);
        await expect(page.locator("html")).toHaveCSS("overflow", "hidden");
      } else expect(box.width).toBeLessThanOrEqual(420);
      await dialog.getByRole("button", { name: "Piercing" }).click();
      await expect(dialog).toContainText("V2-238");
      await expect(page.getByRole("dialog")).toHaveCount(1);
      await dialog.getByRole("button", { name: /BACK/ }).click();
      await expect(dialog).toContainText("V2-456");
      await dialog.getByRole("button", { name: /FLAG/ }).click();
      const form = page.getByRole("dialog", { name: "FLAG: CONFUSING RULE" });
      await expect(form).toContainText("V2-456 Heavy");
      await page.keyboard.press("Escape");
      await expect(form).toHaveCount(0);
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toHaveCount(0);
      await expect(chip).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(y);
      await chip.press("Space");
      await expect(dialog).toBeVisible();
      await page.mouse.click(5, 5);
      await expect(dialog).toHaveCount(0);
      await expect(chip).toBeFocused();
      expect(await page.evaluate(() => scrollY)).toBe(y);
    });

    test("save, queue on 503, retry and automatically drain on reconnect", async ({ page, context }) => {
      const sent: Record<string, unknown>[] = [];
      let fail = false;
      await page.route("**/api/rule-flags", async (route) => {
        sent.push(route.request().postDataJSON());
        await route.fulfill(fail ? { status: 503, json: { error: "Unavailable" } } : saved);
      });
      await page.goto("/rules/V2-570");
      const flag = page.getByRole("article").getByRole("button", { name: /FLAG|QUEUED/ });
      const status = page.getByRole("contentinfo");
      const send = page.getByRole("button", { name: /SEND FLAG/ });
      await flag.click();
      await expect(page.getByLabel(/ROUND/)).toBeFocused();
      await page.getByLabel(/ROUND/).fill("3");
      await page.getByLabel(/NOTE/).fill("Why?");
      await expect(page.getByText("4/280")).toBeVisible();
      await send.click();
      await expect(flag).toHaveText("[✓ FLAGGED]");
      await expect(status).toContainText("FLAG SAVED");
      const session = await page.evaluate(() => localStorage.getItem("settlements.playtest.session.v1"));
      expect(session).toBeTruthy();
      expect(sent[0]).toEqual({
        cardId: "V2-570",
        cardTitle: "Claymore",
        note: "[Round 3] Why?",
        contextRoute: "/rules/V2-570",
        clientSessionId: session,
        appVersion: "0.1.0",
        isQaTest: false,
      });
      fail = true;
      await flag.click();
      await send.click();
      await expect(flag).toHaveText("[! QUEUED]");
      await expect(status).toContainText("FLAGS: 1 QUEUED");
      expect(await getQueue(page)).toEqual([sent[1]]);
      fail = false;
      await status.getByRole("button", { name: /RETRY/ }).click();
      await expect(flag).toHaveText("[✓ FLAGGED ×2]");
      expect(sent[2]).toEqual(sent[1]);
      await context.setOffline(true);
      await flag.click();
      await send.click();
      await expect(status).toContainText("FLAGS: 1 QUEUED");
      expect(sent).toHaveLength(3);
      await context.setOffline(false);
      await expect(flag).toHaveText("[✓ FLAGGED ×3]");
      expect(await getQueue(page)).toEqual([]);
      await expect(status).not.toContainText("QUEUED");
    });

    for (const path of ["/rules", "/rules/V2-570"]) {
      test(`${path} square terminal geometry and accessibility`, async ({ page }) => {
        await page.goto(path);
        await expect(page.locator("h1")).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
        expect(
          await page.locator("*:visible").evaluateAll((nodes) =>
            nodes
              .filter((el) => {
                const css = getComputedStyle(el);
                return css.borderRadius !== "0px" || css.boxShadow !== "none";
              })
              .map((el) => el.outerHTML.slice(0, 80)),
          ),
        ).toEqual([]);
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect(
          violations
            .filter((v) => ["serious", "critical"].includes(v.impact ?? ""))
            .map((v) => [v.id, v.nodes.slice(0, 3)]),
        ).toEqual([]);
      });
    }
  });
}

test("desktop preview retains both pane offsets and opens third-level terms as cards", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/rules?card=V2-591");
  const chip = page.getByRole("article").locator('[data-inspect-term="Stress"]').last();
  await chip.evaluate((element) => element.scrollIntoView({ block: "center" }));
  const offsets = () =>
    page.evaluate(() => ({
      results: document.querySelector("[data-result]")!.parentElement!.parentElement!.scrollTop,
      reader: document.querySelector("article")!.parentElement!.scrollTop,
      page: window.scrollY,
    }));
  const before = await offsets();
  expect(before.reader).toBeGreaterThan(0);
  expect(before.results).toBeGreaterThan(0);
  await chip.click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: /\[X\]/ }).click();
  await expect(chip).toBeFocused();
  expect(await offsets()).toEqual(before);
  await chip.press("Enter");
  await dialog.getByRole("button", { name: "Down" }).click();
  await expect(dialog.getByRole("button", { name: /BACK/ })).toBeVisible();
  await expect(dialog.getByRole("link", { name: /OPEN FULL CARD/ })).toHaveAttribute(
    "href",
    /\/rules\/V2-122/,
  );
  await dialog.getByRole("link", { name: "Wounds" }).click();
  await expect(page).toHaveURL(/\/rules\/V2-463/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("mount drains a durable queue and unknown cards return the terminal 404", async ({ page }) => {
  await page.goto("/rules/V2-570");
  await page.route("**/api/rule-flags", (route) => route.abort());
  await page.getByRole("button", { name: /FLAG/ }).click();
  await page.getByRole("button", { name: /SEND FLAG/ }).click();
  await expect(page.getByRole("contentinfo")).toContainText("FLAGS: 1 QUEUED");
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
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
  await page.goto("/rules/V2-570");
  await page.emulateMedia({ media: "print" });
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(page.getByRole("button")).toHaveCount(0);
  await expect(
    page.getByRole("row", { name: /Characteristics Heavy, Piercing, Parry 1/ }),
  ).toBeVisible();
});

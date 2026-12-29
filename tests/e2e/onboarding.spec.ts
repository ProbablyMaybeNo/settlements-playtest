import { expect, test, type Locator } from "@playwright/test";
import meta from "../../src/data/generated/meta.json";
import { screens } from "./tui";
import { setupSteps } from "../../src/data/setupSteps";

async function box(locator: Locator) {
  await expect(locator).toBeVisible();
  return (await locator.boundingBox())!;
}

for (const viewport of screens) {
  const mobile = viewport.width < 768;
  test.describe("Onboarding at " + viewport.width, () => {
    test.use({ viewport, serviceWorkers: "block" });

    test("G1–G8, graphical wordmarks, menu order and tag styling", async ({ page }) => {
      await page.goto("/login");
      const loginArt = page.locator(".emblem img.login-wordmark");
      await expect(loginArt).toBeVisible();
      await expect(loginArt).toHaveAttribute("alt", "Settlements Terminal");
      expect(await loginArt.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
      await page.goto("/");
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator("dialog")).toHaveCount(0);
      const header = await box(page.locator(".home-header"));
      const top = await box(page.getByRole("banner"));
      const notice = await box(page.locator(".home-header + .tui-pane"));
      const menu = await box(page.locator(".home .tui-pane + nav"));
      const art = page.locator("img.home-wordmark");
      const mark = await box(art);
      const g1 = header.y - top.y - top.height;
      const g2 = notice.y - header.y - header.height;
      const g3 = menu.y - notice.y - notice.height;
      const minimum = mobile ? 24 : 36;
      expect(g1).toBeGreaterThanOrEqual(minimum);
      expect(g2).toBeGreaterThanOrEqual(mobile ? 24 : 32);
      expect(g3).toBeGreaterThanOrEqual(mobile ? 28 : 40);
      expect(g3).toBeGreaterThan(Math.max(g2, mobile ? 12 : 16));
      // G5 compares the fixed gaps before safe centering distributes spare height.
      const spare = Math.max(
        0,
        viewport.height -
          top.height -
          (await box(page.locator("footer"))).height -
          2 * minimum -
          (menu.y + menu.height - header.y),
      );
      expect(g3).toBeGreaterThan(g1 - spare / 2);
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
      const end = await box(page.locator(".home nav"));
      expect((await box(page.locator("footer"))).y - end.y - end.height).toBeGreaterThanOrEqual(minimum);
      await expect(page.locator("h1")).toHaveCount(1);
      const heading = await box(
        page.locator(".home-header").getByRole("heading", { name: "Settlements Terminal", level: 1 }),
      );
      expect(Math.max(heading.width, heading.height)).toBeLessThanOrEqual(1);
      await expect(page.getByRole("heading", { name: "Notice", level: 2 })).toBeVisible();
      await expect(art).toHaveAttribute("aria-hidden", "true");
      expect(await art.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0)).toBe(true);
      expect(mark.width).toBeLessThanOrEqual(notice.width);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
      expect(Math.abs(mark.x + mark.width / 2 - notice.x - notice.width / 2)).toBeLessThanOrEqual(2);
      expect(menu.x).toBe(notice.x);
      expect(menu.width).toBe(notice.width);
      expect(menu.x).toBe(viewport.width === 320 ? 12 : mobile ? 16 : 320);
      await expect(page.locator(".home li")).toHaveText([
        "Testing",
        "Battle",
        "Rules",
        "Roster",
        "Settlement",
        "Map",
      ]);
      await expect(page.getByRole("link", { name: "Testing, start here" })).toHaveCount(1);
      const tags = await page
        .locator(".home small")
        .evaluateAll((nodes) =>
          nodes.map((el) => [
            el.getAttribute("data-hint"),
            getComputedStyle(el).color,
            getComputedStyle(el).fontSize,
          ]),
        );
      const muted = await page.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--st-text-muted)";
        document.body.append(probe);
        const color = getComputedStyle(probe).color;
        probe.remove();
        return color;
      });
      expect(tags.map((t) => t[0])).toEqual(["● start here", "offline", "offline"]);
      expect(tags.map((t) => t[1])).toEqual(["rgb(90, 247, 142)", muted, muted]);
      expect(new Set(tags.map((t) => t[2])).size).toBe(1);
    });

    test("guide disclosure, persistence and no unsolicited dialogs", async ({ page }) => {
      for (const url of ["/rules", "/roster", "/battle"]) {
        await page.goto(url);
        const button = page.locator(".tui-pane-top .guide-toggle");
        const strip = page.locator(".orientation");
        await expect(button).toHaveAttribute("aria-expanded", String(!mobile));
        await expect(strip).toBeVisible({ visible: !mobile });
        await expect(page.locator("dialog")).toHaveCount(0);
        if (mobile) expect((await box(button)).height).toBeGreaterThanOrEqual(44);
        await button.click();
        await expect(button).toHaveAttribute("aria-expanded", String(mobile));
        await expect(strip).toBeVisible({ visible: mobile });
        if (!mobile) {
          await page.reload();
          await expect(button).toHaveText("[? guide]");
          await expect(strip).toBeHidden();
        }
        await button.click();
        await expect(strip).toBeVisible({ visible: !mobile });
      }
    });

    test("Learn and Browse leave a clear rule before the guide", async ({ page }) => {
      await page.goto("/rules");
      await page.evaluate(() => document.fonts.ready);
      const tabs = page.getByRole("tablist", { name: "Rules mode" });
      const guide = page.locator(".guide-toggle");
      for (const mode of ["learn", "browse"]) {
        if (mode === "browse") await tabs.getByRole("tab", { name: mode }).click();
        await expect(tabs.getByRole("tab", { selected: true })).toContainText(mode);
        for (const expanded of [!mobile, mobile]) {
          await expect(guide).toHaveAttribute("aria-expanded", String(expanded));
          const strip = await box(tabs);
          const action = await box(guide);
          expect(action.x - strip.x - strip.width).toBeGreaterThanOrEqual(12);
          expect((await box(page.locator(".tui-pane-rule").first())).width).toBeGreaterThanOrEqual(12);
          await guide.click();
        }
      }
    });

    test("learn cards open the live reader and browse mode survives reload", async ({ page }) => {
      await page.goto("/rules");
      await expect(page.getByRole("tab", { name: /learn/ })).toHaveAttribute("aria-selected", "true");
      const steps = page.locator("main details");
      await expect(steps).toHaveCount(6);
      for (const [i, lesson] of setupSteps.entries()) {
        const step = steps.nth(i);
        if (!(await step.evaluate((el) => el.hasAttribute("open"))))
          await step.locator("summary").click();
        for (const { card } of lesson.cards) {
          const link = step.locator('a[href="/rules/' + card.id + '"]');
          await link.click();
          await expect(page.getByRole("heading", { name: card.id + " " + card.name })).toBeVisible();
          const reader = page.getByRole("dialog");
          await expect(reader).toHaveAccessibleName(card.id + " " + card.name);
          await expect(reader.getByText("[↗ open full card]")).toHaveAttribute("href", "/rules/" + card.id);
          await page.keyboard.press("Escape");
          await expect(reader).toHaveCount(0);
          await expect(link).toBeFocused();
        }
      }
      await page.getByRole("tab", { name: /browse/ }).click();
      await page.reload();
      await expect(page.locator("[data-result]")).toHaveCount(meta.totalCount);
      await page.goto("/rules?mode=learn");
      await expect(steps).toHaveCount(6);
      await page.goto("/rules?q=V2-139");
      await expect(page.getByRole("searchbox")).toHaveValue("V2-139");
    });

    test("setup escape, active tracker, keyboard and pointer definitions", async ({ page }) => {
      async function checkMobileTabs() {
        const tabs = page.getByRole("tablist", { name: "Battle mode" });
        const pane = await box(page.locator(".battle-pane"));
        const strip = await box(tabs);
        expect(strip.x - pane.x).toBeGreaterThanOrEqual(12);
        expect(pane.x + pane.width - strip.x - strip.width).toBeGreaterThanOrEqual(12);
        expect(await tabs.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      }
      await page.goto("/battle");
      await expect(page.getByRole("tab", { selected: true })).toContainText("1. setup");
      if (mobile) await checkMobileTabs();
      await page.getByRole("link", { name: /jump to live tracker/ }).click();
      await page.getByRole("button", { name: "Increase red VP" }).click();
      await page.goto("/battle");
      await expect(page.getByRole("tab", { selected: true })).toContainText("2. tracker");
      if (mobile) await checkMobileTabs();
      if (mobile) await page.locator('.crew[data-crew="red"] .cond-toggle:visible').first().click();
      for (const term of [
        "wnd",
        "str",
        "act",
        "state",
        "cond",
        "ALERT",
        "MARKED",
        "BROKEN",
        "BUGGING OUT",
      ]) {
        const chip = page.locator('[data-inspect-term="' + term + '"]:visible').first();
        if (mobile) expect((await box(chip)).height).toBeGreaterThanOrEqual(44);
        if (mobile) await chip.click();
        else await chip.press("Enter");
        await expect(chip).toHaveAttribute("aria-expanded", "true");
        const panel = page.getByRole("complementary", { name: "Keyword inspector" });
        await expect(panel).toHaveAttribute("id", (await chip.getAttribute("aria-controls"))!);
        await expect(panel.locator("[data-open-card]")).toHaveAttribute(
          "href",
          "/rules/" + (await chip.getAttribute("data-inspect-id")),
        );
        if (term === "act") await page.locator(".round h1").click();
        else await page.keyboard.press("Escape");
        await expect(chip).toHaveAttribute("aria-expanded", "false");
        await expect(chip).toBeFocused();
      }
      await page.getByRole("tab", { name: /quick ref/ }).click();
      await page.getByRole("tab", { name: /tracker/ }).click();
      await expect(page.locator(".scores")).toContainText("01");
    });

    test("inspector stats and combat profile share two aligned columns", async ({ page }) => {
      await page.goto("/roster");
      await expect(page.locator(".tui-meter")).toHaveCount(9);
      await page.evaluate(() => document.fonts.ready);
      const meters = await page.locator(".tui-meter").evaluateAll((nodes) =>
        nodes.map((node) => {
          const { x, y, width } = node.getBoundingClientRect();
          return { x, y, width, overflow: node.scrollWidth - node.clientWidth };
        }),
      );
      expect(meters[1].x).toBeGreaterThan(meters[0].x + meters[0].width);
      for (const [i, meter] of meters.entries()) {
        const column = (i < 5 ? i : i - 5) % 2;
        expect(meter.x).toBe(meters[column].x);
        expect(meter.overflow).toBeLessThanOrEqual(0);
        if (column) expect(meter.y).toBe(meters[i - 1].y);
        else if (i) expect(meter.y).toBeGreaterThan(meters[i - 1].y);
      }
    });

    test("testing funnel, quick topic and rating, queued flags and retry", async ({ page }) => {
      const sent: Record<string, string>[] = [];
      await page.route("**/api/feedback", (route) => {
        sent.push(route.request().postDataJSON());
        return route.fulfill({ status: sent.length === 1 ? 503 : 201, json: { status: "saved" } });
      });
      await page.route("**/api/rule-flags", (route) =>
        route.fulfill({ status: 201, json: { status: "saved" } }),
      );
      await page.goto("/rules/V2-017");
      await page.locator("main").getByRole("button", { name: /flag/ }).click();
      await page.getByRole("button", { name: /submit/ }).click();
      await expect(page.locator("main")).toContainText("flag ● 1");
      await page.goto("/testing");
      await expect(page.locator("dialog")).toHaveCount(0);
      await expect(page.locator(".overview h2")).toHaveCount(3);
      const setup = page.getByRole("button", { name: "> SETUP TEST BATTLE >" });
      await setup.click();
      await expect(page.getByRole("dialog")).toHaveAccessibleName("SETUP TEST BATTLE");
      await page.keyboard.press("Escape");
      await expect(setup).toBeFocused();
      await expect(page.locator(".project")).toBeVisible({ visible: !mobile });
      for (const url of ["/rules?mode=learn", "/roster", "/battle/setup", "/battle/scratchpad"])
        await expect(page.locator('.overview a[href="' + url + '"]')).toBeVisible();
      await page.getByRole("button", { name: /LOG TEST FEEDBACK/ }).click();
      const dialog = page.getByRole("dialog");
      await expect(dialog.getByRole("tab", { selected: true })).toContainText("Quick Note (30s)");
      const modes = await box(dialog.getByRole("tablist", { name: "Feedback mode" }));
      const title = await box(dialog.locator(".tui-pane-top"));
      expect(modes.y).toBeGreaterThanOrEqual(title.y + title.height);
      await expect(dialog).toContainText("V2-017");
      await dialog.getByLabel("Topic").selectOption("Bug");
      await dialog.getByLabel(/Quick rating/).selectOption("4");
      await dialog.getByLabel(/Summary/).fill("Gate");
      await dialog.getByRole("button", { name: /submit/ }).click();
      await dialog.getByRole("button", { name: /retry/i }).click();
      await expect(dialog).toContainText("saved ✓");
      expect(sent[0]).toEqual(sent[1]);
      expect(sent[0]).toMatchObject({ rating: 4, category: "Bug/UX", summary: "Gate" });
      expect(sent[0].details).toContain("V2-017");
    });
  });
}

test("tablet guides and desktop-only testing data begin at 768px", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/rules");
  await expect(page.locator(".guide-toggle")).toHaveText("[hide guide]");
  await page.locator(".guide-toggle").click();
  await page.reload();
  await expect(page.locator(".orientation")).toBeHidden();
  await page.route("**/api/testing-progress", (route) =>
    route.fulfill({ json: { live: true, battles: 7, flags: 13, target: 20 } }),
  );
  await page.goto("/testing");
  await expect(page.locator(".project")).toContainText("ALPHA · CLOSED PLAYTESTING");
  await expect(page.locator(".project")).toContainText("◉ CURRENT");
  await expect(page.locator(".progress")).toContainText("7 / 20");
  await expect(page.locator(".progress")).toContainText("13");
  await page.setViewportSize({ width: 767, height: 900 });
  await expect(page.locator(".project")).toBeHidden();
});

test("roster exposes both crew receipts, test stats, combat profile and live traits", async ({
  page,
}) => {
  await page.goto("/roster");
  for (const crew of ["red", "blue"]) {
    await page
      .getByRole("group", { name: "Crew" })
      .getByRole("button", { name: new RegExp(crew) })
      .click();
    const rows = page.locator("tbody tr");
    for (const [index, cost] of [180, 145, 120, 120, 120, 65].entries()) {
      await rows.nth(index).click();
      await expect(page.locator("main h2")).toContainText(cost + " cr");
      await expect(page.locator("main h3")).toHaveText([
        /LEADER|VANGUARD|RIFLEMAN|TECH|BRUISER|SCOUT/,
        "How this fighter is built",
        /1d20/,
        "Combat profile",
        /Weapons/,
      ]);
      await expect(page.locator(".tui-meter button")).toHaveText([
        "STR",
        "DEX",
        "INT",
        "AGI",
        "NRV",
        "MOV",
        "WND",
        "ARM",
        "ORD",
      ]);
      await expect(page.locator("main b").last()).toHaveText(cost + "cr");
      if (index === 4) {
        await page.locator('[data-inspect-term="Heavy"]').click();
        await expect(page.locator("[data-open-card]")).toHaveAttribute("href", "/rules/V2-456");
        await page.keyboard.press("Escape");
      }
    }
  }
});

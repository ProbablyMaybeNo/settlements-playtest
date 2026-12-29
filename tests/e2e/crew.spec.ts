import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { screens } from "./tui";
import { template, newFighter, type CustomCrew } from "../../src/lib/crew";

const key = "settlements.custom-crews.v1";
const button = (p: Page, name: string) => p.getByRole("button", { name, exact: true });
const edit = (p: Page) => p.locator("[data-editor]");
const openPicker = (p: Page) => button(p, "[+ add item]").click();
async function add(p: Page, name: string) {
  await openPicker(p);
  await button(p, "Add " + name).click();
}
async function seed(p: Page, ...crews: CustomCrew[]) {
  await p.goto("/");
  await p.evaluate(
    ({ key, crews }) =>
      localStorage.setItem(key, JSON.stringify({ version: 1, crews, lastSelectedId: crews[0]?.id })),
    { key, crews },
  );
}
function fixture(id: string, n: number) {
  const crew = { ...template("red"), id, name: id.toUpperCase() };
  crew.fighters = Array.from({ length: n }, (_, i) => ({
    ...crew.fighters[i % 6],
    name: id + "-" + (i + 1),
    id: "f" + i,
  }));
  return crew;
}
async function check(p: Page, axe = true) {
  expect(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  if (axe) {
    const result = await new AxeBuilder({ page: p })
      .withTags(["wcag2a", "wcag2aa", "wcag22aa"])
      .analyze();
    expect(
      result.violations
        .filter((v) => ["critical", "serious"].includes(v.impact ?? ""))
        .map((v) => [v.id, v.nodes.map((n) => n.target)]),
    ).toEqual([]);
  }
}
async function targets(p: Page) {
  const small = await p.locator("main :is(button,select,input,summary):visible").evaluateAll((nodes) =>
    nodes
      .filter((n) => {
        const r = n.getBoundingClientRect();
        return r.width < 44 || r.height < 44;
      })
      .map((n) => n.outerHTML.slice(0, 120)),
  );
  expect(small).toEqual([]);
}
async function launch(p: Page, a: string, b: string) {
  await p.goto("/battle/setup");
  await p.getByLabel("Red crew", { exact: true }).selectOption(a);
  await p.getByLabel("Blue crew", { exact: true }).selectOption(b);
  await p.getByText(/start battle with selected/).click();
  await expect(p).toHaveURL(/scratchpad/);
}
for (const viewport of screens) {
  const mobile = viewport.width < 768;
  test.describe("crew " + viewport.width, () => {
    test.use({ viewport });
    test("CB-01 CB-02 CB-03 CB-04 CB-06 CB-21 templates, CRUD, grades and orders", async ({
      page: p,
    }) => {
      await p.goto("/roster");
      await expect(button(p, "[hide guide]")).toBeVisible();
      const select = p.getByLabel("Select crew");
      await expect(select.locator("option")).toHaveText([
        "RED CREW · 750cr default",
        "BLUE CREW · 750cr default",
      ]);
      await select.selectOption("default:blue");
      await button(p, "[duplicate to customize]").click();
      await expect(p.getByText("BLUE CREW COPY", { exact: true })).toBeVisible();
      await select.selectOption("default:red");
      await expect(p.getByRole("row").filter({ hasText: "MARA" })).toBeVisible();
      await button(p, "[+ new]").click();
      const name = p.getByLabel("Crew name");
      await expect(name).toBeFocused();
      await name.fill("IRONJACKS");
      await name.press("Enter");
      await button(p, "[rename]").click();
      await name.fill("JACKS");
      await button(p, "[save]").click();
      await expect(p.getByText(/provisional prices · V2-228/)).toBeVisible();
      for (const limit of [1000, 1250]) {
        await button(p, limit.toLocaleString("en-US")).click();
        await expect(p.getByText("0 / " + limit + " cr · +" + limit + " left")).toBeVisible();
      }
      for (const label of ["Recruit 50", "Fighter 60", "Specialist 95", "Veteran 125"])
        await button(p, "+ " + label).click();
      await expect(p.getByText(/330 \/ 1250 cr/)).toBeVisible();
      for (const [label, orders] of [
        ["RECRUIT 1", 0],
        ["FIGHTER 2", 0],
        ["SPECIALIST 3", 1],
        ["VETERAN 4", 1],
      ] as const) {
        await p.getByRole("button", { name: new RegExp(label) }).click();
        await expect(edit(p)).toContainText("ORD " + orders);
        if (mobile && label !== "VETERAN 4") await p.getByText(/back to crew/).click();
      }
      await button(p, "☆ Leader").click();
      await expect(edit(p)).toContainText("ORD 2");
      await button(p, "Move up").click();
      await button(p, "[remove fighter]").click();
      await expect(p.getByText(/205 \/ 1250 cr/)).toBeVisible();
      await button(p, "[duplicate]").click();
      await expect(p.getByText("JACKS COPY", { exact: true })).toBeVisible();
      await button(p, "[delete]").click();
      await button(p, "[confirm delete]").click();
      await p.reload();
      await expect(select.locator("option")).toHaveCount(4);
      const saved = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)!), key);
      expect(saved.crews[0]).toMatchObject({ name: "JACKS", creditLimit: 1250 });
      expect(saved.crews[0].fighters.map((f: { name: string }) => f.name)).toEqual([
        "RECRUIT 1",
        "FIGHTER 2",
        "SPECIALIST 3",
      ]);
    });
    test("CB-05 CB-07 CB-08 CB-09 CB-10 CB-11 CB-12 CB-19 CB-20 CB-22 editor and picker", async ({
      page: p,
    }) => {
      const c = fixture("forge", 1);
      c.fighters = [newFighter("v", "V2-033", 1)];
      await seed(p, c);
      await p.goto("/roster");
      await expect(p.getByText("FORGE", { exact: true })).toBeVisible();
      await check(p, false);
      if (mobile) await targets(p);
      await p.getByRole("button", { name: /VETERAN 1/ }).click();
      await check(p);
      if (mobile) await targets(p);
      for (const k of ["STR", "AGI", "INT", "INT"])
        for (let i = 0; i < 2; i++) await button(p, "Increase " + k).click();
      await p.getByText("Pick skills ▾").click();
      await p.getByRole("checkbox", { name: "Tough", exact: true }).click();
      await expect(edit(p)).toContainText("WND 2");
      await button(p, "AGI 0/1").click();
      await p.getByRole("checkbox", { name: "Quick", exact: true }).click();
      await expect(edit(p)).toContainText("MOV 8″");
      await button(p, "INT 0/2").click();
      for (const name of ["Drone Pilot", "Drone Operator"])
        await p.getByRole("checkbox", { name }).click();
      for (let i = 0; i < 2; i++) await button(p, "Decrease INT").click();
      await expect(edit(p).locator('[data-warning="SKILL_PREREQ"]')).toContainText("but 2 selected");
      await expect(p.getByRole("checkbox", { checked: true })).toHaveCount(2);
      await p.getByText("Pick skills ▾").click();
      await openPicker(p);
      const dialog = p.getByRole("dialog");
      await expect(dialog.locator("[data-item]")).toHaveCount(70);
      await check(p);
      if (mobile) await targets(p);
      for (const cat of [
        "Weapons 31",
        "Armour 3",
        "Tools 7",
        "Consumables 15",
        "Deployables 11",
        "Turrets 3",
        "All 70",
      ]) {
        await button(p, cat).click();
        await expect(dialog.locator("[data-item]")).toHaveCount(+cat.split(" ")[1]);
      }
      await p.getByLabel("Sort items").selectOption("Price ↑");
      await expect(dialog.locator("[data-item]").first()).toContainText("Unarmed");
      const search = p.getByLabel("Search items");
      for (const stub of [
        ...Array.from({ length: 12 }, (_, i) => "V2-" + (592 + i)),
        "Chemical Sprayer",
        "Payload Shotgun",
        "Arc Welder",
        "Plasma Cutter",
      ]) {
        await search.fill(stub);
        await expect(dialog.locator("[data-item]")).toHaveCount(0);
      }
      await search.fill("reinforced");
      await button(p, "Add Reinforced armour").click();
      await expect(edit(p)).toContainText("MOV 6″ · WND 2 · ARM 6");
      await add(p, "Bomber drone");
      for (const i of [1, 2]) await p.getByLabel("Payload " + i).selectOption("V2-502");
      await expect(edit(p)).toContainText("Subtotal · 115cr");
      await expect(edit(p)).toContainText("280cr");
      await button(p, "Remove Bomber drone").click();
      await expect(edit(p)).toContainText("165cr");
      await add(p, "Support drone");
      const mount = p.getByLabel("Mounted 2H ranged");
      await expect(mount.locator("option")).toHaveCount(13);
      await mount.selectOption("V2-294");
      await expect(edit(p)).toContainText("Subtotal · 70cr");
      await mount.selectOption("V2-299");
      await expect(edit(p)).toContainText("Subtotal · 95cr");
      await button(p, "Remove Support drone").click();
      await add(p, "Smoke grenade");
      await button(p, "Increase Smoke grenade").click();
      await p.keyboard.press("Escape");
      await expect(button(p, "[+ add item]")).toBeFocused();
      await expect(edit(p)).toContainText("1/2 slots");
      await add(p, "Utility vest");
      await expect(edit(p)).toContainText("1/3 slots");
    });
    test("CB-13 CB-14 CB-16 CB-17 CB-19 CB-22 warning-only launch, 3 vs 12, tracks, deletion", async ({
      page: p,
    }) => {
      const errors: string[] = [];
      p.on("pageerror", (e) => errors.push(e.message));
      const a = fixture("jacks", 3),
        b = fixture("pack", 12);
      const f = a.fighters[0];
      f.isLeader = false;
      f.meleeWeapons = ["V2-570"];
      f.gear = [
        { uid: "1", cardId: "V2-545", count: 1, bomberPayloads: ["V2-502", "V2-259"] },
        { uid: "2", cardId: "V2-258", count: 60 },
      ];
      await seed(p, a, b);
      await p.goto("/roster");
      await p.locator("summary").filter({ hasText: "warnings" }).click();
      for (const code of [
        "OVER_BUDGET",
        "LEADER_MISSING",
        "SPEC_RATIO",
        "HEAVY_BOTH_SETS",
        "ITEM_SKILL_REQ",
      ])
        await expect(p.locator('details [data-warning="' + code + '"]').first()).toBeVisible();
      await p.goto("/battle/setup");
      await expect(p.locator("#side0 option").filter({ hasText: "JACKS" })).toContainText(
        /\d+cr ⚠/,
      );
      await check(p);
      await launch(p, a.id, b.id);
      await expect(p.locator("[data-fighter]")).toHaveCount(15);
      await expect(p.locator('[data-fighter="A3"]')).toHaveText(/jacks-3/);
      await expect(p.locator('[data-fighter="B12"]')).toHaveText(/pack-12/);
      await check(p);
      if (mobile) await p.locator('.crew[data-crew="red"] .cond-toggle').first().click();
      const tracks = p.locator(".tracks:visible").first();
      await expect(tracks).toContainText("BOMBER PAYLOAD");
      await expect(tracks).toContainText("SMOKE");
      await tracks.locator("summary").click();
      await expect(tracks).toContainText("Bomber drone → Flashbang, Frag grenade");

      await p.getByRole("button", { name: /Increase round/ }).click();
      await p.goto("/roster?crew=jacks");
      await button(p, "[delete]").click();
      await button(p, "[confirm delete]").click();
      await p.goto("/battle/scratchpad");
      await expect(p.locator('[data-fighter="A1"]')).toContainText("jacks-1");
      await expect(p.locator(".round")).toContainText("rnd 02");
      expect(errors).toEqual([]);
    });
    test("CB-15 CB-18 recovery, mirror isolation and replacement", async ({ page: p }) => {
      await p.goto("/");
      // Wait for the status line to load the crew store. Otherwise hydration
      // consumes the corrupt save and its warning disappears on the next navigation.
      await p.waitForFunction((k) => localStorage.getItem(k) !== null, key);
      await p.evaluate((k) => localStorage.setItem(k, "{"), key);
      await p.goto("/roster");
      await expect(p.getByText(/corrupt save backed up/)).toBeVisible();
      expect(
        await p.evaluate(() =>
          Object.keys(localStorage).some((k) => k.startsWith("settlements.custom-crews.corrupt.")),
        ),
      ).toBe(true);
      const c = fixture("mirror", 1);
      await seed(p, c, fixture("empty", 0));
      await launch(p, c.id, c.id);
      if (mobile)
        await p.locator('.crew[data-crew="red"] tr[data-selected]').filter({ hasText: "mirror-1" }).locator(".compact-stat").first().click();
      await p
        .getByRole("button", { name: /Decrease mirror-1 wounds/ })
        .first()
        .click();
      if (mobile) {
        if (p.viewportSize()!.width <= 359) {
          const blue = p.locator('.side-switch button[data-crew="blue"]');
          await expect(blue).toHaveText("BLUE (1)", { useInnerText: true });
          await blue.click();
          await expect(p.locator('.crew[data-crew="blue"] .tui-pane-title')).toContainText(/MIRROR/);
        } else {
          await p.getByText(/BLUE · MIRROR/).click();
        }
        await p.locator('.crew[data-crew="blue"] .cond-toggle').first().click();
      }
      await expect(p.locator('[data-crew="blue"] .battle-profile:visible')).toContainText("WND 2/2");
      const game = await p.evaluate(() =>
        JSON.parse(localStorage.getItem("settlements.scratchpad.v1")!),
      );
      expect(game.fighters.A1.wounds).toBe(1);
      expect(game.fighters.B1.wounds).toBe(2);
      await p.goto("/battle/setup");
      await p.locator("#side0").selectOption("empty");
      await p.getByText(/start battle with selected/).click();
      await button(p, "[confirm new battle]").click();
      await expect(p.getByText("0 fighters in crew")).toBeVisible();
    });
  });
}

test("CB-19 CB-21 tablet, long names, 16 fighters, custom print and reload", async ({ page: p }) => {
  await p.setViewportSize({ width: 768, height: 900 });
  const c = fixture("large", 16);
  c.name = "A".repeat(32);
  c.fighters[0].name = "B".repeat(32);
  c.fighters[0].gear = [{ uid: "mount", cardId: "V2-549", supportMountedWeaponId: "V2-294", count: 1 }];
  await seed(p, c);
  await p.goto("/roster?crew=large");
  await expect(button(p, "[hide guide]")).toBeVisible();
  await expect(p.getByLabel("Fighter name")).toHaveValue(c.fighters[0].name);
  await check(p, false);
  await openPicker(p);
  await check(p, false);
  await p.keyboard.press("Escape");
  await p.locator("[data-roster-print]").click();
  await p.emulateMedia({ media: "print" });
  await expect(p.locator("article")).toHaveCount(16);
  await expect(p.locator("article").first()).toContainText("Support drone → Assault rifle");
  await expect(p.locator("body")).toHaveCSS("background-color", "rgb(255, 255, 255)");
  await p.emulateMedia({ media: "screen" });
  await launch(p, c.id, c.id);
  await p.reload();
  await expect(p.locator("[data-fighter]")).toHaveCount(32);
  await check(p, false);
});

test("quota failure keeps crew edits in this tab through navigation", async ({ page: p }) => {
  await p.addInitScript(() => {
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === "settlements.custom-crews.v1") throw new DOMException("Quota exceeded");
      set.call(this, k, v);
    };
  });
  await p.goto("/roster");
  await button(p, "[duplicate to customize]").click();
  await expect(p.getByText(/changes stay in this tab only/)).toBeVisible();
  await p.keyboard.press("2");
  await expect(p.locator("#side0 option").filter({ hasText: "RED CREW COPY" })).toHaveCount(1);
});

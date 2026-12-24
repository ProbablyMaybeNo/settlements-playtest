import { it, expect } from "vitest";
import {
  template,
  newFighter,
  validate,
  total,
  derive,
  catalogue,
  buyable,
  mounts,
  skills,
  gearCost,
  type CustomFighter,
  type CustomCrew,
  type EquippedGearEntry,
} from "../../src/lib/crew";
import { initialGame, isGame, migrateGame, reduceGame } from "../../src/lib/scratchpad";
import { battleStore } from "../../src/lib/battleStorage";
import type { CardId } from "../../src/types/vault";

const gear = (cardId: CardId, count = 1): EquippedGearEntry => ({ uid: cardId, cardId, count });
const veteran = newFighter("v", "V2-033", 1);
const recruit = newFighter("r", "V2-030", 2);
const leader = { ...veteran, isLeader: true };
const team = (...fighters: CustomFighter[]): CustomCrew => ({ ...template("red"), fighters });
const cases: Record<string, CustomCrew> = {
  OVER_BUDGET: team(...template("red").fighters, recruit),
  EMPTY_CREW: team(),
  VET_COUNT: team(recruit),
  SPEC_RATIO: team(newFighter("s", "V2-032", 1)),
  LEADER_MISSING: team(veteran),
  LEADER_MULTI: team(leader, { ...leader, id: "v2" }),
  LEADER_NOT_VET: team({ ...recruit, isLeader: true }),
  STAT_OVER: team({ ...recruit, stats: { ...recruit.stats, INT: 3 } }),
  STAT_UNDER: team(recruit),
  STAT_MAX: team({ ...recruit, stats: { ...recruit.stats, STR: 4 } }),
  SKILL_CAP: team({ ...recruit, skills: ["V2-314"] }),
  SKILL_PREREQ: team({ ...leader, skills: ["V2-532", "V2-533"], stats: { ...leader.stats, INT: 2 } }),
  HEAVY_BOTH_SETS: team({ ...leader, meleeWeapons: ["V2-570"], rangedWeapons: ["V2-290"] }),
  MELEE_SET_OVER: team({ ...leader, meleeWeapons: ["V2-288"], gear: [gear("V2-256")] }),
  RANGED_SET_OVER: team({ ...leader, rangedWeapons: ["V2-290", "V2-291"] }),
  SLOTS_OVER: team({ ...leader, gear: [gear("V2-257", 3)] }),
  UTILITY_VEST_DUP: team({ ...leader, gear: [gear("V2-499", 2)] }),
  DRONE_LIMIT: team({ ...leader, gear: [gear("V2-544"), gear("V2-549")] }),
  ITEM_SKILL_REQ: team({ ...leader, gear: [gear("V2-588")] }),
  BOMBER_PAYLOAD: team({ ...leader, gear: [gear("V2-545")] }),
  SUPPORT_MOUNT: team({ ...leader, gear: [gear("V2-549")] }),
};
it.each(Object.entries(cases))("warns for %s without preventing launch", (code, c) => {
  expect(validate(c).warnings).toContainEqual(
    expect.objectContaining({
      code,
      severity: "warn",
      refs: expect.arrayContaining([expect.stringMatching(/^V2-/)]),
    }),
  );
  expect(isGame(initialGame(c, c))).toBe(true);
});
it("matches the templates and permits Gunslinger pistol pairs", () => {
  for (const c of [template("red"), template("blue")]) {
    expect(total(c)).toBe(750);
    expect(validate(c).warnings).toEqual([]);
  }
  const f = structuredClone(cases.RANGED_SET_OVER.fighters[0]);
  f.skills = ["V2-318"];
  expect(validate(team(f)).warnings.map((w) => w.code)).not.toContain("RANGED_SET_OVER");
  f.rangedWeapons[0] = "V2-294";
  expect(validate(team(f)).warnings.map((w) => w.code)).toContain("RANGED_SET_OVER");
});
it("filters the catalogue even if stubs gain prices", () => {
  expect(catalogue).toHaveLength(70);
  expect(mounts).toHaveLength(12);
  expect(skills).toHaveLength(60);
  for (let n = 592; n <= 603; n++) expect(buyable({ ...mounts[0], id: `V2-${n}` })).toBe(false);
  expect(buyable({ ...mounts[0], profile: [] })).toBe(false);
});
it("charges nested costs once and pairs mixed grenades", () => {
  const b = gear("V2-545"),
    s = gear("V2-549");
  b.bomberPayloads = ["V2-502", "V2-502"];
  s.supportMountedWeaponId = "V2-299";
  expect(gearCost(b)).toBe(115);
  expect(gearCost(s)).toBe(95);
  expect(
    derive({ ...leader, gear: [b, s, gear("V2-258"), gear("V2-503"), gear("V2-499")] }),
  ).toMatchObject({ cost: 360, slots: 3, limit: 3 });
  expect(derive({ ...leader, meleeWeapons: ["V2-570"], armour: "V2-542" }).stats.MOV).toBe(2);
});
it("persists a v1 migration with all in-progress fields", () => {
  let game = initialGame();
  game = reduceGame(game, { type: "spent", id: "R1", value: 1 });
  game = reduceGame(game, { type: "wounds", id: "B1", value: 0 });
  game = reduceGame(game, { type: "nextRound" });
  const legacy: Partial<typeof game> = { ...game };
  delete legacy.crews;
  let raw = JSON.stringify({ ...legacy, version: 1 });
  const store = battleStore(
    "scratchpad",
    initialGame,
    isGame,
    () => ({
      getItem: () => raw,
      setItem: (_, v) => {
        raw = v;
      },
    }),
    migrateGame,
  );
  store.subscribe(() => {});
  expect(JSON.parse(raw)).toEqual(game);
  expect(store.getSnapshot().recovered).toBe(false);
});
it("isolates mirror tracks and freezes source data at launch", () => {
  const c = template("blue");
  const game = initialGame(c, c);
  c.fighters[0].skills.length = 0;
  c.fighters[0].stats.INT = 6;
  const next = reduceGame(game, { type: "wounds", id: "A1", value: 0 });
  expect(next.crews.red.fighters[0].skills).toHaveLength(3);
  expect(next.crews.red.fighters[0].stats.INT).toBe(0);
  expect(next.fighters.A1.wounds).toBe(0);
  expect(next.fighters.B1.wounds).toBe(2);
});

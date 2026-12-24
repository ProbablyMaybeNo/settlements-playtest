import { describe, expect, it } from "vitest";
import cards from "../../src/data/generated/cards.json";
import { crews, fighters, rosters, statCards, weaponProfile, gradeName } from "../../src/data/rosters";
import { scenario } from "../../src/data/scenario";
import { cheatSheet } from "../../src/data/cheatSheet";
import { initialGame, isGame, reduceGame } from "../../src/lib/scratchpad";
import { battleStore } from "../../src/lib/battleStorage";

function card(id: string) {
  const result = cards.find((c) => c.id === id);
  if (!result) throw new Error("Missing card " + id);
  return result;
}
function field(id: string, key: string) {
  const entry = card(id).profile.find((f) => f.field === key);
  if (!entry) throw new Error(id + " missing " + key);
  return Number(entry.value);
}

describe("v0.7 packet and live vault", () => {
  it("mirrors all six packet profiles including adjusted movement and wounds", () => {
    expect(fighters).toHaveLength(12);
    expect(new Set(fighters.map((f) => f.id)).size).toBe(12);
    expect(fighters.map((f) => f.name)).toEqual(
      "MARA JUNO PIKE REED ASH TAM SOL KIT VALE INES BRAM DEE".split(" "),
    );
    for (const crew of crews) {
      const team = rosters[crew];
      expect(team).toHaveLength(6);
      expect(team.reduce((sum, f) => sum + f.cost, 0)).toBe(750);
      expect(team.map((f) => [gradeName(f.grade), f.cost, ...Object.values(f.stats)])).toEqual([
        ["VETERAN", 180, 2, 2, 0, 0, 3, 6, 2, 2, 2],
        ["SPECIALIST", 145, 0, 0, 0, 4, 1, 8, 1, 0, 1],
        ["RECRUIT", 120, 0, 2, 0, 0, 0, 6, 1, 2, 0],
        ["FIGHTER", 120, 0, 1, 2, 0, 0, 6, 1, 0, 0],
        ["FIGHTER", 120, 2, 0, 0, 0, 1, 4, 1, 2, 0],
        ["RECRUIT", 65, 1, 1, 0, 0, 0, 6, 1, 0, 0],
      ]);
    }
  });

  it.each(fighters)("rebuilds $name from grade, weapons, gear and skills", (f) => {
    const { STR, DEX, INT, AGI, NRV, WND, ARM, MOV } = f.stats;
    expect(card(f.grade).cardKind).toBe("Training grade");
    expect(field(f.grade, "Stat points")).toBe(STR + DEX + INT + AGI + NRV);
    expect(field(f.grade, "Starting stat maximum")).toBeGreaterThanOrEqual(Math.max(STR, DEX, INT, AGI, NRV));
    expect(field(f.grade, "Starting skills")).toBe(f.skills.length);
    expect(WND).toBe(f.skills.includes("V2-314") ? 2 : 1);
    expect(MOV).toBe(f.skills.includes("V2-329") ? 8 : f.melee === "V2-570" ? 4 : 6);
    expect(ARM).toBe(f.armour ? field(f.armour, "Armour") : 0);
    let cost = field(f.grade, "Credits");
    if (f.armour) {
      expect(card(f.armour).cardKind).toBe("Armour");
      cost += field(f.armour, "Credits");
    }
    for (const weapon of [f.melee, f.ranged]) {
      if (!weapon) continue;
      expect(card(weapon).cardKind).toBe("Weapon");
      cost += field(weapon, "Credits");
      for (const { id, label } of weaponProfile(weapon).keywords) {
        expect(card(id).cardKind).toBe("Weapon keyword");
        expect(card(id).name).toBe(label.replace(/ \d+$/, ""));
      }
    }
    for (const item of f.equipment) {
      expect(card(item.id).cardKind).toBe("Equipment");
      cost += field(item.id, "Credits") * item.count;
    }
    for (const id of f.skills) expect(card(id).cardKind).toBe("Skill");
    expect(f.cost).toBe(cost);
  });

  it("resolves stat, scenario and marker references and all 26 specified rule pointers", () => {
    Object.values(statCards).forEach(card);
    expect(scenario.steps).toHaveLength(7);
    const markerIds = scenario.markers.flatMap((row) => (row[5] ? [row[5]] : []));
    [...scenario.rules, ...markerIds, ...scenario.sections.flatMap((s) => s.ids)].forEach(card);
    expect(markerIds).toEqual(expect.arrayContaining(["V2-181", "V2-191", "V2-165", "V2-090"]));
    expect(cheatSheet).toHaveLength(9);
    for (const section of cheatSheet) if ("flagId" in section) expect(card(section.flagId).kind).toBe("rule");
    const ids = cheatSheet.flatMap((s) => s.ids);
    const required =
      "017 052 055 078 084 093 049 074 154 097 114 248 106 082 061 065 485 117 122 126 139 150 162 165 090 131"
        .split(" ")
        .map((n) => "V2-" + n);
    expect(ids.sort()).toEqual(required.sort());
    for (const id of ids) expect(card(id).kind).toBe("rule");
    expect(JSON.stringify([scenario, cheatSheet])).not.toMatch(/PLACEHOLDER|\{P:|p\.\d/);
  });
});

describe("scratchpad", () => {
  it("tracks independent fighters, caps counters and resets only per-round fields", () => {
    const initial = initialGame();
    expect(isGame(initial)).toBe(true);
    expect(initial.fighters.R1.wounds).toBe(2);
    expect(initial.fighters.B2.wounds).toBe(1);
    let game = initial;
    for (const id of ["R1", "B1"]) {
      game = reduceGame(game, { type: "wounds", id, value: -1 });
      game = reduceGame(game, { type: "stress", id, value: 10 });
      game = reduceGame(game, { type: "spent", id, value: 0 });
      game = reduceGame(game, { type: "activate", id });
      for (const condition of ["ALERT", "REACTED", "MARKED"] as const)
        game = reduceGame(game, { type: "condition", id, condition });
      expect(game.fighters[id]).toMatchObject({ activated: true, wounds: 0, stress: 5 });
    }
    game = reduceGame(game, { type: "vp", crew: "red", value: 3 });
    game = reduceGame(game, { type: "crate", crew: "red" });
    game = reduceGame(game, { type: "casualty", id: "R1" });
    game = reduceGame(game, { type: "casualty", id: "R1" });
    const next = reduceGame(game, { type: "nextRound" });
    expect(next.round).toBe(2);
    expect(next.fighters.R1).toMatchObject({ casualty: "DOWN", downRound: 1 });
    for (const id of ["R1", "B1"])
      expect(next.fighters[id]).toMatchObject({
        activated: false,
        stress: 5,
        wounds: 0,
        conditions: ["MARKED"],
        spent: [true, false],
      });
    expect(next.fighters.B2).toEqual(initial.fighters.B2);
    expect(next.vp.red).toBe(3);
    expect(next.crateScored.red).toBe(true);
    expect(reduceGame(next, { type: "reset" })).toEqual(initialGame());
    expect(initial).toEqual(initialGame());
  });
  it("advances from the end phase up to round six", () => {
    const end = reduceGame(initialGame(), { type: "phase", phase: "END PHASE" });
    expect(reduceGame(end, { type: "nextPhase" })).toMatchObject({ phase: "INITIATIVE", round: 2 });
    const last = reduceGame(end, { type: "round", value: 7 });
    expect(last.round).toBe(6);
    expect(reduceGame(last, { type: "nextRound" })).toEqual(last);
  });
  const key = "settlements.scratchpad.v1";
  function mount(db: Map<string, string>, fail = false) {
    const store = battleStore("scratchpad", initialGame, isGame, () => ({
      getItem: (k) => db.get(k) ?? null,
      setItem(k, v) {
        if (fail) throw new Error("Quota exceeded");
        db.set(k, v);
      },
    }));
    store.subscribe(() => {});
    return store;
  }
  it("round trips through the v1 key", () => {
    const db = new Map<string, string>();
    const store = mount(db);
    store.update((g) => reduceGame(g, { type: "nextRound" }));
    expect(JSON.parse(db.get(key)!).round).toBe(2);
    expect(mount(db).getSnapshot()).toEqual(store.getSnapshot());
  });
  it("strips legacy AIM markers without resetting the saved battle", () => {
    const game = initialGame();
    game.round = 4;
    game.fighters.R1.conditions = ["ALERT"];
    game.fighters.B2.conditions = ["MARKED"];
    const raw = JSON.stringify(game, (field, value) =>
      field === "conditions" && value.length ? ["AIM", ...value] : value,
    );
    const db = new Map([[key, raw]]);
    expect(mount(db).getSnapshot()).toEqual({ data: game, offline: false, recovered: false });
    expect([...db.keys()]).toEqual([key]);
  });
  const bad = initialGame();
  bad.fighters.B6.wounds = 42;
  it.each(["{", "null", "{}", JSON.stringify(bad)])(
    "backs up invalid data and restores usable defaults",
    (raw) => {
      const db = new Map([[key, raw]]);
      const store = mount(db);
      expect([...db.keys()]).toContainEqual(expect.stringMatching(/^settlements\.scratchpad\.corrupt\.\d+$/));
      expect([...db.values()]).toContain(raw);
      expect(store.getSnapshot()).toEqual({ data: initialGame(), offline: false, recovered: true });
      expect(JSON.parse(db.get(key)!)).toEqual(initialGame());
      store.dismiss();
      expect(store.getSnapshot().recovered).toBe(false);
    },
  );
  it("keeps playing with denied access or a full quota", () => {
    const blocked = battleStore("scratchpad", initialGame, isGame, () => {
      throw new Error("Denied");
    });
    blocked.subscribe(() => {});
    for (const store of [blocked, mount(new Map(), true)]) {
      expect(store.getSnapshot().offline).toBe(true);
      store.update((g) => reduceGame(g, { type: "nextRound" }));
      expect(store.getSnapshot().data.round).toBe(2);
    }
  });
});

import { cards, getCard } from "./rules";
import { field, rosters, type Crew } from "../data/rosters";
import type { Card } from "../types/vault";
import type { CardId } from "../types/vault";

export type CreditPreset = 750 | 1000 | 1250;
export type GradeId = "V2-030" | "V2-031" | "V2-032" | "V2-033";
export type StatKey = "STR" | "DEX" | "AGI" | "INT" | "NRV";

export type BomberPayloadId = "V2-259" | "V2-258" | "V2-502" | "V2-503";
// Drone-dropped payload prices per V2-545 (NOT hand-thrown grenade prices):
export const BOMBER_PAYLOAD_PRICES: Record<BomberPayloadId, { name: string; credits: number }> = {
  "V2-259": { name: "Frag grenade (payload)", credits: 30 },
  "V2-502": { name: "Flashbang (payload)", credits: 30 },
  "V2-503": { name: "Tear-gas grenade (payload)", credits: 25 },
  "V2-258": { name: "Smoke grenade (payload)", credits: 20 },
};

export interface EquippedGearEntry {
  uid: string; // crypto.randomUUID() or short local id
  cardId: CardId; // item from the 70-item catalogue
  count: number; // >= 1 (used for grenades / consumables)
  /** Only when cardId === "V2-545" (Bomber drone): up to 2 payloads */
  bomberPayloads?: (BomberPayloadId | null)[]; // length 2
  /** Only when cardId === "V2-549" (Support drone): 1 two-handed ranged weapon */
  supportMountedWeaponId?: CardId | null;
}

export interface CustomFighter {
  id: string; // stable uid within crew (e.g. "f-1")
  name: string; // user-editable; default e.g. "VETERAN 1"
  grade: GradeId; // V2-030..V2-033
  isLeader: boolean; // designated Leader (V2-034 / V2-485)
  stats: Record<StatKey, number>; // each integer 0..6
  skills: CardId[]; // distinct Skill card IDs (from 60 skills)
  meleeWeapons: CardId[]; // V2-283 Unarmed implicit if empty. Overfilled sets warn.
  rangedWeapons: CardId[];
  armour: CardId | null; // V2-254 | V2-255 | V2-542 | null
  gear: EquippedGearEntry[]; // Equipment (V2-492/V2-493), Deployables (V2-497), Turrets (V2-587)
}

export interface CustomCrew {
  id: string; // e.g. "crew-1734880000000-a1b2"
  name: string; // 1..32 chars trimmed
  creditLimit: CreditPreset; // 750 | 1000 | 1250
  fighters: CustomFighter[];
  createdAt: string; // ISO 8601
  updatedAt: string; // ISO 8601
}

export interface CustomCrewStoreState {
  version: 1;
  crews: CustomCrew[];
  lastSelectedId: string | null; // "default:red" | "default:blue" | CustomCrew.id
}
export type SideKey = "red" | "blue"; // Side A ("red" coral) vs Side B ("blue" steel-blue)

export interface BattleTrack {
  label: string; // e.g. "ORD", "SMOKE", "FRAG", "MEDKIT", "BOMBER", "DRONE"
  count: number;
}

export interface BattleFighterSnapshot {
  id: string; // side-scoped unique key, e.g. "A1", "A2", ..., "B1", "B2"
  name: string;
  grade: GradeId;
  isLeader: boolean;
  cost: number;
  stats: Record<StatKey | "MOV" | "WND" | "ARM" | "ORD", number>;
  skills: CardId[];
  loadoutLines: string[]; // pre-formatted compact lines incl. Bomber payloads & Support drone mount
  tracks: BattleTrack[]; // supports 0, 1, or multiple consumable/order tracks
}

export interface BattleCrewSnapshot {
  sourceId: string; // "default:red" | "default:blue" | CustomCrew.id
  name: string; // e.g. "RED CREW" or "IRONJACKS"
  creditLimit: CreditPreset;
  totalCost: number;
  warningCount: number;
  fighters: BattleFighterSnapshot[];
}

const HIDDEN_DRAFT_STUB_IDS = new Set([
  "V2-592",
  "V2-593",
  "V2-594",
  "V2-595",
  "V2-596",
  "V2-597",
  "V2-598",
  "V2-599",
  "V2-600",
  "V2-601",
  "V2-602",
  "V2-603",
]);
export const statKeys = ["STR", "DEX", "AGI", "INT", "NRV"] as const;
export const gradeIds = ["V2-030", "V2-031", "V2-032", "V2-033"] as const;
export const presets = [750, 1000, 1250] as const;
export const price = (id: CardId | null) => (id ? Number(field(id, "Credits")) : 0);
export const nameOf = (id: CardId) => getCard(id)!.name;
export function grade(id: GradeId) {
  return {
    name: field(id, "Training grade"),
    pts: +field(id, "Stat points"),
    max: +field(id, "Starting stat maximum"),
    skills: +field(id, "Starting skills"),
    tag: ["REC", "FTR", "SPC", "VET"][gradeIds.indexOf(id)],
  };
}
export function buyable(c: Card) {
  const credits = c.profile.find((p) => p.field === "Credits")?.value.trim();
  return (
    ["Weapon", "Equipment", "Deployable", "Turret", "Armour"].includes(c.entryType) &&
    !HIDDEN_DRAFT_STUB_IDS.has(c.id) &&
    !!credits &&
    Number.isFinite(Number(credits))
  );
}
export const catalogue = cards.filter(buyable);
export const skills = cards.filter((c) => c.entryType === "Skill");
export const inStat = (id: CardId, stat: StatKey) => getCard(id)!.category.endsWith(stat);
export const hands = (id: CardId) => parseInt(field(id, "Hands / slots"));
export const weaponKind = (id: CardId) =>
  field(id, "Characteristics").includes("Thrown")
    ? "Thrown/Melee"
    : field(id, "Range") === "Melee"
      ? "Melee"
      : "Ranged";
export const mounts = catalogue.filter(
  (c) => c.entryType === "Weapon" && hands(c.id) === 2 && weaponKind(c.id) === "Ranged",
);
export const requirement = (id: CardId) =>
  skills.find((c) => c.name === getCard(id)?.profile.find((p) => p.field === "Skill")?.value);
export const stackable = (id: CardId) => getCard(id)?.catalogueId === "V2-493";
export function template(side: Crew): CustomCrew {
  return {
    id: "default:" + side,
    name: side.toUpperCase() + " CREW",
    creditLimit: 750,
    createdAt: "",
    updatedAt: "",
    fighters: rosters[side].map((f) => {
      const { STR, DEX, AGI, INT, NRV } = f.stats;
      return {
        id: f.id,
        name: f.name,
        grade: f.grade as GradeId,
        isLeader: f.role === "LEADER",
        stats: { STR, DEX, AGI, INT, NRV },
        skills: [...f.skills],
        meleeWeapons: f.melee === "V2-283" ? [] : [f.melee],
        rangedWeapons: f.ranged ? [f.ranged] : [],
        armour: f.armour ?? null,
        gear: f.equipment.map(({ id, count }) => ({ uid: f.id + id, cardId: id, count })),
      };
    }),
  };
}
export function newFighter(id: string, g: GradeId, n: number): CustomFighter {
  return {
    id,
    name: grade(g).name.toUpperCase() + " " + n,
    grade: g,
    isLeader: false,
    stats: { STR: 0, DEX: 0, AGI: 0, INT: 0, NRV: 0 },
    skills: [],
    meleeWeapons: [],
    rangedWeapons: [],
    armour: null,
    gear: [],
  };
}
export function gearCost(g: EquippedGearEntry) {
  return (
    price(g.cardId) * g.count +
    price(g.supportMountedWeaponId ?? null) +
    (g.bomberPayloads ?? []).reduce((s, id) => s + (id ? BOMBER_PAYLOAD_PRICES[id].credits : 0), 0)
  );
}
export function derive(f: CustomFighter) {
  const weapons = [...f.meleeWeapons, ...f.rangedWeapons];
  const heavy = weapons.find((id) => field(id, "Characteristics").includes("Heavy"));
  const count = (id: CardId) => f.gear.reduce((s, g) => s + (g.cardId === id ? g.count : 0), 0);
  const vests = count("V2-499");
  const grenades = f.gear.reduce((s, g) => s + (g.cardId in BOMBER_PAYLOAD_PRICES ? g.count : 0), 0);
  const slots = f.gear.reduce((s, g) => s + g.count, 0) - vests - Math.floor(grenades / 2);
  const melee = f.meleeWeapons.reduce((s, id) => s + hands(id), count("V2-256"));
  const cost =
    price(f.grade) +
    price(f.armour) +
    weapons.reduce((s, id) => s + price(id), 0) +
    f.gear.reduce((s, g) => s + gearCost(g), 0);
  const penalty = heavy && !f.skills.includes("V2-315") && !count("V2-500");
  const stats = {
    ...f.stats,
    MOV: Math.max(
      2,
      6 +
        2 * Number(f.skills.includes("V2-329")) -
        2 * Number(f.armour === "V2-542") -
        (penalty ? 2 : 0),
    ),
    ARM: f.armour ? +field(f.armour, "Armour") : 0,
    WND: 1 + Number(f.skills.includes("V2-314")),
    ORD: Number(["V2-032", "V2-033"].includes(f.grade)) + Number(f.isLeader),
  };
  const points = statKeys.reduce((s, k) => s + f.stats[k], 0);
  return { cost, points, stats, heavy, melee, slots, limit: vests ? 3 : 2, vests };
}
export const total = (c: CustomCrew) => c.fighters.reduce((s, f) => s + derive(f).cost, 0);
export interface Warning {
  code: string;
  severity: "warn";
  refs: CardId[];
  message: string;
  fighter?: CustomFighter;
}
export function validate(c: CustomCrew) {
  const warnings: Warning[] = [];
  function warn(code: string, message: string, ref: CardId, fighter?: CustomFighter, extra?: CardId) {
    warnings.push({ code, message, refs: extra ? [ref, extra] : [ref], severity: "warn", fighter });
  }
  const spent = total(c),
    n = c.fighters.length;
  const vets = c.fighters.filter((f) => f.grade === "V2-033").length,
    specs = c.fighters.filter((f) => f.grade === "V2-032").length,
    others = n - vets - specs;
  const leaders = c.fighters.filter((f) => f.isLeader);
  if (spent > c.creditLimit)
    warn(
      "OVER_BUDGET",
      `Over budget by ${spent - c.creditLimit}cr (${spent}/${c.creditLimit}cr).`,
      "V2-025",
    );
  if (!n) warn("EMPTY_CREW", "Crew has no fighters yet. Add at least one fighter to play.", "V2-025");
  if (vets !== 1)
    warn("VET_COUNT", `Starting crews include exactly 1 Veteran (currently ${vets}).`, "V2-034");
  if (others < 2 * specs)
    warn(
      "SPEC_RATIO",
      `Need at least ${2 * specs} Recruits/Fighters for ${specs} Specialist(s) (currently ${others}).`,
      "V2-034",
    );
  if (!leaders.length)
    warn(
      "LEADER_MISSING",
      "No Leader designated. Nominate 1 Veteran as Leader before battle (+1 Order).",
      "V2-034",
      undefined,
      "V2-485",
    );
  if (leaders.length > 1)
    warn("LEADER_MULTI", `Only 1 fighter can be Leader (currently ${leaders.length}).`, "V2-034");
  for (const f of c.fighters) {
    const g = grade(f.grade),
      { points, heavy, melee, slots, limit, vests } = derive(f);
    if (f.isLeader && f.grade !== "V2-033")
      warn("LEADER_NOT_VET", `Leader should be a Veteran (currently ${g.name}).`, "V2-034", f);
    if (points > g.pts)
      warn(
        "STAT_OVER",
        `${points}/${g.pts} Stat points spent (over by ${points - g.pts}).`,
        "V2-029",
        f,
      );
    if (points < g.pts)
      warn(
        "STAT_UNDER",
        `${g.pts - points} unspent Stat point(s) — unused points are lost.`,
        "V2-029",
        f,
      );
    if (f.skills.length > g.skills)
      warn(
        "SKILL_CAP",
        `${f.skills.length}/${g.skills} skills selected for ${g.name}.`,
        "V2-029",
        f,
        "V2-305",
      );
    for (const k of statKeys) {
      const v = f.stats[k],
        allowed = Math.floor(v / 2),
        selected = f.skills.filter((id) => inStat(id, k)).length;
      if (v > g.max)
        warn("STAT_MAX", `${k} +${v} exceeds ${g.name} starting max (+${g.max}).`, "V2-029", f);
      if (selected > allowed)
        warn(
          "SKILL_PREREQ",
          `${k} +${v} unlocks ${allowed} skill(s), but ${selected} selected.`,
          "V2-305",
          f,
        );
    }
    if (heavy && f.meleeWeapons.length + f.rangedWeapons.length > 1)
      warn(
        "HEAVY_BOTH_SETS",
        `Heavy weapon (${nameOf(heavy)}) fills both weapon sets — remove other weapons.`,
        "V2-037",
        f,
      );
    if (melee > 2) warn("MELEE_SET_OVER", `Melee set exceeds 2 hands (${melee}/2).`, "V2-037", f);
    if (
      f.rangedWeapons.length > 1 &&
      (!f.skills.includes("V2-318") ||
        f.rangedWeapons.length > 2 ||
        f.rangedWeapons.some((id) => hands(id) > 1))
    )
      warn(
        "RANGED_SET_OVER",
        "Ranged set holds 1 weapon (2 one-handed firearms require Gunslinger).",
        "V2-037",
        f,
        "V2-318",
      );
    if (slots > limit) warn("SLOTS_OVER", `Equipment uses ${slots}/${limit} slots.`, "V2-037", f);
    if (vests > 1)
      warn("UTILITY_VEST_DUP", "Only 1 Utility vest grants an extra equipment slot.", "V2-499", f);
    let drones = 0;
    for (const item of f.gear) {
      const id = item.cardId,
        req = requirement(id);
      if (req?.name.startsWith("Drone")) drones += item.count;
      if (req && !f.skills.includes(req.id))
        warn("ITEM_SKILL_REQ", `${nameOf(id)} requires the ${req.name} skill (INT).`, "V2-220", f, id);
      const payloads = item.bomberPayloads?.filter(Boolean).length ?? 0;
      if (id === "V2-545" && payloads < 2)
        warn("BOMBER_PAYLOAD", `Bomber drone has ${payloads}/2 payloads selected.`, id, f);
      if (id === "V2-549" && !mounts.some((m) => m.id === item.supportMountedWeaponId))
        warn("SUPPORT_MOUNT", "Support drone has no mounted 2H ranged weapon selected.", id, f);
    }
    if (drones > 1)
      warn("DRONE_LIMIT", `An operator controls 1 drone at a time (currently ${drones}).`, "V2-220", f);
  }
  return { warnings, vets, specs, others, leaders, spent };
}
export function fighterSnapshot(f: CustomFighter, id: string): BattleFighterSnapshot {
  const { stats, cost } = derive(f);
  const tracks: BattleTrack[] = stats.ORD ? [{ label: "ORD", count: stats.ORD }] : [];
  const loadoutLines = [
    ...(f.meleeWeapons.length ? f.meleeWeapons : ["V2-283" as const]),
    ...f.rangedWeapons,
    ...(f.armour ? [f.armour] : []),
  ].map(nameOf);
  for (const g of f.gear) {
    const name = nameOf(g.cardId);
    const nested = g.supportMountedWeaponId
      ? [nameOf(g.supportMountedWeaponId)]
      : (g.bomberPayloads?.flatMap((p) => (p ? [nameOf(p)] : [])) ?? []);
    loadoutLines.push(
      (g.count > 1 ? g.count + "× " : "") + name + (nested.length ? " → " + nested.join(", ") : ""),
    );
    if (stackable(g.cardId))
      tracks.push({ label: name.replace(" grenade", "").toUpperCase(), count: g.count });
    if (g.cardId === "V2-545" && nested.length)
      tracks.push({ label: "BOMBER PAYLOAD", count: nested.length });
  }
  if (f.skills.length) loadoutLines.push("Skills · " + f.skills.map(nameOf).join(", "));
  return {
    id,
    name: f.name,
    grade: f.grade,
    isLeader: f.isLeader,
    cost,
    stats,
    skills: [...f.skills],
    loadoutLines,
    tracks,
  };
}
export function snapshot(c: CustomCrew, prefix: "A" | "B" | "R"): BattleCrewSnapshot {
  return {
    sourceId: c.id,
    name: c.name,
    creditLimit: c.creditLimit,
    totalCost: total(c),
    warningCount: validate(c).warnings.length,
    fighters: c.fighters.map((f, i) => fighterSnapshot(f, prefix + (i + 1))),
  };
}

function unique<T extends { id: string }>(rows: T[]) {
  return (
    Array.isArray(rows) &&
    rows.every((r) => typeof r?.id === "string" && r.id.length > 0) &&
    new Set(rows.map((r) => r.id)).size === rows.length
  );
}
export function validStore(data: unknown): data is CustomCrewStoreState {
  const s = data as CustomCrewStoreState;
  const item = (id: CardId) => catalogue.find((c) => c.id === id);
  const weapons = (ids: CardId[]) =>
    Array.isArray(ids) && ids.every((id) => item(id)?.entryType === "Weapon");
  return (
    s?.version === 1 &&
    (s.lastSelectedId === null || typeof s.lastSelectedId === "string") &&
    unique(s.crews) &&
    s.crews.every(
      (c) =>
        typeof c.name === "string" &&
        typeof c.updatedAt === "string" &&
        typeof c.createdAt === "string" &&
        presets.includes(c.creditLimit) &&
        unique(c.fighters) &&
        c.fighters.every(
          (f) =>
            typeof f.name === "string" &&
            gradeIds.includes(f.grade) &&
            typeof f.isLeader === "boolean" &&
            statKeys.every(
              (k) => Number.isInteger(f.stats?.[k]) && f.stats[k] >= 0 && f.stats[k] <= 6,
            ) &&
            Array.isArray(f.skills) &&
            f.skills.every((id) => skills.some((c) => c.id === id)) &&
            new Set(f.skills).size === f.skills.length &&
            weapons(f.meleeWeapons) &&
            weapons(f.rangedWeapons) &&
            (f.armour === null || item(f.armour)?.entryType === "Armour") &&
            Array.isArray(f.gear) &&
            f.gear.every(
              (g) =>
                typeof g?.uid === "string" &&
                ["Equipment", "Deployable", "Turret"].includes(item(g.cardId)?.entryType ?? "") &&
                Number.isSafeInteger(g.count) &&
                g.count > 0 &&
                (g.bomberPayloads === undefined ||
                  (g.cardId === "V2-545" &&
                    Array.isArray(g.bomberPayloads) &&
                    g.bomberPayloads.length === 2 &&
                    g.bomberPayloads.every(
                      (id) =>
                        id === null ||
                        (typeof id === "string" && Object.hasOwn(BOMBER_PAYLOAD_PRICES, id)),
                    ))) &&
                (g.supportMountedWeaponId == null ||
                  (g.cardId === "V2-549" && mounts.some((m) => m.id === g.supportMountedWeaponId))),
            ),
        ),
    )
  );
}

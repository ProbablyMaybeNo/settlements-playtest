import { getCard, terms } from "../lib/rules";
import type { CardId } from "../types/vault";

export const crews = ["red", "blue"] as const;
export type Crew = (typeof crews)[number];
export const statCards = {
  STR: "V2-457",
  DEX: "V2-458",
  INT: "V2-460",
  AGI: "V2-459",
  NRV: "V2-461",
  MOV: "V2-462",
  WND: "V2-463",
  ARM: "V2-464",
  ORD: "V2-485",
} as const;

type Profile = {
  role: string;
  grade: CardId;
  job: string;
  stats: Record<keyof typeof statCards, number>;
  melee: CardId;
  ranged?: CardId;
  defence: string;
  armour?: CardId;
  equipment: { id: CardId; count: number }[];
  skills: CardId[];
  track?: { label: "ORD" | "SMOKE" | "MEDKIT"; count: number };
};

// v0.7 pp.23–24. MOV and WND already include Quick, Heavy and Tough.
const profiles: Profile[] = [
  {
    role: "LEADER",
    grade: "V2-033",
    job: "Mark targets for +2 friendly shooting and share Nerve on nearby Break tests.",
    stats: { STR: 2, DEX: 2, INT: 0, AGI: 0, NRV: 3, MOV: 6, WND: 2, ARM: 2, ORD: 2 },
    melee: "V2-511",
    ranged: "V2-293",
    defence: "1 die at STR 2",
    armour: "V2-254",
    equipment: [],
    skills: ["V2-314", "V2-316", "V2-346"],
    track: { label: "ORD", count: 2 },
  },
  {
    role: "VANGUARD",
    grade: "V2-032",
    job: "Flank at full speed while sneaking and defend with sword and shield.",
    stats: { STR: 0, DEX: 0, INT: 0, AGI: 4, NRV: 1, MOV: 8, WND: 1, ARM: 0, ORD: 1 },
    melee: "V2-286",
    defence: "5 dice at AGI 4",
    equipment: [{ id: "V2-256", count: 1 }],
    skills: ["V2-329", "V2-330"],
    track: { label: "ORD", count: 1 },
  },
  {
    role: "RIFLEMAN",
    grade: "V2-030",
    job: "Cover advances with a two-die assault rifle and two smoke grenades.",
    stats: { STR: 0, DEX: 2, INT: 0, AGI: 0, NRV: 0, MOV: 6, WND: 1, ARM: 2, ORD: 0 },
    melee: "V2-283",
    ranged: "V2-294",
    defence: "1 die at STR 0",
    armour: "V2-254",
    equipment: [{ id: "V2-258", count: 2 }],
    skills: [],
    track: { label: "SMOKE", count: 2 },
  },
  {
    role: "TECH",
    grade: "V2-031",
    job: "Hack terminals within 12″ without sight and automatically revive one Down ally in contact.",
    stats: { STR: 0, DEX: 1, INT: 2, AGI: 0, NRV: 0, MOV: 6, WND: 1, ARM: 0, ORD: 0 },
    melee: "V2-283",
    ranged: "V2-293",
    defence: "1 die at STR 0",
    equipment: [
      { id: "V2-261", count: 1 },
      { id: "V2-257", count: 1 },
    ],
    skills: [],
    track: { label: "MEDKIT", count: 1 },
  },
  {
    role: "BRUISER",
    grade: "V2-031",
    job: "Trade speed for a Piercing claymore and three defence dice.",
    stats: { STR: 2, DEX: 0, INT: 0, AGI: 0, NRV: 1, MOV: 4, WND: 1, ARM: 2, ORD: 0 },
    melee: "V2-570",
    defence: "3 dice at STR 2",
    armour: "V2-254",
    equipment: [],
    skills: [],
  },
  {
    role: "SCOUT",
    grade: "V2-030",
    job: "Flank at close range and seize objectives with a 12″ shotgun.",
    stats: { STR: 1, DEX: 1, INT: 0, AGI: 0, NRV: 0, MOV: 6, WND: 1, ARM: 0, ORD: 0 },
    melee: "V2-511",
    ranged: "V2-296",
    defence: "1 die at STR 1",
    equipment: [],
    skills: [],
  },
];

export function field(id: CardId, name: string) {
  const value = getCard(id)?.profile.find((item) => item.field === name)?.value;
  if (value === undefined) throw Error("Missing " + name + " for " + id);
  return value;
}

export function receipt(f: Profile) {
  return [
    ...[f.grade, f.ranged, f.armour, f.melee].flatMap((id) => (id ? [{ id, count: 1 }] : [])),
    ...f.equipment,
  ].map(({ id, count }) => ({
    id,
    count,
    credits: Number(field(id, "Credits")) * count,
  }));
}

export type Fighter = Profile & { cost: number; id: string; name: string; crew: Crew };
function crewSheet(crew: Crew, names: string[]): Fighter[] {
  return profiles.map((profile, i) => ({
    ...profile,
    cost: receipt(profile).reduce((sum, item) => sum + item.credits, 0),
    crew,
    id: crew[0].toUpperCase() + (i + 1),
    name: names[i],
  }));
}

export const rosters = {
  red: crewSheet("red", ["MARA", "JUNO", "PIKE", "REED", "ASH", "TAM"]),
  blue: crewSheet("blue", ["SOL", "KIT", "VALE", "INES", "BRAM", "DEE"]),
};
export const fighters = [...rosters.red, ...rosters.blue];

export function gradeName(id: CardId) {
  return getCard(id)!.profile[0].value.toUpperCase();
}

// Keep weapon summaries and variable-strength keywords (e.g. Parry 1) tied to the vault.
export function weaponProfile(id: CardId) {
  const fields = Object.fromEntries(getCard(id)!.profile.map(({ field, value }) => [field, value]));
  const range = fields.Range === "Melee" ? "" : ", " + fields.Range.replace(" inches", "″");
  const traits = fields.Characteristics === "None" ? [] : fields.Characteristics.split(", ");
  return {
    summary: `${fields.Dice} ATK, DMG ${fields.Damage}${range}`,
    keywords: traits.map((label) => ({ label, id: terms.get(label.replace(/ \d+$/, ""))!.id })),
  };
}

export const crewCost = (crew: Crew) => rosters[crew].reduce((sum, fighter) => sum + fighter.cost, 0);

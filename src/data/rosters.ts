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
  cost: number;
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
    cost: 180,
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
    cost: 145,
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
    cost: 120,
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
    cost: 120,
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
    cost: 120,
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
    cost: 65,
    stats: { STR: 1, DEX: 1, INT: 0, AGI: 0, NRV: 0, MOV: 6, WND: 1, ARM: 0, ORD: 0 },
    melee: "V2-511",
    ranged: "V2-296",
    defence: "1 die at STR 1",
    equipment: [],
    skills: [],
  },
];

export type Fighter = Profile & { id: string; name: string; crew: Crew };
function crewSheet(crew: Crew, names: string[]): Fighter[] {
  return profiles.map((profile, i) => ({
    ...profile,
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

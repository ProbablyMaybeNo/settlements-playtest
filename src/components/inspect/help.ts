import { getCard } from "@/lib/rules";
import type { CardId, GlossaryEntry } from "@/types/vault";

const definitions: Record<string, [CardId, string]> = {
  wnd: ["V2-463", "Wounds track health until Down at zero (normally 1, maximum 3 or 4 for a Leader)."],
  str: [
    "V2-139",
    "Stress ranges from 0 to 5, rises by 1 per hit before Injury, reduces tests and triggers Break at 2+ for eligible fighters in the End Phase.",
  ],
  act: [
    "V2-055",
    "Mark Activated after taking up to 1 Move and 1 Core in either order, then clear at the next round.",
  ],
  state: [
    "V2-117",
    "Cycle OK → Pinned (spend Move to stand) → Down (zero Wounds, record round) → Unconscious.",
  ],
  cond: [
    "V2-015",
    "Conditions are markers on the selected fighter, separate from wounds and activation.",
  ],
  ALERT: [
    "V2-061",
    "Spend Core or receive an Order to react during an enemy activation, keeping ALERT between rounds until spent or lost.",
  ],
  REACTED: ["V2-061", "This unit has used its reaction for this round."],
  AIM: ["V2-099", "Spend Core to add +2 to each hit die of the next attack."],
  HIDDEN: [
    "V2-154",
    "Usually untargetable beyond 12″ and −4 to hit within 12″ until revealed, for example by Observe.",
  ],
  MARKED: [
    "V2-316",
    "Friendly shooting gains +2 against this enemy, who loses Hidden (one mark per crew).",
  ],
  BROKEN: [
    "V2-150",
    "A Broken fighter costs its crew 1 Initiative and tests Rally instead of Break in the End Phase (1d20 + NRV − Stress ≥ 13).",
  ],
  BOLTING: [
    "V2-139",
    "Use the next activation to move up to twice MOVE towards safety out of enemy sight.",
  ],
  "BUGGING OUT": [
    "V2-139",
    "Severe morale failure forces flight towards the nearest reachable board edge.",
  ],
  CARRYING: ["V2-090", "Usually move at half speed and fight or shoot with only one one-handed weapon."],
  PINNED: ["V2-117", "Spend a Move action to stand and clear Pinned."],
  DOWN: [
    "V2-122",
    "Record the round at zero Wounds, then become Unconscious in the End Phase two rounds later unless revived.",
  ],
  UNCONSCIOUS: [
    "V2-122",
    "Remove the unit from play for this battle and record it for post-battle Injury.",
  ],
  "! BREAK TEST": [
    "V2-139",
    "At 2+ Stress in the End Phase roll 1d20 + NRV − Stress ≥ 13 to clear Stress, or Rally instead if already under a morale condition.",
  ],
  Credits: [
    "V2-025",
    "Credits buy fighters and gear, whose fielded value gives your Crew Rating (750 cr for starting crews).",
  ],
  Grade: [
    "V2-029",
    "Training grade sets base price, starting Stat points, skill limits and Order allowance.",
  ],
  ORD: [
    "V2-485",
    "Each Specialist and Veteran gets one single-use Order per battle to grant ALERT, plus one extra for the Leader.",
  ],
  MOV: ["V2-462", "Movement is inches per Move action, normally 6″ before skills and Heavy gear."],
  ARM: [
    "V2-464",
    "Subtract Armour (normally 2, 4 or 6 when worn) from Injury rolls with no separate save.",
  ],
};
definitions.WND = definitions.wnd;

export function helpEntry(term: string): GlossaryEntry {
  const [id, def] = definitions[term];
  return { id, def, term, name: getCard(id)!.name, kind: "condition" };
}

export function definition(entry: GlossaryEntry) {
  const card = getCard(entry.id)!;
  const stat = card.profile.find((p) => p.field === "Characteristic")?.value;
  if (stat && ["STR", "DEX", "INT", "AGI", "NRV"].includes(stat)) {
    const meaning = card.profile.find((p) => p.field === "Meaning")!.value;
    return meaning + " 1d20 + " + stat + " + modifiers − Stress ≥ 13";
  }
  const key = (
    { "V2-462": "MOV", "V2-463": "WND", "V2-464": "ARM", "V2-485": "ORD" } as Record<string, string>
  )[entry.id];
  return key ? definitions[key][1] : entry.def;
}

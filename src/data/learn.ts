import { getCard } from "../lib/rules";

export const lessons = [
  {
    title: "The core roll",
    formula: "1d20 + Stat + mods − Stress ≥ 13",
    text: "Add modifiers and aim for 13 or higher. A natural 1 fails and a natural 20 succeeds. In an opposed test both roll. Higher wins, ties favour the defender and there’s no 13+ target.",
    cards: ["017 Tests", "023 Opposed", "007 Measuring"],
  },
  {
    title: "Your crew & units",
    formula: "750 cr · 6 fighters · 5 Stats (0 to +6)",
    text: "Each matched crew has a Veteran Leader, a Specialist, two Fighters and two Recruits. Standard battles use 1,000–1,250 cr. Use STR for melee, DEX for shooting, INT for tech, AGI for movement and NRV for morale.",
    cards: ["015 Profile", "025 Credits", "029 Grades", "034 Crew rules", "037 Equipment"],
  },
  {
    title: "Setting up the table",
    formula: "48″ × 48″ · opposite 6″ zones · 6 rounds",
    text: "Agree on terrain, cover, sight lines and climbing. Mark the front 180° on each 28 mm base. Reveal crews and roll 1d20 each. High roll picks a zone, the other player deploys first. Alternate placing fighters.",
    cards: ["002 Models", "044 Setup", "046 Terrain"],
  },
  {
    title: "Playing a round",
    formula: "Initiative = 1d20 − Broken units",
    text: "Winner chooses who starts. Alternate one fighter at a time. Take 1 Move + 1 Core in either order, at most one attack. Sprint or Charge uses both. Spend Core for ALERT to react during an enemy activation, or give ALERT with a single-use Order.",
    cards: ["052 Initiative", "055 Actions", "061 ALERT", "485 Orders", "073 End Phase"],
  },
  {
    title: "Fighting, cover & wounds",
    formula: "Injury = 1d20 + Damage − Armour + mods ≥ 13",
    text: "Spend Core to shoot in forward sight and range (DEX, penalised by cover) or fight in melee (STR, or AGI if Agile). Roll the weapon dice, count 13+ and cancel melee successes. Each hit adds 1 Stress before Injury. No separate save. At zero Wounds go Down, then Unconscious two End Phases later unless revived.",
    cards: ["049 Cover", "097 Shoot", "106 Melee", "114 Injury", "117 Pinned", "122 Down"],
  },
  {
    title: "Stress, morale & winning",
    formula: "Break / Rally = 1d20 + NRV − Stress ≥ 13",
    text: "Stress (0–5) reduces tests. In the End Phase, eligible fighters with 2+ Stress test Break. Those already Broken or fleeing test Rally instead. Score objectives without needing kills. Finish on mission completion, the round limit (normally six) or withdrawal.",
    cards: ["139 Stress", "150 Rally", "153 Ending", "354 Victory"],
  },
].map(({ cards, ...step }) => ({
  ...step,
  cards: cards.map((reference) => {
    const card = getCard("V2-" + reference.slice(0, 3));
    if (!card) throw Error("Unknown lesson card " + reference);
    return { card, label: reference.slice(4) };
  }),
}));

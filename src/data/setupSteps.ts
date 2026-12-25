import { getCard } from "../lib/rules";
import type { Card } from "../types/vault";
import { statCards } from "./rosters";

export type SetupStep = {
  id: string;
  stepNumber: number;
  shortLabel: string;
  title: string;
  estimate: string;
  formula?: string;
  summary: string;
  checklist: string[];
  statChips?: (keyof typeof statCards)[];
  cards: { card: Card; label: string }[];
  links?: { href: string; label: string; primary?: boolean }[];
};

function reference(id: string, label: string) {
  const card = getCard(id);
  if (!card) throw new Error("Unknown setup card " + id);
  return { card, label };
}

const crews = "Red: MARA, JUNO, PIKE, REED, ASH, TAM · Blue: SOL, KIT, VALE, INES, BRAM, DEE";

export const setupSummary = "TEST BATTLE SETUP GUIDE · 6 STEPS · ~5 MIN";
export const setupSteps: SetupStep[] = [
  {
    id: "supplies",
    stepNumber: 1,
    shortLabel: "Supplies",
    title: "Gather what you need to play",
    estimate: "1 min",
    summary: "Everything for two players before opening the board.",
    checklist: [
      `Players & models: 2 players, 6 models or proxies each (starter 750 cr crews in /roster: ${crews}). Mark the front 180° on 28 mm bases.`,
      "Dice: d20s and a d6.",
      "Measure & templates: tape measure in inches, 3″ and 5″ circles + 8″ teardrop.",
      "Tokens & sheets: one crew sheet each (/roster/print or live /battle/scratchpad). For 6v6, bring 12 each of Activated, ALERT, Reacted, Stress (0–5), Pinned, Down (mark the round) and Unconscious. Bring about 4 each of Broken, Bolting, Bugging Out and Hidden, plus 2 Marked and 2 Carrying. Add Round (1–6), first-player and VP counters. Track Orders, Smoke and Medkit on the crew sheet.",
      "Terrain: household boxes/books work for cover and LoS blockers.",
    ],
    cards: [
      reference("V2-002", "Models"),
      reference("V2-007", "Measuring"),
      reference("V2-025", "Credits"),
    ],
    links: [
      { href: "/roster/print", label: "print crew sheets" },
      { href: "/battle/cheat-sheet", label: "open 1-page cheat sheet →" },
    ],
  },
  {
    id: "board",
    stepNumber: 2,
    shortLabel: "Board",
    title: "Build the 48″ × 48″ table",
    estimate: "2 min",
    formula: "48″ × 48″ · opposite 6″ zones · 6 rounds",
    summary: "Set up Lights at the Gate and agree on terrain before deployment.",
    checklist: [
      "Lay out a 48″ × 48″ play area with opposite 6″ deployment zones (south = Red, north = Blue in Lights at the Gate).",
      "Place dense terrain with cover, sight-line blockers, flanking routes and clear paths to objectives.",
      "Before deploying, agree what each piece blocks, gives cover for (Light/Heavy), or can be climbed.",
      "Mark interactive features for Lights at the Gate: Roller Gate G, Floodlights L, Terminals T1/T2, Objectives O1/O2, Supply Crate X.",
    ],
    cards: [
      reference("V2-044", "Setup"),
      reference("V2-046", "Terrain"),
      reference("V2-049", "Cover"),
    ],
    links: [{ href: "/battle/setup", label: "open interactive board setup →" }],
  },
  {
    id: "crews",
    stepNumber: 3,
    shortLabel: "Crews",
    title: "Reveal crews & know the core roll",
    estimate: "1 min",
    formula: "1d20 + Stat + mods − Stress ≥ 13",
    summary:
      "Add modifiers; a total of 13 or higher succeeds. Natural 1 fails and natural 20 succeeds. (Opposed tests: both roll, higher wins, ties favour the defender — no 13+ target.)",
    checklist: [
      `Take two matched 750 cr starting crews (${crews}). In /roster, [duplicate to customize] supports 750 / 1,000 / 1,250 cr. Each crew has 1 Veteran Leader, 1 Specialist, 2 Fighters and 2 Recruits (V2-034). Standard battles use 1,000–1,250 cr (V2-025).`,
      "Reveal all fighters, weapons, armour, equipment, skills and devices to your opponent.",
      "Know the 5 Stats: STR melee · DEX shooting · INT tech · AGI movement · NRV morale.",
    ],
    statChips: ["STR", "DEX", "INT", "AGI", "NRV", "MOV", "WND", "ARM", "ORD"],
    cards: [
      reference("V2-015", "Profile"),
      reference("V2-017", "Tests"),
      reference("V2-023", "Opposed"),
      reference("V2-029", "Grades"),
      reference("V2-034", "Crew rules"),
      reference("V2-037", "Equipment"),
    ],
    links: [{ href: "/roster", label: "inspect 2 pre-built crews →" }],
  },
  {
    id: "deploy",
    stepNumber: 4,
    shortLabel: "Deploy",
    title: "Roll for sides & place fighters",
    estimate: "1 min",
    summary: "Choose sides, then take turns placing fighters.",
    checklist: [
      "Both players roll 1d20 (reroll ties). Higher roller picks a deployment zone; the other player deploys first.",
      "Alternate placing one fighter wholly inside your 6″ zone and set its front 180° facing.",
      "Starting state: full Wounds, 0 Stress, Move + Core ready, Orders unspent, and no ALERT, Hidden or Marked.",
    ],
    cards: [reference("V2-044", "Setup"), reference("V2-002", "Models")],
  },
  {
    id: "round",
    stepNumber: 5,
    shortLabel: "Round 1",
    title: "How a turn runs",
    estimate: "1 min",
    formula: "Initiative = 1d20 − Broken units",
    summary: "Roll Initiative, activate fighters and resolve the End Phase.",
    checklist: [
      "Higher Initiative picks who goes first. Alternate activating 1 fighter at a time.",
      "Each fighter gets 1 Move + 1 Core in either order (max 1 attack; Sprint/Charge spends both). Spend Core for ALERT to react once on an enemy turn.",
      "Attacks: Shoot (DEX, cover penalises) or Melee (STR, or AGI if Agile). Roll weapon dice, count 13+; each hit adds 1 Stress before Injury (1d20 + Damage − Armour + mods ≥ 13). At 0 Wounds go Down.",
      "End Phase: advance Down timers, test Break/Rally (1d20 + NRV − Stress ≥ 13), score objectives, clear expired effects and restore actions.",
    ],
    cards: [
      reference("V2-052", "Initiative"),
      reference("V2-055", "Actions"),
      reference("V2-061", "ALERT"),
      reference("V2-097", "Shoot"),
      reference("V2-106", "Melee"),
      reference("V2-114", "Injury"),
      reference("V2-139", "Stress"),
      reference("V2-073", "End Phase"),
    ],
  },
  {
    id: "finish",
    stepNumber: 6,
    shortLabel: "Finish",
    title: "Winning & logging your test",
    estimate: "<1 min",
    summary: "Track victory points (VP) and record your result.",
    checklist: [
      "Battle ends after Round 6, on mission completion, or on withdrawal (from end of Round 2).",
      "Lights at the Gate (playtest fixture): +1 VP per uncontested objective per End Phase; +3 VP for carrying Supply Crate X to your deployment edge; losing all conscious fighters ends immediately.",
      "Open the live scratchpad during play, then press [f] feedback afterward to record your match and flagged cards.",
    ],
    cards: [
      reference("V2-150", "Rally"),
      reference("V2-153", "Ending"),
      reference("V2-354", "Victory"),
    ],
    links: [
      { href: "/battle/setup", label: "→ open battle setup checklist", primary: true },
      { href: "/battle/scratchpad", label: "→ open live scratchpad" },
    ],
  },
];

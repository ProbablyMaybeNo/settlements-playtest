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

export const setupSummary = "TEST BATTLE SETUP GUIDE · 6 STEPS · ~5 MIN";
export const setupSteps: SetupStep[] = [
  {
    id: "supplies",
    stepNumber: 1,
    shortLabel: "Supplies",
    title: "Gather what you need",
    estimate: "1 min",
    summary: "Lay these out before you build the board.",
    checklist: [
      "Players: 2. Models: 6 per player, miniatures or proxies, normally on 28 mm bases. Mark each base's front 180°.",
      "Crew sheets: one each. Print from /roster/print, or use /battle/scratchpad.",
      "Dice: d20s and a d6.",
      "Measuring: tape measure in inches, 3″ and 5″ circles, 8″ teardrop.",
      "Tokens: Activated, ALERT, Stress, Pinned, Down, Unconscious, a round counter (1–6), a first-player marker and VP counters.",
      "Terrain: boxes and books work.",
    ],
    cards: [reference("V2-002", "Models"), reference("V2-007", "Measuring")],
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
    summary: "Your first battle is Lights at the Gate.",
    checklist: [
      "Lay out 48″ × 48″. Mark opposite 6″ deployment zones (south = Red, north = Blue).",
      "Place dense terrain: cover, sight blockers, flanking routes. Keep paths to the objectives open.",
      "Before deploying, agree what each piece blocks, its cover (Light or Heavy), and if it can be climbed.",
      "Place O1, O2 and Supply Crate X. Mark G (closed), L (off), T1 and T2.",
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
    title: "Pick crews and reveal them",
    estimate: "1 min",
    summary: "Use the two starter crews for your first battle.",
    checklist: [
      "Take the two matched 750-Credit starting crews. Red: MARA, JUNO, PIKE, REED, ASH, TAM. Blue: SOL, KIT, VALE, INES, BRAM, DEE.",
      "Each crew: 1 Veteran Leader, 1 Specialist, 2 Fighters, 2 Recruits.",
      "Show your opponent every fighter, with its weapons, armour, equipment, skills and devices.",
    ],
    statChips: ["STR", "DEX", "INT", "AGI", "NRV", "MOV", "WND", "ARM", "ORD"],
    cards: [
      reference("V2-015", "Profile"),
      reference("V2-025", "Credits"),
      reference("V2-034", "Crew rules"),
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
      "Each player rolls 1d20; reroll ties. The higher roller picks a deployment zone. The other player places the first fighter.",
      "Take turns placing one fighter wholly inside your 6″ zone, and set its facing.",
      "Everyone starts at full Wounds, 0 Stress, Move and Core ready, Orders unspent, and no ALERT, Hidden or Marked.",
    ],
    cards: [reference("V2-044", "Setup"), reference("V2-002", "Models")],
  },
  {
    id: "round",
    stepNumber: 5,
    shortLabel: "Round 1",
    title: "Start round 1",
    estimate: "1 min",
    formula: "Initiative = 1d20 − Broken units",
    summary: "Roll Initiative, then take turns activating fighters.",
    checklist: [
      "Each player rolls 1d20 minus their Broken fighters (a morale condition). The higher roller chooses who goes first. Reroll ties in round 1.",
      "Take turns activating one fighter at a time: 1 Move action + 1 Core action, either order, at most 1 attack.",
      "Most rolls: 1d20 + Stat + modifiers − Stress. 13 or more succeeds.",
      "When every fighter has activated, play the End Phase, then start the next round.",
    ],
    cards: [
      reference("V2-052", "Initiative"),
      reference("V2-055", "Actions"),
      reference("V2-017", "Tests"),
      reference("V2-073", "End Phase"),
    ],
  },
  {
    id: "finish",
    stepNumber: 6,
    shortLabel: "Finish",
    title: "Score, win, and log your test",
    estimate: "<1 min",
    summary: "Track victory points (VP) as you play.",
    checklist: [
      "Each End Phase: 1 VP for each objective only your crew controls. Once per battle: +3 VP when a crate carrier touches your own deployment edge.",
      "After round 6, most VP wins. Equal VP is a draw. No conscious fighters left on the board: that crew loses at once.",
      "Use /battle/scratchpad during play. After the game, press [f] to log the result and any flagged cards.",
    ],
    cards: [reference("V2-153", "Ending"), reference("V2-354", "Victory")],
    links: [
      { href: "/battle/setup", label: "→ open battle setup checklist", primary: true },
      { href: "/battle/scratchpad", label: "→ open live scratchpad" },
    ],
  },
];

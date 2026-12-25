import meta from "./generated/meta.json";

export const steps = [
  {
    title: "Step 1 of 3 — Play Each Round (Initiative & Activations)",
    items: [
      [
        "Roll Initiative: Each player rolls 1d20 − number of Broken units in their crew. Higher roller chooses who goes first. Ties in Round 1 reroll; in later rounds, the player who did not go first last round chooses (V2-052).",
      ],
      [
        "Alternate activations: Activate one fighter at a time. Each fighter gets 1 Move action + 1 Core action in either order (max 1 attack per activation; Sprint, Charge, and Aerial Assault spend Move + Core; unused actions are lost) (V2-055).",
        "Move actions: Move, Climb, Jump, Sneak, Recover.",
        "Core actions: Attack, Interact, Hack, Repair, Loot, Secure, Hide, Deploy, Revive, ALERT, Observe, Reload, Rally, Use Item, Disengage, Carry.",
      ],
      [
        "Reactions: A fighter with an ALERT token may react during an enemy activation (once per round, does not spend Move/Core, cannot trigger another reaction) (V2-055, V2-007).",
      ],
      [
        "Measuring & declaring: Measure between bases (you may measure before choosing an action); declare targets, dice allocations, and choices before rolling (V2-007).",
      ],
    ],
  },
  {
    title: "Step 2 of 3 — Core Rolls & End Phase",
    items: [
      [
        "Ordinary tests: Roll 1d20 + Stat + modifiers − Stress. 13+ succeeds; natural 1 always fails, natural 20 always succeeds. Skill and equipment modifier categories each cap at ±4, but different categories stack; Injury, Initiative, and distance rolls ignore Stress (V2-017).",
      ],
      [
        "End Phase (exact 6-step order per V2-073):",
        "Resolve round-end effects.",
        "Advance Down timers.",
        "Make each eligible unit's Break or Rally test (subtracts Stress).",
        "Score objectives & remove expired temporary effects (smoke, fire, gas).",
        "Restore Move and Core actions.",
        "Check whether the battle ends (standard battle ends after Round 6).",
      ],
      [
        "Next round refresh: Keep unspent ALERT tokens; clear Activated/Reacted markers and reset once-per-round abilities at the start of the next round (V2-073, V2-052).",
      ],
    ],
  },
  {
    title: "Step 3 of 3 — Ending the Battle & Submitting Feedback",
    items: [
      [
        "Victory & ending: Standard battles end after Round 6, when the scenario completes, or on withdrawal (V2-153). Every mission provides non-killing primary and secondary scoring routes (V2-354). (Playtest fixture note: in Lights at the Gate, Primary = 1 VP per uncontested objective per End Phase; Secondary = +3 VP for carrying the Supply Crate to your deployment edge; losing all conscious fighters ends the game immediately.)",
      ],
      [
        "Withdrawal: From the end of Round 2 onward, a player may declare withdrawal (counts as a loss; earlier only if both agree). If the opponent agrees, stop immediately; otherwise withdrawing units exit via any board edge (V2-153).",
      ],
      [
        "After the game: Tap [f] feedback to log your rounds played, winner, 1–5 ratings, and balance notes, plus any rule cards you flagged with [g].",
      ],
    ],
  },
];
export type EquipmentText = (string | { href: `/${string}` })[];
type EquipmentBlock = { label: [string, ...EquipmentText]; text: EquipmentText };

export const equipment: [string, string | EquipmentBlock[]][] = [
  ["Miniatures", "2 players, 6 models or proxies each. Mark the front 180° on 28 mm bases."],
  ["Dice", "d20s and a d6."],
  ["Measuring tool", "Tape measure in inches."],
  ["Templates", "3″ and 5″ circles and an 8″ teardrop."],
  ["Table & terrain", "48″ × 48″ with cover and clear routes. Boxes and books work."],
  [
    "Rosters & tokens",
    [
      {
        label: ["Crews:"],
        text: [
          "Open ",
          { href: "/roster" },
          " to pick a pre-built 750cr crew (Red: MARA, JUNO, PIKE, REED, ASH, TAM; Blue: SOL, KIT, VALE, INES, BRAM, DEE) or click [duplicate to customize] to build a 750 / 1,000 / 1,250cr custom crew. Print sheets at ",
          { href: "/roster/print" },
          ", then choose crews at ",
          { href: "/battle/setup" },
          ".",
        ],
      },
      {
        label: ["Tokens (physical or ", { href: "/battle/scratchpad" }, "):"],
        text: [
          "Round counter (1–6), first-player marker, and VP tracker. ",
          "Per fighter: Activated, ALERT, Reacted, Stress (0–5), Pinned, Down (mark round), and Unconscious. ",
          "Also keep Broken, Bolting, Bugging Out, Hidden, Marked (1 per crew), and Carrying (Supply Crate). ",
          "Track Orders, Smoke grenades, and Medkit/revival on the roster sheet. ",
          "Optional only if fielded: On Fire/Burning, Poisoned, Stunned, Grappled, face-down device/mine, turret/beacon Ready, Retrieve, and 3″/5″ Smoke. ",
          "No Aim tokens (retired).",
        ],
      },
    ],
  ],
];
export const fallback = {
  battles: 0,
  target: 20,
  reviewed: 0,
  rules: meta.ruleCount,
  resolved: 0,
  flags: 0,
  live: false,
};

// Lights at the Gate, v0.7 pp.18–19.
export const scenario = {
  title: "Lights at the Gate",
  intro: "Your first battle. Two matched crews, one supply crate, a gate and a bank of floodlights.",
  override: "Scenario rules override the defaults.",
  rules: ["V2-044", "V2-454", "V2-046"],
  fixture:
    "This scenario is a new test fixture, not a rule card. The crate’s 3 VP and the “no conscious fighters” loss are suggestions for this test.",
  board:
    "48 × 48 inches, 6-inch grid, coordinates from the lower-left (Red’s left). Copy it approximately with your own terrain. Red deploys in the southern 6″, Blue in the northern 6″.",
  markers: [
    [
      "B1–B6",
      "Buildings",
      "As drawn",
      "–",
      "Solid, 3″ high, flat climbable roofs, no interiors. Block sight and movement.",
    ],
    [
      "▬",
      "Low barricades",
      "As drawn",
      "–",
      "1″ high. Spend 2″ of movement to cross. Light cover behind.",
      "V2-049",
    ],
    [
      "G",
      "Roller gate",
      "x 32, y 22–26",
      "Closed",
      "In a solid fence from y 16 to 32. Closed, it blocks sight and movement. Control on the gate’s west face.",
      "V2-181",
    ],
    [
      "L",
      "Floodlights",
      "Panel (14, 24)",
      "Off",
      "Lights the 6″ circle on O1. When on, no one inside can be Hidden.",
      "V2-191",
    ],
    ["T1, T2", "Terminals", "(24, 18), (24, 30)", "Ready", "Both link to G and L.", "V2-165"],
    ["O1, O2", "Objectives", "(8, 24), (40, 24)", "–", "6″-diameter ground-level areas.", "V2-454"],
    ["X", "Supply crate", "(24, 24)", "–", "A 2″ object anyone can Carry.", "V2-090"],
  ],
  steps: [
    [
      "Build the board",
      "Build from the map. Agree what each piece blocks, what gives cover and what can be climbed. Keep routes to both objectives and the crate open.",
    ],
    ["Mark the features", "Mark G, L, T1, T2 and their starting states where both players can see them."],
    ["Place objectives and crate", "Place O1, O2 and the crate X."],
    [
      "Take crew sheets",
      "Each player takes a crew sheet (Red or Blue). Reveal fighters, weapons, gear and skills. Mark each model’s front arc.",
    ],
    [
      "Choose deployment zones",
      "Roll a d20 each (reroll ties). The higher roller picks a deployment zone. The other player deploys first.",
    ],
    ["Deploy", "Alternate placing one fighter wholly inside your zone, and set its facing."],
    [
      "Ready",
      "Everyone starts at full Wounds, 0 Stress, with Move and Core, all Orders unspent, and no ALERT, Aim, Hidden or Marked. Roll initiative and start round 1.",
    ],
  ],
  sections: [
    {
      title: "Operating G and L",
      ids: ["V2-162", "V2-165", "V2-261"],
      lines: [
        "At the physical control (in contact), Interact automatically, unless closing the gate onto someone (then test first, see OI-4).",
        "From T1 or T2, Hack with an INT test. Reed and Ines can do it from 12″ with their hacking kits.",
        "Closing the gate on a fighter Displaces it up to 2″. The gate does not Crush.",
      ],
    },
    {
      title: "Primary · Hold the yard",
      ids: ["V2-454"],
      lines: [
        "At each End Phase, score 1 VP for each objective your crew alone controls. A fighter counts if its base overlaps the area and it is conscious, not Captured and free of morale conditions. Pinned fighters count. If both crews are present, the objective is contested and nobody scores.",
      ],
    },
    {
      title: "Secondary · Get the crate home",
      ids: ["V2-090"],
      lines: [
        "Carry the crate (Core + STR test, half speed). When its carrier touches your own deployment edge, remove both and gain +3 VP, once per battle. The carrier is safe and plays no further part. A carrier going Down drops the crate in contact.",
      ],
    },
    {
      title: "Ending & winning",
      ids: ["V2-153"],
      lines: [
        "After round 6, most VP wins. Equal VP is a draw. A crew with no conscious fighters left on the board loses at once.",
        "From the end of round 2 (earlier only if both agree) a player may withdraw. It counts as a loss. If the opponent agrees, stop. Otherwise keep playing while the withdrawing fighters leave by any edge.",
      ],
    },
    {
      title: "Crews & after the game",
      ids: ["V2-025", "V2-034"],
      lines: [
        "Two matched 750-Credit starting crews. Each has one Veteran, one Specialist, two Fighters and two Recruits.",
        "Fill in the battle report together, then a feedback sheet each. Reset both crews. Nothing carries over.",
      ],
    },
  ],
} as const;

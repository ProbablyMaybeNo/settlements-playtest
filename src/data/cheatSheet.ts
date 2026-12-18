// Packet p.20. References are grouped by topic, with the primary flag target first unless overridden.
export const cheatSheet = [
  {
    title: "Round",
    ids: ["V2-052"],
    steps: [
      "Initiative: d20 − Broken; high roller chooses",
      "Activations: alternate, one fighter each",
      "End Phase (below)",
    ],
  },
  {
    title: "Each activation",
    ids: ["V2-055"],
    text: "1 Move + 1 Core, either order. 1 attack max. Sprint and Charge use both. Unused actions are lost.",
  },
  {
    title: "Actions",
    ids: ["V2-078", "V2-084", "V2-093", "V2-106", "V2-082", "V2-162", "V2-165", "V2-090", "V2-131", "V2-248"],
    actions: {
      Move: [
        "Move",
        "Sneak ½ MOVE, stay Hidden",
        "Climb ½ speed + AGI",
        "Jump ≤3″ free, ≤6″ AGI",
        "Recover: stand up from Pinned",
      ],
      Core: [
        "Shoot / Fight / Shove · Aim +2",
        "ALERT · Hide / Observe · Mark Target",
        "Interact / Hack / Repair · Carry / Loot",
        "Revive (medkit) / Rally · Disengage",
        "Use Item: smoke grenade",
      ],
      Both: ["Sprint 2× MOVE, no attack", "Charge MOVE + d6, +1 die", "Aerial Assault"],
    },
  },
  {
    title: "Three rolls",
    ids: ["V2-017"],
    formulas: [
      "Test / hit: d20 + Stat + mods − Stress ≥ 13",
      "Injury: d20 + DMG − ARM ≥ 13",
      "Break / Rally: d20 + NRV − Stress ≥ 13",
    ],
    text: "Natural 1 fails, natural 20 succeeds (a critical in melee).",
  },
  {
    title: "To hit",
    ids: ["V2-097", "V2-099", "V2-049", "V2-074", "V2-154"],
    text: "Light cover −2 · Heavy −4 · Pinned/Down in cover, extra −2 · visible Down −2 · Hidden −4, ≤12″ only · Aim +2 · Marked +2 · Pinned target in melee +2 · Stress −1 each",
  },
  {
    title: "Every hit",
    ids: ["V2-114", "V2-117", "V2-122", "V2-126"],
    steps: ["+1 Stress", "Injury roll", "Wound lost → Pinned, or Down at 0"],
    text: "Down → Unconscious at the End Phase two rounds later. Medkit revives.",
  },
  {
    title: "Reactions (spend ALERT)",
    ids: ["V2-061", "V2-065", "V2-485"],
    text: "Once per fighter per round. When an enemy starts or ends its activation in your arc: one Move or Core action. Return Fire when shot. Shoot a charger first. Dive 3″, then Pinned. Orders give ALERT within 12″.",
  },
  {
    title: "End Phase",
    flagId: "V2-073",
    ids: ["V2-150"],
    steps: [
      "Round-end effects",
      "Down timers",
      "Break (2+ Stress) or Rally",
      "Score; clear smoke",
      "Refresh Move + Core",
      "Battle over? (round 6)",
    ],
  },
  {
    title: "Failed Break",
    ids: ["V2-139"],
    text: "1–2 Stress: Broken + Pinned. 3–4: Bolting, flee to cover. 5: Bugging Out, head for the edge. No reactions, scoring or contesting while affected.",
  },
] as const;

// The v0.7 Lights at the Gate scenario ends after six rounds.
export const intro = {
  overview: "Settlements is a near-future, post-apocalyptic skirmish game. Each player commands a small crew of everyday people fighting over what is left on dense, interactive battlefields.",
  session: [
    ["players", "2 (one 6-fighter crew each)"],
    ["reading", "~30 min"],
    ["battle", "90–120 min incl. setup"],
    ["scenario", "Lights at the Gate (48″×48″)"],
  ],
  pillars: [
    "battlefield is the weapon (gates, lights)",
    "combat is brutal and consequential",
    "civilians, not superheroes",
    "scars tell the story",
    "simple rules, complex outcomes (1 d20 test)",
  ],
  flow: [
    ["set up", "dense board, markers, deploy"],
    ["initiative", "d20 − Broken, winner picks first"],
    ["activate", "alternate 1 fighter, Move + Core"],
    ["end phase", "check Down, Stress, VP, clean up"],
    ["win", "most VP after rnd 6 or last crew"],
  ],
} as const;

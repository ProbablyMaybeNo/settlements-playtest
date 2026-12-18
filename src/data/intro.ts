// Tester packet v0.7, pages 1 and 4.
export const intro = {
  tagline: "A miniature skirmish game about ordinary people fighting for what they have built.",
  overview:
    "Settlements is a near-future, post-apocalyptic skirmish game. Each player commands a small crew of everyday people (a medic, a mechanic, a kid who can run) fighting over what is left on dense, interactive battlefields. Battles are fast and bloody, but going down is not automatic death, and what your crew brings home matters as much as winning.",
  session: [
    ["Players", "2, one crew each (6 fighters)"],
    ["Reading", "About 30 minutes"],
    ["First battle", "90–120 minutes including setup"],
  ],
  pillars: [
    [
      "The battlefield is the weapon.",
      "Doors, gates, lights, lifts and terminals are part of the fight. Opening a route or blinding a sniper can beat shooting someone.",
    ],
    [
      "Combat is brutal and consequential.",
      "Exposure gets people hurt, even veterans. Armour and support help, but casualties, Stress and rescues keep every exchange tense.",
    ],
    [
      "Civilians, not superheroes.",
      "Fighters are ordinary people who become specialists. Positioning, teamwork and judgement matter more than stats.",
    ],
    [
      "Scars tell the story.",
      "Crews carry injuries, experience and memorable escapes from one battle to the next.",
    ],
    [
      "Simple rules, complex outcomes.",
      "One d20 test covers almost everything. Depth comes from choices and how rules interact.",
    ],
  ],
  flow: [
    ["Set up", "Build a dense board, mark its interactive features, place objectives, deploy."],
    ["Initiative", "Roll off each round. The winner chooses who acts first."],
    ["Activate", "Players alternate, one fighter at a time: one Move and one Core action each."],
    ["React", "Fighters on ALERT can interrupt enemy activations: shoot back, dive, move."],
    ["End phase", "Casualties worsen, nerves are tested, objectives score. Repeat for six rounds."],
  ],
  objective:
    "Winning is about objectives. Every mission must offer a way to succeed without killing anyone",
} as const;

export const scratchpadLegend = [
  {
    term: "rnd 01/06",
    meaning: "Current round. A standard battle ends after round six unless the scenario says otherwise.",
    cardId: "V2-073",
  },
  {
    term: "< prev / next >",
    meaning: "Back or forward one round. next > clears Activated and Reacted markers and returns to the Initiative phase (unspent ALERT is kept unless the fighter went Down).",
    cardId: "V2-052",
  },
  {
    term: "INIT",
    meaning: "Initiative. Each player rolls 1d20 minus the number of Broken units in their crew; the higher roller chooses who goes first.",
    cardId: "V2-052",
  },
  {
    term: "ACT",
    meaning: "Activations. Players take turns activating one unit at a time; each unit activates once per round.",
    cardId: "V2-055",
  },
  {
    term: "END",
    meaning: "End Phase. End-of-round effects, advance Down timers, Break/Rally tests, score objectives, restore actions, check whether the battle ends.",
    cardId: "V2-073",
  },
  {
    term: "first: < RED | BLUE >",
    meaning: "Which crew acts first this round.",
    cardId: "V2-052",
  },
  {
    term: "RED VP / BLUE VP",
    meaning: "Victory Points per crew; [+] / [-] change them.",
    cardId: "V2-354",
  },
  {
    term: "crate: [ ]",
    meaning: "Tick when a crew scored the Supply Crate secondary (+3 VP, once per battle). Playtest fixture.",
    cardId: null,
  },
  {
    term: "[r] reset",
    meaning: "Start the tracker over (asks for confirmation).",
    cardId: null,
  },
  {
    term: "RED CREW (n/m active)",
    meaning: "Fighters in that crew who still have Wounds and are not Down or Unconscious.",
    cardId: "V2-122",
  },
  {
    term: "fighter · ▸",
    meaning: "Fighter name; ▸ marks the selected fighter, whose condition tags show below.",
    cardId: null,
  },
  {
    term: "wnd",
    meaning: "Wounds remaining out of starting Wounds. █ = a Wound still held, ░ = a Wound lost. At 0 Wounds the fighter is Down.",
    cardId: "V2-463",
  },
  {
    term: "str",
    meaning: "Stress, 0 to 5. █ = Stress gained. Each hit gives 1 Stress; Stress is subtracted from ordinary tests and attacks.",
    cardId: "V2-139",
  },
  {
    term: "act",
    meaning: "◌ACT = not yet activated this round; ●ACT = activated this round. Each unit activates once per round.",
    cardId: "V2-055",
  },
  {
    term: "state · ●OK",
    meaning: "Standing and able to act normally. Tap to change.",
    cardId: null,
  },
  {
    term: "●PIN",
    meaning: "Pinned. May spend its Move action to stand up; Pinned is removed when it stands.",
    cardId: "V2-117",
  },
  {
    term: "✗DOWN",
    meaning: "Down (0 Wounds); the round is recorded (R3). At the End Phase two rounds later it becomes Unconscious.",
    cardId: "V2-122",
  },
  {
    term: "✗UNCON",
    meaning: "Unconscious. Removed from the board; cannot act or be revived this battle.",
    cardId: "V2-122",
  },
  {
    term: "cond",
    meaning: "Round the fighter went Down, plus active condition tags; – = none.",
    cardId: "V2-015",
  },
  {
    term: "✗ OUT",
    meaning: "The fighter has 0 Wounds.",
    cardId: "V2-122",
  },
  {
    term: "! BREAK TEST",
    meaning: "Reminder: the fighter has 2+ Stress. At the End Phase a fighter with 2+ Stress and no morale condition makes a Break test.",
    cardId: "V2-139",
  },
  {
    term: "down R3",
    meaning: "The round this fighter went Down.",
    cardId: "V2-122",
  },
  {
    term: "ALERT",
    meaning: "Holds an ALERT token, letting the unit react during an enemy activation. One token max; kept between rounds until spent or lost.",
    cardId: "V2-061",
  },
  {
    term: "REACTED",
    meaning: "Already reacted this round (once per round). Cleared at the start of the next round.",
    cardId: "V2-061",
  },
  {
    term: "HIDDEN",
    meaning: "Is Hidden after a Hide action.",
    cardId: "V2-154",
  },
  {
    term: "MARKED",
    meaning: "Marked (e.g. by a Surveillance drone or Sentry beacon): friendly shooting gains +2; the target loses Hidden and cannot Hide.",
    cardId: "V2-544",
  },
  {
    term: "BROKEN",
    meaning: "Morale condition: can only Rally itself until its Stress reaches 0.",
    cardId: "V2-139",
  },
  {
    term: "BOLTING",
    meaning: "Morale condition: next activation moves up to twice MOVE towards safety outside enemy line of sight.",
    cardId: "V2-139",
  },
  {
    term: "BUGGING (BUGGING OUT)",
    meaning: "Morale condition: moves towards the nearest reachable board edge.",
    cardId: "V2-139",
  },
  {
    term: "CARRYING",
    meaning: "Carrying a load (e.g. the Supply Crate or a Down unit); moves at half speed.",
    cardId: "V2-090",
  },
  {
    term: "ORD ● ●",
    meaning: "Orders left for this fighter. Each Order is single-use and never refreshes.",
    cardId: "V2-485",
  },
  {
    term: "SMOKE ● ●",
    meaning: "Smoke grenades left (single-use each).",
    cardId: "V2-258",
  },
  {
    term: "MEDKIT ●",
    meaning: "Medkit left (single-use).",
    cardId: "V2-257",
  },
] as const;

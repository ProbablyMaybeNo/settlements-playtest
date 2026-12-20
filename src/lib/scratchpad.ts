import { crews, fighters, type Crew } from "../data/rosters";

export const phases = ["INITIATIVE", "ACTIVATIONS", "END PHASE"] as const;
export const casualties = ["OK", "PINNED", "DOWN", "UNCONSCIOUS"] as const;
export const conditions = [
  "ALERT",
  "REACTED",
  "AIM",
  "HIDDEN",
  "MARKED",
  "BROKEN",
  "BOLTING",
  "BUGGING OUT",
  "CARRYING",
] as const;
type Condition = (typeof conditions)[number];
type Phase = (typeof phases)[number];

export interface RecordSheet {
  activated: boolean;
  wounds: number;
  stress: number;
  casualty: (typeof casualties)[number];
  downRound: number | null;
  conditions: Condition[];
  spent: boolean[];
}

export interface Game {
  version: 1;
  round: number;
  phase: Phase;
  firstPlayer: Crew | null;
  vp: Record<Crew, number>;
  crateScored: Record<Crew, boolean>;
  fighters: Record<string, RecordSheet>;
}

export function initialGame(): Game {
  return {
    version: 1,
    round: 1,
    phase: phases[0],
    firstPlayer: null,
    vp: { red: 0, blue: 0 },
    crateScored: { red: false, blue: false },
    fighters: Object.fromEntries(
      fighters.map((f) => [
        f.id,
        {
          activated: false,
          wounds: f.stats.WND,
          stress: 0,
          casualty: "OK",
          downRound: null,
          conditions: [],
          spent: Array(f.track?.count ?? 0).fill(false),
        },
      ]),
    ),
  };
}

type Action =
  | { type: "reset" | "resetRound" | "nextRound" | "nextPhase" }
  | { type: "phase"; phase: Phase }
  | { type: "first" | "crate"; crew: Crew }
  | { type: "round"; value: number }
  | { type: "vp"; crew: Crew; value: number }
  | { type: "activate" | "casualty"; id: string }
  | { type: "wounds" | "stress" | "spent"; id: string; value: number }
  | { type: "condition"; id: string; condition: Condition };

const clamp = (n: number, max: number) => Math.max(0, Math.min(n, max));
// V2-073 clears Reacted. Unspent ALERT and Aim survive the round
// boundary unless the fighter went Down (V2-061, V2-099, V2-122).
function carryConditions(f: RecordSheet) {
  const down = !f.wounds || f.casualty === "DOWN" || f.casualty === "UNCONSCIOUS";
  return f.conditions.filter((c) => c !== "REACTED" && !(down && (c === "ALERT" || c === "AIM")));
}

export function reduceGame(game: Game, action: Action): Game {
  switch (action.type) {
    case "reset":
      return initialGame();
    case "phase":
      return { ...game, phase: action.phase };
    case "nextPhase":
      return game.phase === "END PHASE"
        ? reduceGame(game, { type: "nextRound" })
        : { ...game, phase: phases[phases.indexOf(game.phase) + 1] };
    case "round":
      return { ...game, round: Math.max(1, clamp(action.value, 6)) };
    case "resetRound":
    case "nextRound": {
      const advance = action.type === "nextRound";
      if (advance && game.round === 6) return game;
      return {
        ...game,
        round: game.round + Number(advance),
        phase: advance ? phases[0] : game.phase,
        fighters: Object.fromEntries(
          Object.entries(game.fighters).map(([id, f]) => [
            id,
            {
              ...f,
              activated: false,
              conditions: carryConditions(f),
            },
          ]),
        ),
      };
    }
    case "first":
      return { ...game, firstPlayer: game.firstPlayer === action.crew ? null : action.crew };
    case "vp":
      return { ...game, vp: { ...game.vp, [action.crew]: Math.max(0, action.value) } };
    case "crate":
      return {
        ...game,
        crateScored: { ...game.crateScored, [action.crew]: !game.crateScored[action.crew] },
      };
  }
  const f = { ...game.fighters[action.id] };
  switch (action.type) {
    case "activate":
      f.activated = !f.activated;
      break;
    case "casualty":
      f.casualty = casualties[(casualties.indexOf(f.casualty) + 1) % casualties.length];
      f.downRound = f.casualty === "DOWN" ? game.round : null;
      break;
    case "condition":
      f.conditions = f.conditions.includes(action.condition)
        ? f.conditions.filter((c) => c !== action.condition)
        : [...f.conditions, action.condition];
      break;
    case "spent":
      f.spent = f.spent.map((used, i) => (i === action.value ? !used : used));
      break;
    case "wounds":
      f.wounds = clamp(action.value, fighters.find((p) => p.id === action.id)!.stats.WND);
      break;
    case "stress":
      f.stress = clamp(action.value, 5);
      break;
  }
  return { ...game, fighters: { ...game.fighters, [action.id]: f } };
}

const validNumber = (n: number, min: number, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(n) && n >= min && n <= max;
export function isBits(value: unknown, size: number): value is boolean[] {
  return Array.isArray(value) && value.length === size && value.every((v) => typeof v === "boolean");
}

export function isGame(value: unknown): value is Game {
  const g = value as Game;
  return (
    g?.version === 1 &&
    validNumber(g.round, 1, 6) &&
    phases.includes(g.phase) &&
    (g.firstPlayer === null || crews.includes(g.firstPlayer)) &&
    crews.every((c) => validNumber(g.vp?.[c], 0) && typeof g.crateScored?.[c] === "boolean") &&
    Object.keys(g.fighters ?? {}).length === fighters.length &&
    fighters.every((p) => {
      const f = g.fighters[p.id];
      return (
        typeof f?.activated === "boolean" &&
        validNumber(f.wounds, 0, p.stats.WND) &&
        validNumber(f.stress, 0, 5) &&
        casualties.includes(f.casualty) &&
        (f.casualty === "DOWN"
          ? f.downRound !== null && validNumber(f.downRound, 1, 6)
          : f.downRound === null) &&
        Array.isArray(f.conditions) &&
        f.conditions.every((c) => conditions.includes(c)) &&
        new Set(f.conditions).size === f.conditions.length &&
        isBits(f.spent, p.track?.count ?? 0)
      );
    })
  );
}

export function battleStarted(game: Game) {
  return (
    game.round !== 1 ||
    game.phase !== phases[0] ||
    game.firstPlayer !== null ||
    crews.some((c) => game.vp[c] > 0 || game.crateScored[c]) ||
    fighters.some(({ id, stats }) => {
      const f = game.fighters[id];
      return (
        f.activated ||
        f.wounds !== stats.WND ||
        f.stress > 0 ||
        f.casualty !== "OK" ||
        f.conditions.length > 0 ||
        f.spent.some(Boolean)
      );
    })
  );
}

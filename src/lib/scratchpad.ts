import {
  snapshot,
  template,
  gradeIds,
  statKeys,
  presets,
  type BattleCrewSnapshot,
  type CustomCrew,
} from "./crew";
import { crews, type Crew } from "../data/rosters";

export const phases = ["INITIATIVE", "ACTIVATIONS", "END PHASE"] as const;
export const casualties = ["OK", "PINNED", "DOWN", "UNCONSCIOUS"] as const;
export const conditions = [
  "ALERT",
  "REACTED",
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

export interface GameV2 {
  crews: Record<Crew, BattleCrewSnapshot>;
  version: 2;
  round: number;
  phase: Phase;
  firstPlayer: Crew | null;
  vp: Record<Crew, number>;
  crateScored: Record<Crew, boolean>;
  fighters: Record<string, RecordSheet>;
}

export type Game = GameV2;
export type GameV1 = Omit<Game, "version" | "crews"> & { version: 1 };
const profiles = (game: Game) => crews.flatMap((side) => game.crews[side].fighters);
export function initialGame(a?: CustomCrew, b?: CustomCrew): Game {
  // Preserve the original packet IDs for legacy quick play.
  const red = snapshot(a ?? template("red"), a ? "A" : "R"),
    blue = snapshot(b ?? template("blue"), "B");
  if (red.sourceId === blue.sourceId) {
    red.name += " (A)";
    blue.name += " (B)";
  }

  return {
    version: 2,
    crews: { red, blue },
    round: 1,
    phase: phases[0],
    firstPlayer: null,
    vp: { red: 0, blue: 0 },
    crateScored: { red: false, blue: false },
    fighters: Object.fromEntries(
      [...red.fighters, ...blue.fighters].map((f) => [
        f.id,
        {
          activated: false,
          wounds: f.stats.WND,
          stress: 0,
          casualty: "OK",
          downRound: null,
          conditions: [],
          spent: Array(f.tracks.reduce((s, t) => s + t.count, 0)).fill(false),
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
// V2-073 clears Reacted. Unspent ALERT survives the round
// boundary unless the fighter went Down (V2-061, V2-122).
function carryConditions(f: RecordSheet) {
  const down = !f.wounds || f.casualty === "DOWN" || f.casualty === "UNCONSCIOUS";
  return f.conditions.filter((c) => c !== "REACTED" && !(down && c === "ALERT"));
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
      f.wounds = clamp(action.value, profiles(game).find((p) => p.id === action.id)!.stats.WND);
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
    g?.version === 2 &&
    crews.every((side) => {
      const team = g.crews?.[side];
      return (
        typeof team?.name === "string" &&
        typeof team.sourceId === "string" &&
        presets.includes(team.creditLimit) &&
        validNumber(team.totalCost, 0) &&
        validNumber(team.warningCount, 0) &&
        Array.isArray(team.fighters) &&
        team.fighters.every(
          (p, i) =>
            (p?.id === (side === "red" ? "A" : "B") + (i + 1) ||
              (side === "red" && p?.id === "R" + (i + 1))) &&
            typeof p.name === "string" &&
            gradeIds.includes(p.grade) &&
            typeof p.isLeader === "boolean" &&
            validNumber(p.cost, 0) &&
            ([...statKeys, "MOV", "ARM", "ORD"] as const).every((k) => validNumber(p.stats?.[k], 0)) &&
            validNumber(p.stats?.WND, 1, 4) &&
            Array.isArray(p.skills) &&
            Array.isArray(p.loadoutLines) &&
            p.loadoutLines.every((l) => typeof l === "string") &&
            Array.isArray(p.tracks) &&
            p.tracks.every((t) => typeof t?.label === "string" && validNumber(t.count, 1)),
        )
      );
    }) &&
    validNumber(g.round, 1, 6) &&
    phases.includes(g.phase) &&
    (g.firstPlayer === null || crews.includes(g.firstPlayer)) &&
    crews.every((c) => validNumber(g.vp?.[c], 0) && typeof g.crateScored?.[c] === "boolean") &&
    Object.keys(g.fighters ?? {}).length === profiles(g).length &&
    profiles(g).every((p) => {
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
        isBits(
          f.spent,
          p.tracks.reduce((s, t) => s + t.count, 0),
        )
      );
    })
  );
}

export function isConscious(f: RecordSheet | undefined) {
  return !!f && f.wounds > 0 && f.casualty !== "DOWN" && f.casualty !== "UNCONSCIOUS";
}

export function crewEliminated(game: Pick<Game, "crews" | "fighters">, crew: Crew) {
  const team = game.crews?.[crew]?.fighters;
  return Array.isArray(team) && team.length > 0 && !team.some(({ id }) => isConscious(game.fighters?.[id]));
}

export function battleStarted(game: Game) {
  return (
    game.crews.red.sourceId !== "default:red" ||
    game.crews.blue.sourceId !== "default:blue" ||
    game.round !== 1 ||
    game.phase !== phases[0] ||
    game.firstPlayer !== null ||
    crews.some((c) => game.vp[c] > 0 || game.crateScored[c]) ||
    profiles(game).some(({ id, stats }) => {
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

export function migrateGame(data: unknown) {
  const old = data as GameV1;
  if (old?.version !== 1) return;
  const next = { ...old, version: 2, crews: initialGame().crews };
  if (isGame(next)) return next;
}

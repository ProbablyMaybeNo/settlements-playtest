import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { newDraft } from "../../src/components/feedback/model";
import { crewEliminated, initialGame, type Game } from "../../src/lib/scratchpad";

let data: Map<string, string>;
beforeEach(() => {
  data = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

function save(game: Game) {
  localStorage.setItem("settlements.scratchpad.v1", JSON.stringify(game));
}

it.each(["DOWN", "UNCONSCIOUS", "wounds"] as const)(
  "F-21-1 / F-21-2: elimination by %s overrides the VP lead",
  (cause) => {
    for (const [out, winner] of [["red", "BLUE"], ["blue", "RED"]] as const) {
      const game = initialGame();
      game.vp = out === "red" ? { red: 3, blue: 1 } : { red: 1, blue: 3 };
      for (const { id } of game.crews[out].fighters) {
        if (cause === "wounds") game.fighters[id].wounds = 0;
        else {
          game.fighters[id].casualty = cause;
          game.fighters[id].downRound = cause === "DOWN" ? 1 : null;
        }
      }
      expect(crewEliminated(game, out)).toBe(true);
      save(game);
      expect(newDraft().answers.result).toBe(winner);

      game.vp = { red: 0, blue: 0 };
      save(game);
      expect(newDraft().answers.result).toBe(winner);
    }
  },
);

it("F-21-1 / F-21-2: OK and PINNED fighters keep a crew active; otherwise VP decides", () => {
  const game = initialGame();
  for (const { id } of game.crews.red.fighters) {
    game.fighters[id].casualty = "DOWN";
    game.fighters[id].downRound = 1;
  }
  const last = game.fighters[game.crews.red.fighters[5].id];
  last.downRound = null;
  for (const state of ["OK", "PINNED"] as const) {
    last.casualty = state;
    expect(crewEliminated(game, "red")).toBe(false);
    for (const [red, blue, result] of [[3, 1, "RED"], [1, 3, "BLUE"], [2, 2, "DRAW"], [0, 0, undefined]] as const) {
      game.vp = { red, blue };
      save(game);
      expect(newDraft().answers.result).toBe(result);
    }
  }
});

function saveBothWiped(red: number, blue: number) {
  const game = initialGame();
  game.vp = { red, blue };
  for (const f of Object.values(game.fighters)) {
    f.casualty = "DOWN";
    f.downRound = 1;
  }
  expect(crewEliminated(game, "red")).toBe(true);
  expect(crewEliminated(game, "blue")).toBe(true);
  save(game);
}

it.each([
  ["RED", 3, 1],
  ["BLUE", 1, 3],
] as const)("F-21-2 / N-02: prefills %s as the VP winner when both crews are eliminated", (winner, red, blue) => {
  saveBothWiped(red, blue);
  expect(newDraft().answers.result).toBe(winner);
  expect(newDraft().answers.ending).toBe("RED and BLUE wiped out; more VP wins");
});

it.each([0, 2])("F-21-2 / N-02: prefills a draw when both crews are eliminated with tied VP (%i)", (vp) => {
  saveBothWiped(vp, vp);
  expect(newDraft().answers.result).toBe("DRAW");
  expect(newDraft().answers.ending).toBe("RED and BLUE wiped out; VP tied");
});

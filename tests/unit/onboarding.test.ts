import { expect, it } from "vitest";
import { setupSteps } from "../../src/data/setupSteps";
import { crews, crewCost, receipt, rosters } from "../../src/data/rosters";
import { battleStarted, initialGame, reduceGame } from "../../src/lib/scratchpad";
import { makeSubmission, submissionAnswers } from "../../src/components/feedback/model";
import { getCard } from "../../src/lib/rules";

it("grounds the play order, formulas and limits in the live cards", () => {
  expect(setupSteps.map((step) => step.cards.map(({ card }) => card.id.slice(3)).join(" "))).toEqual([
    "002 007 025",
    "044 046 049",
    "015 017 023 029 034 037",
    "044 002",
    "052 055 061 097 106 114 139 073",
    "150 153 354",
  ]);
  for (const step of setupSteps)
    for (const { card } of step.cards) expect(getCard(card.id)).toBe(card);
  for (const [id, rule] of Object.entries({
    "017": "1d20 + Stat + modifiers − Stress",
    "023": "Ties favour the defender",
    "025": "750 Credits",
    "044": "48 × 48-inch board",
    "052": "1d20 − the number of Broken units",
    "055": "one Move action and one Core action",
    "114": "1d20 + Damage − Armour",
    "139": "1d20 + NRV − Stress",
    "150": "1d20 + NRV − Stress",
  }))
    expect(getCard("V2-" + id)?.ruleText).toContain(rule);
});

it.each(crews)("prices every %s receipt from the catalogue", (crew) => {
  const prices = rosters[crew].map((f) =>
    receipt(f).reduce((sum, line) => {
      const price = getCard(line.id)!.profile.find((p) => p.field === "Credits")!.value;
      expect(line.credits).toBe(Number(price) * line.count);
      return sum + line.credits;
    }, 0),
  );
  expect(prices).toEqual([180, 145, 120, 120, 120, 65]);
  expect(crewCost(crew)).toBe(750);
  expect(rosters[crew].reduce((sum, f) => sum + f.stats.ORD, 0)).toBe(3);
});

it("detects progress even when round and scores haven't changed", () => {
  expect(battleStarted(initialGame())).toBe(false);
  for (const action of [
    { type: "nextRound" },
    { type: "nextPhase" },
    { type: "vp", crew: "blue", value: 1 },
    { type: "wounds", id: "R1", value: 1 },
    { type: "stress", id: "B2", value: 1 },
    { type: "activate", id: "B3" },
    { type: "condition", id: "R2", condition: "ALERT" },
    { type: "spent", id: "B1", value: 0 },
    { type: "crate", crew: "red" },
    { type: "first", crew: "blue" },
    { type: "casualty", id: "R6" },
  ] as const) {
    const game = reduceGame(initialGame(), action);
    expect(battleStarted(game)).toBe(true);
    expect(battleStarted(reduceGame(game, { type: "reset" }))).toBe(false);
  }
});

it("keeps optional quick ratings and topics separate from the full packet", () => {
  for (const topic of ["Confusing rule", "App UX", "Bug", "Balance"]) {
    const data = {
      summary: "Note",
      topic,
      category: "Scenario",
      code: "secret draft",
      rounds: "3",
      quickRating: "4",
    };
    const payload = (full: boolean) =>
      makeSubmission({ id: "note", answers: submissionAnswers(data, full) }, [], "/testing", "session")
        .payload;
    expect(payload(false).rating).toBe(4);
    expect(JSON.parse(payload(false).details)).toMatchObject({ topic, code: "", mode: "Quick Note" });
    expect(payload(true)).toMatchObject({ rating: null, category: "Scenario" });
    data.quickRating = "";
    expect(payload(false).rating).toBeNull();
  }
});

it("keeps unspent ALERT and Marked on standing fighters and clears Reacted", () => {
  const game = initialGame();
  game.fighters.R1.conditions = ["ALERT", "MARKED", "REACTED"];
  expect(reduceGame(game, { type: "nextRound" }).fighters.R1.conditions).toEqual(["ALERT", "MARKED"]);
});

import { crewEliminated, type Game } from "../../lib/scratchpad";

export const categories = [
  "Balance",
  "Rules Clarity",
  "Scenario",
  "Roster/Cost",
  "Bug/UX",
  "Playtest Report",
];
export const ratings = [
  "Learning from the packet alone",
  "Terrain mattered",
  "Finding a rule when needed",
  "Tension and fun",
  "Pace of a round",
  "Would play again",
];
export const questions = [
  [
    "1. Learning",
    "After reading sections A and B, could you start playing without asking anyone? What did you have to look up first?",
  ],
  [
    "2. Finding rules",
    "Which rule did you look up most often? Was it where you expected? Note the page.",
  ],
  [
    "3. The moment",
    "Describe one moment that felt tense, satisfying or frustrating. What choices did you have?",
  ],
  [
    "4. The battlefield",
    "Did you use the gate, the lights or a terminal? If yes, did it change the game? If not, why not: too risky, too slow, or not worth it?",
  ],
  [
    "5. Winning without killing",
    "Did you go for the crate, a revive or an objective instead of a kill? Was it worth it?",
  ],
  [
    "6. Stress and nerve",
    "Did Stress and Break tests change your plans, or did they just happen to you?",
  ],
  [
    "7. Timing",
    "Did ALERT, reactions and Orders make you think about when to act, or slow the game down?",
  ],
  [
    "8. Balance",
    "Was any fighter, weapon or skill clearly stronger or weaker than its cost? Bram and Ash's Claymores especially: how did Heavy feel?",
  ],
  ["9. Time", "How long did setup take, and a typical round? Which round dragged, and why?"],
  [
    "10. One change",
    "What one rule would you change before the next game, and what would you expect to happen?",
  ],
];
export const balance = ["Too strong", "Too weak", "Unused", "Missing rule", "Free notes"];
export const reportNotes = ["Terrain use", "Turning points", "Table rulings", "Changes you made"];
export const rounds = [1, 2, 3, 4, 5, 6];
export const columns = ["First player", "Red VP", "Blue VP", "What happened"];
export const draftKey = "settlements.playtest.feedback.draft.v1";

export type Answers = Record<string, string>;
export type Draft = { id: string; answers: Answers };
export type Rule = { id: string; name: string };

export function newDraft(): Draft {
  let round = 0;
  let result = "";
  let ending = "";
  try {
    const game = JSON.parse(localStorage.getItem("settlements.scratchpad.v1") ?? "null");
    if (Number.isInteger(game?.round) && game.round >= 0 && game.round <= 6) round = game.round;
    const red = Number(game?.vp?.red);
    const blue = Number(game?.vp?.blue);
    const redOut = !!game && crewEliminated(game as Game, "red");
    const blueOut = !!game && crewEliminated(game as Game, "blue");
    if (redOut && blueOut) {
      // Ross's ruling, 2026-12-29: if both crews are wiped out, more VP wins; equal VP is a draw.
      result = red > blue ? "RED" : blue > red ? "BLUE" : "DRAW";
      ending = "RED and BLUE wiped out; " + (result === "DRAW" ? "VP tied" : "more VP wins");
    } else if (redOut) {
      result = "BLUE";
      ending = "RED wiped out";
    } else if (blueOut) {
      result = "RED";
      ending = "BLUE wiped out";
    } else if (Number.isInteger(red) && Number.isInteger(blue) && (round === 6 || red > 0 || blue > 0)) {
      result = red > blue ? "RED" : blue > red ? "BLUE" : "DRAW";
    }
  } catch {
    // Scratchpad data is optional.
  }
  return {
    id: crypto.getRandomValues(new Uint32Array(4)).join("-"),
    answers: { category: categories[0], rounds: String(round), ...(result ? { result } : {}), ...(ending ? { ending } : {}) },
  };
}

export function readDraft(): Draft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(draftKey) ?? "null");
    if (
      typeof draft?.id === "string" &&
      draft.id &&
      categories.includes(draft.answers?.category) &&
      /^[0-6]$/.test(draft.answers.rounds) &&
      !Array.isArray(draft.answers) &&
      Object.values(draft.answers).every((v) => typeof v === "string")
    ) {
      return draft;
    }
  } catch {
    // Start in memory if storage is unavailable or damaged.
  }
  return null;
}

export function saveDraft(draft: Draft) {
  localStorage.setItem(draftKey, JSON.stringify(draft));
}

export function clearDraft(id: string) {
  // A newer sheet may have been started while an older submission was queued.
  if (readDraft()?.id === id) localStorage.removeItem(draftKey);
}

// The headline, six ratings and ten packet questions form the progress meter.
export function answeredCount(answers: Answers) {
  return ["summary", ...ratings, ...questions.map(([title]) => title)].filter((key) =>
    answers[key]?.trim(),
  ).length;
}

export function averageRating(answers: Answers) {
  const values = ratings
    .map((key) => Number(answers[key]))
    .filter((v) => Number.isInteger(v) && v >= 1 && v <= 5);
  return values.length ? Math.round(values.reduce((sum, v) => sum + v, 0) / values.length) : null;
}

export function total(answers: Answers, column: string) {
  return rounds.reduce((sum, round) => sum + Number(answers[`Round ${round} ${column}`] || 0), 0);
}

export function makeSubmission({ id, answers }: Draft, flags: Rule[], route: string, session: string) {
  const code = answers.code.trim();
  const details = JSON.stringify({
    ...answers,
    code,
    "Red VP total": total(answers, "Red VP"),
    "Blue VP total": total(answers, "Blue VP"),
    "Flagged rules": flags,
  });
  return {
    id,
    code,
    flagCount: flags.length,
    payload: {
      category: answers.category,
      summary: answers.summary.trim(),
      rating:
        answers.mode === "Quick Note" ? Number(answers.quickRating) || null : averageRating(answers),
      details,
      crewOrScenario: answers.crew,
      contextRoute: route,
      clientSessionId: session,
      appVersion: "0.7-playtest",
      isQaTest: false,
    },
  };
}
export type Submission = ReturnType<typeof makeSubmission>;

export function submissionAnswers(answers: Answers, full: boolean): Answers {
  const { topic = "General", quickRating = "", summary, rounds, ...report } = answers;
  const category =
    topic === "General"
      ? "Playtest Report"
      : topic === "Confusing rule"
        ? "Rules Clarity"
        : topic === "Balance"
          ? "Balance"
          : "Bug/UX";
  return full
    ? { code: "", crew: "", ...report, summary, rounds, mode: "Full Battle Report" }
    : { category, topic, quickRating, summary, crew: "", rounds, code: "", mode: "Quick Note" };
}

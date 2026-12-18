import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST } from "../../src/app/api/feedback/route";
import { insertFeedback } from "../../src/lib/supabase";
import {
  answeredCount,
  averageRating,
  clearDraft,
  draftKey,
  makeSubmission,
  newDraft,
  questions,
  ratings,
  readDraft,
  saveDraft,
} from "../../src/components/feedback/model";
import {
  enqueue,
  flushQueue,
  postFeedback,
  queueKey,
  readQueue,
  writeQueue,
} from "../../src/components/feedback/queue";

vi.mock("../../src/lib/supabase", () => ({ insertFeedback: vi.fn() }));

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

const basic = { category: " Balance ", summary: "  Crate too easy  " };
function send(data: unknown) {
  return POST(
    new Request("http://localhost/api/feedback", {
      method: "POST",
      body: typeof data === "string" ? data : JSON.stringify(data),
    }),
  );
}

describe("POST /api/feedback", () => {
  it.each([
    "{",
    null,
    [],
    {},
    { category: "Balance" },
    { summary: "missing" },
    { ...basic, category: "  " },
    { ...basic, summary: false },
    { ...basic, category: "a".repeat(65) },
    { ...basic, summary: "a".repeat(241) },
    ...[0, 6, 1.1, "5", false].map((rating) => ({ ...basic, rating })),
    { ...basic, details: "a".repeat(20001) },
    { ...basic, crew_or_scenario: "a".repeat(121) },
    { ...basic, contextRoute: "a".repeat(201) },
    { ...basic, client_session_id: 123 },
    { ...basic, app_version: "a".repeat(41) },
    { ...basic, isQaTest: "false" },
    { ...basic, is_qa_test: null },
  ])("rejects invalid input %# before insert", async (data) => {
    expect((await send(data)).status).toBe(400);
    expect(insertFeedback).not.toHaveBeenCalled();
  });

  it("whitelists and normalizes the insert, with defaults", async () => {
    vi.mocked(insertFeedback).mockResolvedValue("row");
    const response = await send({ ...basic, ignored: "value", rating: null });
    expect(insertFeedback).toHaveBeenCalledWith({
      category: "Balance",
      summary: "Crate too easy",
      rating: null,
      details: null,
      context_route: null,
      crew_or_scenario: null,
      client_session_id: null,
      app_version: "0.7-playtest",
      is_qa_test: false,
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: "row", status: "saved" });
  });

  it("accepts both naming conventions and inclusive limits", async () => {
    vi.mocked(insertFeedback).mockResolvedValue("row");
    const details = "a".repeat(20000);
    const response = await send({
      ...basic,
      rating: 5,
      details: " " + details + " ",
      crewOrScenario: "RED",
      context_route: "/battle",
      is_qa_test: true,
      clientSessionId: "test",
      app_version: "v1",
    });
    expect(response.status).toBe(201);
    expect(insertFeedback).toHaveBeenCalledWith(
      expect.objectContaining({
        rating: 5,
        details,
        crew_or_scenario: "RED",
        context_route: "/battle",
        is_qa_test: true,
        client_session_id: "test",
        app_version: "v1",
      }),
    );
  });

  it("distinguishes missing configuration from a failed insert without leaking details", async () => {
    vi.mocked(insertFeedback).mockResolvedValueOnce(null).mockRejectedValueOnce(new Error("private"));
    const unconfigured = await send(basic);
    expect(unconfigured.status).toBe(503);
    expect(await unconfigured.json()).toEqual({ error: "Database not configured" });
    const failed = await send(basic);
    expect(failed.status).toBe(502);
    expect(await failed.json()).toEqual({ error: "Could not save feedback" });
  });
});

describe("feedback sheets and pending submissions", () => {
  const draft = {
    id: "a",
    answers: {
      ...basic,
      category: "Balance",
      rounds: "4",
      code: "GATE",
      crew: "RED",
      "Round 2 Red VP": "3",
    },
  };
  const item = makeSubmission(draft, [{ id: "V2-570", name: "Claymore" }], "/rules", "session");
  const post = vi.fn();
  beforeEach(() => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => data.set(key, value),
      removeItem: (key: string) => data.delete(key),
    });
    vi.stubGlobal("navigator", { onLine: true });
    vi.stubGlobal("fetch", post);
  });

  it("restores drafts and clears only the matching draft", () => {
    expect(draftKey).toBe("settlements.playtest.feedback.draft.v1");
    expect(readDraft()).toBeNull();
    localStorage.setItem(draftKey, "{");
    expect(readDraft()).toBeNull();
    saveDraft(draft);
    clearDraft("older");
    expect(readDraft()).toEqual(draft);
    clearDraft("a");
    expect(localStorage.getItem(draftKey)).toBeNull();
    localStorage.setItem("settlements.scratchpad.v1", '{"round":4}');
    expect(newDraft().answers.rounds).toBe("4");
  });

  it("counts the headline, ratings and prompts and averages only answered ratings", () => {
    expect(answeredCount({ summary: " " })).toBe(0);
    expect(averageRating({})).toBeNull();
    const answers = { summary: "Result", [ratings[0]]: "2", [ratings[1]]: "5" };
    expect(averageRating(answers)).toBe(4);
    expect(answeredCount(answers)).toBe(3);
    expect(
      answeredCount({
        ...answers,
        ...Object.fromEntries(
          [...ratings, ...questions.map(([title]) => title)].map((key) => [key, "1"]),
        ),
      }),
    ).toBe(17);
    expect(JSON.parse(item.payload.details)).toMatchObject({
      code: "GATE",
      "Red VP total": 3,
      "Flagged rules": [{ id: "V2-570", name: "Claymore" }],
    });
  });

  it("persists unique entries and preserves concurrent appends on a failed or partial drain", async () => {
    expect(queueKey).toBe("settlements.playtest.feedback.queue.v1");
    expect(readQueue()).toEqual([]);
    writeQueue([item]);
    enqueue(item);
    enqueue({ ...item, id: "b" });
    expect(readQueue()).toHaveLength(2);
    const saved = vi.fn();
    saveDraft({ ...draft, id: "b" });
    post
      .mockImplementationOnce(async () => {
        enqueue({ ...item, id: "c" });
        return new Response(null, { status: 201 });
      })
      .mockResolvedValueOnce(new Response(null, { status: 502 }));
    await flushQueue(saved);
    expect(saved).toHaveBeenCalledExactlyOnceWith(item);
    expect(readQueue().map(({ id }) => id)).toEqual(["b", "c"]);
    expect(readDraft()?.id).toBe("b");
    post.mockResolvedValue(new Response(null, { status: 201 }));
    await flushQueue(saved);
    expect(readQueue()).toEqual([]);
    expect(readDraft()).toBeNull();
  });

  it("avoids offline POSTs and distinguishes network failures from invalid requests", async () => {
    vi.stubGlobal("navigator", { onLine: false });
    expect(await postFeedback(item)).toBe("queue");
    expect(post).not.toHaveBeenCalled();
    vi.stubGlobal("navigator", { onLine: true });
    post
      .mockRejectedValueOnce(new Error("network"))
      .mockResolvedValueOnce(new Response(null, { status: 400 }));
    expect(await postFeedback(item)).toBe("queue");
    expect(await postFeedback(item)).toBe("invalid");
    localStorage.setItem(queueKey, "bad JSON");
    expect(() => enqueue(item)).toThrow();
    expect(localStorage.getItem(queueKey)).toBe("bad JSON");
  });
});

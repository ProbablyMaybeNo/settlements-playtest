import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "../../src/app/api/rule-flags/route";
import * as database from "../../src/lib/supabase";

vi.mock("server-only", () => ({}));

const flag = { cardId: "V2-570", cardTitle: "Claymore" };
function send(data: unknown) {
  return POST(
    new Request("http://localhost/api/rule-flags", {
      method: "POST",
      body: typeof data === "string" ? data : JSON.stringify(data),
    }),
  );
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("POST /api/rule-flags", () => {
  it.each([
    "{",
    null,
    [],
    {},
    { cardTitle: "Only" },
    { cardId: "Only" },
    { ...flag, cardId: "  " },
    { ...flag, cardId: "x".repeat(65) },
    { ...flag, cardTitle: "x".repeat(201) },
    { ...flag, note: "x".repeat(501) },
    { ...flag, contextRoute: "x".repeat(201) },
    { ...flag, clientSessionId: 14 },
    { ...flag, appVersion: "x".repeat(41) },
    { ...flag, isQaTest: "false" },
  ])("rejects invalid request %# before insert", async (data) => {
    const insert = vi.spyOn(database, "insertRuleFlag").mockResolvedValue("unused");
    const response = await send(data);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: expect.any(String) });
    expect(insert).not.toHaveBeenCalled();
  });

  it("returns a safe 503 when unconfigured", async () => {
    vi.stubEnv("SUPABASE_URL", undefined);
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", undefined);
    const response = await send(flag);
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "Database not configured" });
  });

  it("inserts only the allowed fields and returns the saved ID", async () => {
    const insert = vi.spyOn(database, "insertRuleFlag").mockResolvedValue("test-id");
    const response = await send({ ...flag, note: "  [Round 2] why?  ", unrelated: true });
    expect(insert).toHaveBeenCalledWith({
      card_id: flag.cardId,
      card_title: flag.cardTitle,
      note: "[Round 2] why?",
      context_route: null,
      client_session_id: null,
      app_version: "0.1.0",
      is_qa_test: false,
    });
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ id: "test-id", status: "saved" });
  });

  it("does not expose upstream details", async () => {
    vi.spyOn(database, "insertRuleFlag").mockRejectedValue(new Error("internal details"));
    const response = await send(flag);
    expect(response.status).toBe(502);
    expect(await response.text()).not.toContain("internal details");
  });
});

it("requests only the ID from the rule flag REST table", async () => {
  vi.stubEnv("SUPABASE_URL", "https://database.invalid");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "mock");
  const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json([{ id: "row" }]));
  const response = await send({
    ...flag,
    contextRoute: "/rules",
    clientSessionId: "anon",
    isQaTest: true,
  });
  expect(response.status).toBe(201);
  const [url, options] = fetch.mock.calls[0];
  expect(String(url)).toBe("https://database.invalid/rest/v1/settlements_rule_flags?select=id");
  expect(options?.method).toBe("POST");
  expect(JSON.parse(String(options?.body))).toEqual({
    card_id: flag.cardId,
    card_title: flag.cardTitle,
    note: null,
    context_route: "/rules",
    client_session_id: "anon",
    app_version: "0.1.0",
    is_qa_test: true,
  });
});

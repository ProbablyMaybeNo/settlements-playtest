import { insertFeedback } from "../../../lib/supabase";

function parse(body: Record<string, unknown>) {
  function value(key: string) {
    const column = key.replace(/[A-Z]/g, (letter) => "_" + letter.toLowerCase());
    return Object.hasOwn(body, key) ? body[key] : body[column];
  }

  function field(key: string, limit: number, required = false) {
    const input = value(key);
    if (input == null && !required) return null;
    if (typeof input !== "string" || input.trim().length > limit || (required && !input.trim())) {
      throw new Error(`Invalid ${key} (maximum ${limit} characters)`);
    }
    return input.trim() || null;
  }

  const qa = value("isQaTest");
  if (qa !== undefined && typeof qa !== "boolean") throw new Error("Invalid isQaTest");
  const rating = body.rating;
  if (
    rating != null &&
    (typeof rating !== "number" || !Number.isInteger(rating) || rating < 1 || rating > 5)
  ) {
    throw new Error("Invalid rating");
  }
  return {
    category: field("category", 64, true)!,
    summary: field("summary", 240, true)!,
    rating: rating ?? null,
    details: field("details", 20000),
    crew_or_scenario: field("crewOrScenario", 120),
    context_route: field("contextRoute", 200),
    client_session_id: field("clientSessionId", 120),
    app_version: field("appVersion", 40) ?? "0.7-playtest",
    is_qa_test: qa ?? false,
  };
}

export async function POST(request: Request) {
  let row;
  try {
    const body = await request.json();
    if (!body || Array.isArray(body) || typeof body !== "object") throw new Error("Expected object");
    row = parse(body);
  } catch (error) {
    const message = error instanceof SyntaxError ? "Invalid JSON" : (error as Error).message;
    return Response.json({ error: message }, { status: 400 });
  }
  try {
    const id = await insertFeedback(row);
    if (id === null) return Response.json({ error: "Database not configured" }, { status: 503 });
    return Response.json({ id, status: "saved" }, { status: 201 });
  } catch {
    return Response.json({ error: "Could not save feedback" }, { status: 502 });
  }
}

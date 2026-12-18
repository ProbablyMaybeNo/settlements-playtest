import { insertRuleFlag } from "../../../lib/supabase";

function parse(body: Record<string, unknown>) {
  function field(key: string, limit: number, required = false) {
    const value = body[key];
    if (value == null && !required) return null;
    if (
      typeof value !== "string" ||
      (key === "note" ? value.trim() : value).length > limit ||
      (required && !value.trim())
    ) {
      throw new Error(`Invalid ${key} (maximum ${limit} characters)`);
    }
    return value.trim() || null;
  }

  if (body.isQaTest !== undefined && typeof body.isQaTest !== "boolean") {
    throw new Error("Invalid isQaTest");
  }
  return {
    card_id: field("cardId", 64, true)!,
    card_title: field("cardTitle", 200, true)!,
    note: field("note", 500),
    context_route: field("contextRoute", 200),
    client_session_id: field("clientSessionId", 100),
    app_version: field("appVersion", 40) ?? "0.1.0",
    is_qa_test: body.isQaTest ?? false,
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
    const id = await insertRuleFlag(row);
    if (!id) return Response.json({ error: "Database not configured" }, { status: 503 });
    return Response.json({ id, status: "saved" }, { status: 201 });
  } catch {
    return Response.json({ error: "Could not save flag" }, { status: 502 });
  }
}

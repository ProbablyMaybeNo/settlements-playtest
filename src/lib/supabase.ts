import "server-only";

type Context = {
  context_route: string | null;
  client_session_id: string | null;
  app_version: string;
  is_qa_test: boolean;
};

type Flag = Context & {
  card_id: string;
  card_title: string;
  note: string | null;
};

type Feedback = Context & {
  category: string;
  rating: number | null;
  summary: string;
  details: string | null;
  crew_or_scenario: string | null;
};

async function insert(table: string, row: Flag | Feedback): Promise<string | null> {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;

  const response = await fetch(new URL(`/rest/v1/${table}?select=id`, url), {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify(row),
    signal: AbortSignal.timeout(10000),
    redirect: "error",
  });
  if (!response.ok) throw new Error("Insert failed");
  const [saved] = await response.json();
  if (typeof saved?.id !== "string" || !saved.id) throw new Error("Missing insert ID");
  return saved.id;
}

export function insertRuleFlag(row: Flag) {
  return insert("settlements_rule_flags", row);
}

export function insertFeedback(row: Feedback) {
  return insert("settlements_playtest_feedback", row);
}

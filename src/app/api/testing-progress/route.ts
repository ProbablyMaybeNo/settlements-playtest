import { fallback } from "../../../data/testing";

export async function GET() {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return Response.json(fallback);
  async function count(table: string, filter = "") {
    const response = await fetch(
      new URL("/rest/v1/settlements_" + table + "?select=id&is_qa_test=eq.false" + filter, url),
      {
        method: "HEAD",
        headers: { apikey: key!, Authorization: "Bearer " + key, Prefer: "count=exact" },
        redirect: "error",
        signal: AbortSignal.timeout(4000),
      },
    );
    const total = response.headers.get("content-range")?.match(/\/(\d+)$/);
    if (!response.ok || !total) throw Error("Count unavailable");
    return Number(total[1]);
  }
  try {
    const [battles, flags] = await Promise.all([
      count("playtest_feedback", "&details=not.like.*Quick%20Note*"),
      count("rule_flags"),
    ]);
    // The write contract has no review status. Use the configured review snapshot.
    return Response.json(
      { ...fallback, battles, flags, resolved: Math.min(flags, fallback.resolved), live: true },
      { headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" } },
    );
  } catch {
    return Response.json(fallback);
  }
}

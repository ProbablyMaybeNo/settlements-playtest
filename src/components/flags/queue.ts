export const queueKey = "settlements.playtest.flags.queue.v1";
const sessionKey = "settlements.playtest.session.v1";

export type Flag = {
  cardId: string;
  cardTitle: string;
  note: string | null;
  contextRoute: string;
  clientSessionId: string;
  appVersion: string;
  isQaTest: boolean;
};

let session: string;
export function sessionId() {
  session ||= crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join("-");
  try {
    session = localStorage.getItem(sessionKey) || session;
    localStorage.setItem(sessionKey, session);
  } catch {
    // Private browsing may only allow an in-memory session.
  }
  return session;
}

export function readQueue(): Flag[] {
  const data = JSON.parse(localStorage.getItem(queueKey) ?? "[]");
  if (!Array.isArray(data) || data.some((item) => typeof item?.cardId !== "string")) {
    throw new Error("Invalid flag queue");
  }
  return data;
}

export async function postFlag(flag: Flag) {
  if (!navigator.onLine) return "queue";
  try {
    const response = await fetch("/api/rule-flags", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(flag),
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 201) return "saved";
    return response.status === 400 ? "invalid" : "queue";
  } catch {
    return "queue";
  }
}

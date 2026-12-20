import { clearDraft, type Submission } from "./model";

export const queueKey = "settlements.playtest.feedback.queue.v1";

export function readQueue(): Submission[] {
  const items = JSON.parse(localStorage.getItem(queueKey) ?? "[]");
  if (
    !Array.isArray(items) ||
    items.some(
      (item) =>
        typeof item?.id !== "string" ||
        typeof item.payload?.summary !== "string" ||
        typeof item.payload.category !== "string" ||
        typeof item.payload.details !== "string",
    )
  )
    throw new Error("Invalid feedback queue");
  return items;
}

export function writeQueue(items: Submission[]) {
  localStorage.setItem(queueKey, JSON.stringify(items));
}

export function enqueue(item: Submission) {
  const pending = readQueue();
  if (!pending.some((entry) => entry.id === item.id)) writeQueue([...pending, item]);
}

export async function postFeedback(item: Submission) {
  if (!navigator.onLine) return "queue";
  try {
    const response = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item.payload),
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 201 || response.status === 200) return "saved";
    return response.status >= 500 ? "queue" : "invalid";
  } catch {
    return "queue";
  }
}

export async function flushQueue(saved: (item: Submission) => void) {
  for (const item of readQueue()) {
    const result = await postFeedback(item);
    if (result === "queue") break;
    // Keep rejected entries for inspection without blocking later submissions.
    if (result === "invalid") continue;
    writeQueue(readQueue().filter((entry) => entry.id !== item.id));
    clearDraft(item.id);
    saved(item);
  }
}

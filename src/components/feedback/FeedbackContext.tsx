"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { complete } from "@/lib/milestones";
import { clearDraft, type Submission } from "./model";
import { enqueue, flushQueue, postFeedback, queueKey, readQueue } from "./queue";

type Receipt = Pick<Submission, "id" | "code" | "flagCount"> & { crew: string; time: string };
type Result = "saved" | "queue" | "invalid" | "storage";
type State = {
  queue: Submission[];
  busy: boolean;
  storageError: boolean;
  receipt: Receipt | null;
  send: (item: Submission) => Promise<Result>;
  retry: () => Promise<void>;
};

const Feedback = createContext<State | null>(null);
export const useFeedback = () => useContext(Feedback)!;

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<Submission[]>([]);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [busy, setBusy] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const flushing = useRef(false);

  const sync = useCallback(() => {
    try {
      setQueue(readQueue());
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, []);

  function saved({ id, code, flagCount, payload }: Submission) {
    complete(3);
    const time = new Date()
      .toLocaleString("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        timeZoneName: "short",
      })
      .toUpperCase();
    setReceipt({ id, code, flagCount, crew: payload.crewOrScenario, time });
  }

  const retry = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    async function drain() {
      sync();
      if (!navigator.onLine || !readQueue().length) return;
      setBusy(true);
      await flushQueue(saved);
    }
    try {
      if (navigator.locks) await navigator.locks.request(queueKey, drain);
      else await drain();
      sync();
    } catch {
      setStorageError(true);
    } finally {
      flushing.current = false;
      setBusy(false);
    }
  }, [sync]);

  useEffect(() => {
    const mount = window.setTimeout(retry, 0);
    const changed = (event: StorageEvent) => {
      if (event.key === queueKey) sync();
    };
    window.addEventListener("online", retry);
    window.addEventListener("storage", changed);
    return () => {
      window.clearTimeout(mount);
      window.removeEventListener("online", retry);
      window.removeEventListener("storage", changed);
    };
  }, [retry, sync]);

  async function send(item: Submission): Promise<Result> {
    setBusy(true);
    try {
      const result = await postFeedback(item);
      if (result === "saved") {
        saved(item);
        try {
          clearDraft(item.id);
        } catch {
          setStorageError(true);
        }
      } else if (result === "queue") {
        try {
          enqueue(item);
          sync();
        } catch {
          setStorageError(true);
          return "storage";
        }
      }
      return result;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Feedback.Provider value={{ queue, busy, storageError, receipt, send, retry }}>
      {children}
    </Feedback.Provider>
  );
}

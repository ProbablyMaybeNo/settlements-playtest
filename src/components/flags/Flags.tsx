"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { postFlag, queueKey, readQueue, sessionId, type Flag } from "./queue";
import { Dialog } from "../terminal/Dialog";
import styles from "./flags.module.css";

type Target = { id: string; name: string };
type State = {
  queue: Flag[];
  flagged: Target[];
  counts: Record<string, number>;
  retry: () => void;
  busy: boolean;
  notice: string;
  submit: (flag: Flag) => Promise<string | undefined>;
};

const rulesKey = "settlements.playtest.flags.rules.v1";
const countsKey = "settlements.playtest.flags.saved.v1";
const Flags = createContext<State | null>(null);
export const useFlags = () => useContext(Flags)!;

export function FlagProvider({ children }: { children: ReactNode }) {
  const [queue, setQueue] = useState<Flag[]>([]);
  const [rules, setRules] = useState<Target[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const flushing = useRef(false);
  const timer = useRef<number>(undefined);

  useEffect(() => {
    // Counts survive a full card reload within the same browser tab.
    const load = window.setTimeout(() => {
      try {
        const saved = JSON.parse(sessionStorage.getItem(countsKey) ?? "{}");
        if (saved && typeof saved === "object") setCounts(saved);
        const history = JSON.parse(sessionStorage.getItem(rulesKey) ?? "[]");
        if (Array.isArray(history))
          setRules(
            history.filter((rule) => typeof rule?.id === "string" && typeof rule.name === "string"),
          );
      } catch {
        // The status still works in memory when storage is blocked.
      }
    }, 0);
    return () => window.clearTimeout(load);
  }, []);

  useEffect(() => {
    if (!Object.keys(counts).length) return;
    try {
      sessionStorage.setItem(countsKey, JSON.stringify(counts));
    } catch {
      // Failed session history must not affect the durable offline queue.
    }
  }, [counts]);

  useEffect(() => {
    if (!rules.length) return;
    try {
      sessionStorage.setItem(rulesKey, JSON.stringify(rules));
    } catch {
      // Keep the session list in memory.
    }
  }, [rules]);

  const saved = useCallback((flag: Flag) => {
    setCounts((prev) => ({ ...prev, [flag.cardId]: (prev[flag.cardId] || 0) + 1 }));
    setNotice("FLAG SAVED");
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNotice(""), 3500);
  }, []);

  function persist(next: Flag[]) {
    localStorage.setItem(queueKey, JSON.stringify(next));
    setQueue(next);
  }

  const retry = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    async function drain() {
      let pending = readQueue();
      setQueue(pending);
      while (pending.length && navigator.onLine) {
        setBusy(true);
        const first = pending[0];
        if ((await postFlag(first)) !== "saved") break;
        // A new flag may have been appended during the request.
        pending = readQueue().slice(1);
        persist(pending);
        saved(first);
      }
    }
    try {
      if (navigator.locks) await navigator.locks.request(queueKey, drain);
      else await drain();
    } catch {
      setNotice("FLAG STORAGE UNAVAILABLE");
    } finally {
      flushing.current = false;
      setBusy(false);
    }
  }, [saved]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === queueKey) setQueue(readQueue());
    };
    const mount = window.setTimeout(retry, 0);
    window.addEventListener("online", retry);
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(mount);
      window.clearTimeout(timer.current);
      window.removeEventListener("online", retry);
      window.removeEventListener("storage", sync);
    };
  }, [retry]);

  async function submit(flag: Flag) {
    const result = await postFlag(flag);
    if (result === "invalid") return "FLAG REJECTED · CHECK YOUR INPUT";
    if (result === "saved") saved(flag);
    else {
      try {
        persist([...readQueue(), flag]);
        setNotice("");
      } catch {
        return "NOT SENT · STORAGE UNAVAILABLE · RETRY";
      }
    }
    setRules((prev) =>
      prev.some((rule) => rule.id === flag.cardId)
        ? prev
        : [...prev, { id: flag.cardId, name: flag.cardTitle }],
    );
  }

  return (
    <Flags.Provider value={{ queue, flagged: rules, counts, retry, busy, notice, submit }}>
      {children}
    </Flags.Provider>
  );
}

export function FlagStrip({ card, close }: { card: Target; close: () => void }) {
  const { submit } = useFlags();
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    const message = await submit({
      cardId: card.id,
      cardTitle: card.name,
      note: note.trim() || null,
      contextRoute: location.pathname,
      clientSessionId: sessionId(),
      appVersion: "0.1.0",
      isQaTest: false,
    });
    if (!message) return close();
    setError(message);
    setBusy(false);
  }

  return (
    <Dialog
      form
      title="Flag rule"
      onDismiss={() => {
        if (!busy) close();
      }}
    >
      <form
        className={styles.strip}
        onSubmit={send}
        aria-label="Flag rule"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            if (!busy) close();
          }
        }}
      >
        <label htmlFor="flag-note">
          flag {card.id} · optional note <span>{note.length}/500</span>
        </label>
        <input
          id="flag-note"
          data-initial=""
          maxLength={500}
          value={note}
          readOnly={busy}
          onChange={(event) => setNote(event.target.value)}
        />
        <div>
          <button type="submit" disabled={busy}>
            {busy ? "sending…" : "[↵] submit"}
          </button>
          <button disabled={busy} type="button" onClick={close}>
            [esc] cancel
          </button>
        </div>
        {error && <p role="alert">! {error}</p>}
      </form>
    </Dialog>
  );
}

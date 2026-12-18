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
import { Dialog } from "../terminal/Dialog";
import { postFlag, queueKey, readQueue, sessionId, type Flag } from "./queue";
import styles from "./flags.module.css";

type Target = { id: string; name: string };
type State = {
  open: (target: Target) => void;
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

export function FlagButton({ card }: { card: Target }) {
  const { open, queue, counts } = useFlags();
  const queued = queue.some((item) => item.cardId === card.id);
  const count = counts[card.id];
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => open(card)}
      className={queued ? styles.queued : count ? styles.saved : styles.flag}
    >
      {queued ? "[! QUEUED]" : count ? `[✓ FLAGGED${count > 1 ? ` ×${count}` : ""}]` : "[⚑ FLAG]"}
    </button>
  );
}

export function FlagProvider({ children }: { children: ReactNode }) {
  const [target, open] = useState<Target | null>(null);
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
    open(null);
  }

  return (
    <Flags.Provider value={{ open, queue, flagged: rules, counts, retry, busy, notice, submit }}>
      {children}
      {target && <FlagDialog card={target} close={() => open(null)} submit={submit} />}
    </Flags.Provider>
  );
}

function FlagDialog({
  card,
  close,
  submit,
}: {
  card: Target;
  close: () => void;
  submit: (flag: Flag) => Promise<string | undefined>;
}) {
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const round = new FormData(event.currentTarget).get("round");
    setBusy(true);
    const message = await submit({
      cardId: card.id,
      cardTitle: card.name,
      note: `${round ? `[Round ${round}] ` : ""}${note.trim()}`.trim() || null,
      contextRoute: location.pathname,
      clientSessionId: sessionId(),
      appVersion: "0.1.0",
      isQaTest: false,
    });
    if (message) {
      setError(message);
      setBusy(false);
    }
  }
  return (
    <Dialog
      title="FLAG: CONFUSING RULE"
      onDismiss={() => {
        if (!busy) close();
      }}
      form
    >
      <form className={styles.form} onSubmit={send}>
        <p>
          CARD: <span>{card.id}</span> {card.name}
        </p>
        <label>
          ROUND (optional)
          <input name="round" inputMode="numeric" pattern="[0-9]{1,3}" maxLength={3} placeholder="—" />
        </label>
        <label>
          NOTE (optional)
          <textarea maxLength={280} rows={4} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <div className={styles.counter}>{note.length}/280</div>
        {error && <p role="alert">{error}</p>}
        <div>
          <button disabled={busy}>{busy ? "[ SENDING… ]" : "[ SEND FLAG ↵ ]"}</button>
          <button disabled={busy} type="button" onClick={close}>
            [ CANCEL ]
          </button>
        </div>
      </form>
    </Dialog>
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
    <form
      className={styles.strip}
      onSubmit={send}
      aria-label="Flag rule"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          if (!busy) close();
        }
      }}
    >
      <label htmlFor="flag-note">
        flag {card.id} · optional note <span>{note.length}/500</span>
      </label>
      <input
        id="flag-note"
        autoFocus
        maxLength={500}
        value={note}
        readOnly={busy}
        onChange={(event) => setNote(event.target.value)}
      />
      <div>
        <button disabled={busy}>{busy ? "sending…" : "[↵] submit"}</button>
        <button disabled={busy} type="button" onClick={close}>
          [esc] cancel
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

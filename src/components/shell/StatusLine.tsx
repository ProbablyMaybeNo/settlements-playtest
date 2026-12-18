import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { scratchpad } from "@/lib/battleStorage";
import meta from "@/data/generated/meta.json";
import { useFeedback } from "../feedback/FeedbackContext";
import { useFlags } from "../flags/Flags";
import styles from "./shell.module.css";

function subscribe(update: () => void) {
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  return () => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  };
}

function useGame() {
  return useSyncExternalStore(scratchpad.subscribe, scratchpad.getSnapshot, scratchpad.getServerSnapshot);
}

export function Telemetry() {
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  const { data: game, offline } = useGame();
  const phase = { INITIATIVE: "INIT", ACTIVATIONS: "ACT", "END PHASE": "END" }[game.phase];
  return (
    <Link className={styles.telemetry} href="/battle/scratchpad">
      rnd {String(game.round).padStart(2, "0")}　{phase}　R:{game.vp.red} B:{game.vp.blue}　
      {offline ? (
        <span className={styles.warning}>✗ unsaved</span>
      ) : online ? (
        <span className={styles.saved}>● saved</span>
      ) : (
        <span className={styles.warning}>◌ local</span>
      )}
    </Link>
  );
}

export function StatusLine({ active, run }: { active: string; run: (key: string) => void }) {
  const flags = useFlags();
  const feedback = useFeedback();
  const { data } = useGame();
  const path = usePathname();
  const list = active === "intro" || active === "rules" || path === "/roster" || active === "battle";
  const scratchpad = path === "/battle" || path === "/battle/scratchpad";
  const pending = flags.queue.length + feedback.queue.length;
  const count =
    active === "roster"
      ? "6 fighters · 750cr"
      : active === "battle"
        ? `round ${data.round} · ${Object.values(data.fighters).filter((f) => !f.activated).length} ready`
        : `${meta.totalCount} cards`;
  function hint(key: string, label: string, desktop = false, glyph = key) {
    return (
      <button className={desktop ? styles.desktop : undefined} onClick={() => run(key)}>
        <span>{glyph}</span> {label}
      </button>
    );
  }
  return (
    <footer className={styles.status} data-print="hide" data-pending={!!pending}>
      {list && hint("arrowdown", "select", true, "↑↓")}
      {list && !scratchpad && hint("enter", path === "/battle/setup" ? "toggle" : "open", true, "↵")}
      {hint("/", "filter")}
      {hint("panes", "pane", true, "1-7")}
      {(active === "rules" || active === "sheet" || path === "/battle/setup") &&
        hint("g", "flag", active !== "rules")}
      {scratchpad && hint("r", "reset")}
      {path === "/roster" && hint("arrowright", "crew", true, "←→")}
      {hint("p", "print", active !== "roster" && active !== "sheet")}
      {hint("f", "feedback")}
      {hint("?", "help", !!pending)}
      <div role="status" className={styles.count}>
        {pending ? (
          <button
            className={styles.warning}
            disabled={flags.busy || feedback.busy}
            onClick={() => {
              flags.retry();
              feedback.retry();
            }}
          >
            ◌ {pending} retry
          </button>
        ) : (
          <span className={styles.desktop}>
            {feedback.storageError ? "feedback storage unavailable" : flags.notice || count}
          </span>
        )}
      </div>
    </footer>
  );
}

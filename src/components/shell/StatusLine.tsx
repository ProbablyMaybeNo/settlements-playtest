import Link from "next/link";
import { guest } from "@/lib/auth";
import { complete } from "@/lib/milestones";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { battleStarted, crewEliminated } from "@/lib/scratchpad";
import { total } from "@/lib/crew";
import { customCrews, scratchpad } from "@/lib/battleStorage";
import { crewCost } from "@/data/rosters";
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
  return useSyncExternalStore(
    scratchpad.subscribe,
    scratchpad.getSnapshot,
    scratchpad.getServerSnapshot,
  );
}

export function Account({ user, compact = false }: { user: string; compact?: boolean }) {
  return user ? (
    <button className={styles.account} onClick={guest} title={user + " · sign out"}>
      {compact ? "[logout]" : "usr:" + user + " [out]"}
    </button>
  ) : (
    <Link className={styles.account} href="/login">
      {compact ? "[login]" : "usr:guest"}
    </Link>
  );
}
export function Telemetry() {
  const path = usePathname();
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  const { data: game, offline } = useGame();
  const showBattle = battleStarted(game) || path.startsWith("/battle");
  if (!showBattle && online && !offline) return null;
  if (!showBattle) {
    return (
      <span className={styles.telemetry}>
        <span className={styles.warning}>{offline ? "✗ unsaved" : "◌ local"}</span>
      </span>
    );
  }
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

export function StatusLine({
  active,
  run,
  user,
}: {
  user: string;
  active: string;
  run: (key: string) => void;
}) {
  const flags = useFlags();
  const feedback = useFeedback();
  const { data } = useGame();
  const path = usePathname();
  useEffect(() => {
    if (active === "rules" || active === "roster") complete(1);
  }, [active]);
  useEffect(() => {
    if (data.round > 1) complete(2);
  }, [data.round]);
  const list = active === "menu" || active === "rules" || path === "/roster" || active === "battle";
  const scratchpad = (path === "/battle" && battleStarted(data)) || path === "/battle/scratchpad";
  const pending = flags.queue.length + feedback.queue.length;
  const { data: roster } = useSyncExternalStore(
    customCrews.subscribe,
    customCrews.getSnapshot,
    customCrews.getServerSnapshot,
  );
  const crew = roster.crews.find((c) => c.id === roster.lastSelectedId);
  const count =
    active === "roster"
      ? crew
        ? `${crew.fighters.length} fighters · ${total(crew)}cr`
        : `6 fighters · ${crewCost("red")}cr`
      : active === "battle"
        ? (data.round === 6 && data.phase === "END PHASE") || crewEliminated(data, "red") || crewEliminated(data, "blue")
          ? "BATTLE OVER"
          : `round ${data.round} · ${Object.values(data.fighters).filter((f) => !f.activated).length} ready`
        : `${meta.totalCount} cards`;
  function hint(key: string, label: string, desktop = false, glyph = key) {
    return (
      <button className={desktop ? styles.desktop : undefined} onClick={() => run(key)}>
        <span>{glyph}</span> {label}
      </button>
    );
  }
  if (active === "login")
    return (
      <footer className={styles.status} data-print="hide">
        <span>↵ submit</span>
        <span>tab next field</span>
        {hint("?", "help")}
      </footer>
    );
  return (
    <footer className={styles.status} data-print="hide" data-pending={!!pending}>
      {list && hint("arrowdown", "select", true, "↑↓")}
      {list && !scratchpad && hint("enter", active === "battle" ? "toggle" : "open", true, "↵")}
      {active === "testing" && hint("enter", "how a round works", true, "↵")}
      {active === "rules" && hint("/", "filter")}
      {active === "battle" && hint("s", "setup")}
      {hint("panes", active === "menu" ? "jump" : "pane", true, "1-6")}
      {active !== "menu" && hint("0", "menu", active !== "testing" || !!pending)}
      {(active === "rules" || path === "/battle/cheat-sheet" || path === "/battle/setup") &&
        hint("g", "flag", active !== "rules")}
      {scratchpad && hint("r", "reset", true)}
      {path === "/roster" && hint("arrowright", "crew", true, "←→")}
      {(active === "roster" || active === "battle") && hint("p", "print")}
      {hint("f", "feedback")}
      {hint("?", "help", !!pending || active === "rules" || active === "battle")}
      {active === "menu" && !pending && (
        <span className={styles.mobile}>
          <Account compact user={user} />
        </span>
      )}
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

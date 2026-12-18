import { useSyncExternalStore } from "react";
import { useFlags } from "../flags/Flags";
import meta from "@/data/generated/meta.json";
import styles from "./shell.module.css";

function subscribe(update: () => void) {
  window.addEventListener("online", update);
  window.addEventListener("offline", update);
  return () => {
    window.removeEventListener("online", update);
    window.removeEventListener("offline", update);
  };
}

export function StatusLine({ active }: { active: string }) {
  const { queue, retry, busy, notice } = useFlags();
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  return (
    <footer className={styles.status} data-print="hide">
      <span role="status" className={styles.flagStatus}>
        {queue.length > 0 ? (
          <span className={styles.offline}>
            FLAGS: {queue.length} QUEUED{" "}
            <button disabled={busy} onClick={retry}>
              {busy ? "[ SENDING… ]" : "[ RETRY ]"}
            </button>
          </span>
        ) : notice ? (
          <span className={notice === "FLAG SAVED" ? styles.online : styles.offline}>{notice}</span>
        ) : (
          <>
            RULES: {meta.ruleCount} | ITEMS: {meta.itemCount} | TOTAL: {meta.totalCount}
          </>
        )}
      </span>
      <span className={styles.mode}>MODE: {active}</span>
      <span className={styles.hints}>/ SEARCH　 ESC CLOSE　 ? KEYS</span>
      <span role="status" className={online ? styles.online : styles.offline}>
        {online ? "[✓] ONLINE" : "[!] OFFLINE"}
      </span>
    </footer>
  );
}

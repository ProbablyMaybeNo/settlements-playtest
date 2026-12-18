import { useSyncExternalStore } from "react";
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
  const online = useSyncExternalStore(
    subscribe,
    () => navigator.onLine,
    () => true,
  );
  return (
    <footer className={styles.status} data-print="hide">
      <span>
        RULES: {meta.ruleCount} | ITEMS: {meta.itemCount} | TOTAL: {meta.totalCount}
      </span>
      <span className={styles.mode}>MODE: {active}</span>
      <span className={styles.hints}>1–6 MODULES　 ESC CLOSE　 ? KEYS</span>
      <span role="status" className={online ? styles.online : styles.offline}>
        {online ? "[✓] ONLINE" : "[!] OFFLINE"}
      </span>
    </footer>
  );
}

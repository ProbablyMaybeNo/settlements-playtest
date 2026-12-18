"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FeedbackProvider } from "../feedback/FeedbackContext";
import { FeedbackDialog } from "../feedback/FeedbackDialog";
import { FlagProvider } from "../flags/Flags";
import { Dialog } from "@/components/terminal/Dialog";
import { OpenFeedback, PaneCommands } from "./commands";
import { modules, type Panel } from "./modules";
import { KeysHelp, PaneMenu, TopBar } from "./Navigation";
import { StatusLine } from "./StatusLine";
import styles from "./shell.module.css";

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const previous = useRef(path);
  const active =
    modules.findLast((m) => path === m.path || path.startsWith(m.path + "/"))?.label ?? "404";
  const [panel, setPanel] = useState<Panel | null>(null);
  const commands = useRef<Partial<Record<string, () => void>>>({});
  const close = () => setPanel(null);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // The app remains usable when offline caching is blocked.
      });
    }
    if (new URLSearchParams(location.search).get("feedback") === "1") {
      const timer = window.setTimeout(() => setPanel("feedback"), 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (previous.current === path) return;
    previous.current = path;
    if (active === "rules" || document.activeElement?.matches('[role="tab"]')) return;
    document.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true });
    document.getElementById("content")?.scrollTo(0, 0);
  }, [active, path]);

  function run(key: string) {
    if (panel === "help" && key === "?") close();
    else if (panel || document.querySelector("dialog[open]")) return false;
    else if (key === "f" || key === "f9") setPanel("feedback");
    else if (key === "?") setPanel("help");
    else if (key === "panes") setPanel("panes");
    else if (/^[1-7]$/.test(key)) router.push(modules[Number(key) - 1].path);
    else if (key === "/") {
      const input = document.getElementById("search-rules");
      if (input) input.focus();
      else router.push("/rules#search-rules");
    } else if (key === "p") {
      const print = document.querySelector<HTMLAnchorElement>("[data-roster-print]");
      if (print) print.click();
      else window.print();
    } else if (commands.current[key]) commands.current[key]();
    else if (["[", "]", "arrowleft", "arrowright"].includes(key)) {
      const tabs = [...document.querySelectorAll<HTMLElement>('[role="tab"]')];
      if (!tabs.length) return false;
      const index = tabs.findIndex((tab) => tab.ariaSelected === "true");
      const step = key === "[" || key === "arrowleft" ? -1 : 1;
      tabs[(index + step + tabs.length) % tabs.length].click();
    } else return false;
    return true;
  }

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      const target = event.target;
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.isComposing ||
        (event.repeat && !["ArrowDown", "ArrowUp", "j", "k"].includes(event.key))
      )
        return;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.closest("input,textarea,select,[contenteditable]") ||
          (event.key === "Enter" && target.closest("a,button,summary")))
      )
        return;
      if (run(event.key.toLowerCase())) event.preventDefault();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });

  return (
    <FlagProvider>
      <FeedbackProvider>
        <div className={styles.shell}>
          <a href="#content" className={styles.skip} data-print="hide">
            Skip to main content
          </a>
          <TopBar active={active} open={() => setPanel("panes")} />
          <main
            id="content"
            tabIndex={-1}
            className={styles.content}
            data-legacy={["roster", "battle", "sheet"].includes(active)}
          >
            <OpenFeedback.Provider value={() => setPanel("feedback")}>
              <PaneCommands.Provider value={commands}>{children}</PaneCommands.Provider>
            </OpenFeedback.Provider>
          </main>
          <StatusLine active={active} run={run} />
          {panel === "feedback" && <FeedbackDialog close={close} />}
          {panel === "help" && (
            <Dialog title="keybind help" onDismiss={close}>
              <KeysHelp />
            </Dialog>
          )}
          {panel === "panes" && (
            <Dialog title="panes" onDismiss={close}>
              <PaneMenu active={active} close={close} />
            </Dialog>
          )}
        </div>
      </FeedbackProvider>
    </FlagProvider>
  );
}

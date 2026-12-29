"use client";

import { identity } from "@/lib/auth";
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
import { TouchTargets } from "./TouchTargets";

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const [user, setUser] = useState("");
  useEffect(() => {
    let revision = 0;
    async function sync() {
      const current = ++revision;
      const name = await identity();
      if (current === revision) setUser(name);
    }
    function storage(event: StorageEvent) {
      if (event.key === "settlements.auth.v1") void sync();
    }
    void sync();
    const timer = setInterval(sync, 60000);
    window.addEventListener("account", sync);
    window.addEventListener("storage", storage);
    return () => {
      revision++;
      clearInterval(timer);
      window.removeEventListener("account", sync);
      window.removeEventListener("storage", storage);
    };
  }, []);
  useEffect(() => {
    if (user && path === "/login") router.replace("/");
  }, [user, path, router]);
  const previous = useRef(path);
  const focusTab = useRef(false);
  const active =
    path === "/login"
      ? "login"
      : (modules.findLast((m) => path === m.path || path.startsWith(m.path + "/"))?.label ?? "404");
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
    if (focusTab.current) {
      focusTab.current = false;
      const tab = document.querySelector<HTMLElement>('.modes [aria-selected="true"]');
      if (tab) {
        tab.focus();
        return;
      }
    }
    if (active === "rules") return;
    document.querySelector<HTMLElement>("main h1")?.focus({ preventScroll: true });
    document.getElementById("content")?.scrollTo(0, 0);
  }, [active, path]);

  function run(key: string) {
    if (panel === "help" && key === "?") close();
    else if (panel || document.querySelector("dialog[open]")) return false;
    else if (key === "f" || key === "f9") setPanel("feedback");
    else if (key === "?") setPanel("help");
    else if (key === "panes") setPanel("panes");
    else if (key === "m" || /^[0-6]$/.test(key)) router.push(modules[Number(key) || 0].path);
    else if (key === "s" && active === "battle") router.push("/battle/setup");
    else if (key === "t" && active === "battle") router.push("/testing?guide=1");
    else if (key === "/") {
      const input = document.getElementById("search-rules");
      if (commands.current["/"]) commands.current["/"]();
      else if (input) input.focus();
      else router.push("/rules#search-rules");
    } else if (key === "p") {
      const print = document.querySelector<HTMLAnchorElement>("[data-roster-print]");
      if (print) print.click();
      else window.print();
    } else if (key === "g" && document.querySelector("[data-drawer-flag]")) {
      document.querySelector<HTMLButtonElement>("[data-drawer-flag]")!.click();
    } else if (key === "enter" && document.querySelector("[data-open-card]")) {
      document.querySelector<HTMLAnchorElement>("[data-open-card]")!.click();
    } else if (commands.current[key]) commands.current[key]();
    else return false;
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
      if (
        target instanceof HTMLElement &&
        target.closest('.modes [role="tab"]') &&
        ["ArrowRight", "ArrowLeft"].includes(event.key)
      )
        focusTab.current = true;
      if (run(event.key.toLowerCase())) event.preventDefault();
    }
    window.addEventListener("keydown", shortcut);
    document.documentElement.dataset.shortcutsReady = "true";
    return () => {
      window.removeEventListener("keydown", shortcut);
      delete document.documentElement.dataset.shortcutsReady;
    };
  });

  return (
    <FlagProvider>
      <FeedbackProvider>
        <div className={styles.shell}>
          <TouchTargets />
          <a href="#content" className={styles.skip} data-print="hide">
            Skip to main content
          </a>
          <TopBar user={user} active={active} open={() => setPanel("panes")} />
          <main id="content" tabIndex={-1} className={styles.content}>
            <OpenFeedback.Provider value={(quick) => setPanel(quick ? "feedback" : "report")}>
              <PaneCommands.Provider value={commands}>{children}</PaneCommands.Provider>
            </OpenFeedback.Provider>
          </main>
          <StatusLine user={user} active={active} run={run} />
          {(panel === "feedback" || panel === "report") && (
            <FeedbackDialog report={panel === "report"} close={close} />
          )}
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

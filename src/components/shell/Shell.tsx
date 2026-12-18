"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FeedbackProvider } from "../feedback/FeedbackContext";
import { FeedbackDialog } from "../feedback/FeedbackDialog";
import { FlagProvider } from "../flags/Flags";
import { Dialog } from "@/components/terminal/Dialog";
import { modules, type Panel } from "./modules";
import { KeysHelp, MoreMenu, Navigation, TopBar } from "./Navigation";
import { StatusLine } from "./StatusLine";
import styles from "./shell.module.css";

export function Shell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const path = usePathname();
  const previous = useRef(path);
  const active =
    modules.find((m) => m.path === path || (m.path !== "/" && path.startsWith(m.path + "/")))?.label ??
    "404";
  const [panel, setPanel] = useState<Panel | null>(null);
  const close = () => setPanel(null);

  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      Promise.resolve()
        .then(() => navigator.serviceWorker.register("/sw.js"))
        .catch(() => {
          // The app remains usable when offline caching is blocked.
        });
    }
    if (new URLSearchParams(location.search).get("feedback") === "1") {
      const timer = window.setTimeout(() => setPanel("FEEDBACK"), 0);
      return () => window.clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (previous.current !== path) {
      previous.current = path;
      if (document.activeElement?.matches('[role="tab"]')) return;
      const target = location.hash === "#search-rules" ? "#search-rules" : "h1";
      document.querySelector<HTMLElement>(target)?.focus({ preventScroll: true });
    }
  }, [path]);

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        event.defaultPrevented ||
        event.repeat ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.isComposing
      )
        return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest("input, textarea, select"))
      )
        return;
      if (panel === "KEYS" || panel === "FEEDBACK" || (!panel && document.querySelector("dialog[open]")))
        return;
      const key = event.key.toUpperCase();
      const number = /^F?[1-7]$/.test(key) ? Number(key.at(-1)) : 0;
      if (key === "F9" || key === "9") {
        setPanel("FEEDBACK");
      } else if (key === "/") {
        close();
        const search = document.getElementById("search-rules");
        if (search) search.focus();
        else router.push("/rules#search-rules");
      } else if (key === "?") {
        setPanel("KEYS");
      } else if (number === 7 && window.matchMedia("(max-width: 1023px)").matches) {
        setPanel("MORE");
      } else if (number >= 1 && number <= modules.length) {
        close();
        router.push(modules[number - 1].path);
      } else if (key === "P") {
        close();
        const print = document.querySelector<HTMLAnchorElement>("[data-roster-print]");
        if (print) print.click();
        else window.print();
      } else return;
      event.preventDefault();
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [router, panel]);

  return (
    <FlagProvider>
      <FeedbackProvider>
        <div className={styles.shell}>
          <a href="#content" className={styles.skip} data-print="hide">
            Skip to main content
          </a>
          <TopBar
            active={active === "BATTLE" || active === "ROSTER" ? path.slice(1).toUpperCase() : active}
            open={setPanel}
          />
          <Navigation active={active} open={setPanel} />
          <main id="content" tabIndex={-1} className={styles.content}>
            {children}
          </main>
          <StatusLine active={active} />
          {panel === "FEEDBACK" ? (
            <FeedbackDialog close={close} />
          ) : (
            panel && (
              <Dialog key={panel} title={panel} sheet={panel === "MORE"} onDismiss={close}>
                {panel === "MORE" ? <MoreMenu open={setPanel} close={close} /> : <KeysHelp />}
              </Dialog>
            )
          )}
        </div>
      </FeedbackProvider>
    </FlagProvider>
  );
}

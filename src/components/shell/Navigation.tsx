import Link from "next/link";
import { useSyncExternalStore } from "react";
import { modules } from "./modules";
import styles from "./shell.module.css";
import { Account, Telemetry } from "./StatusLine";

type Props = { user: string; active: string; open: () => void };

function paneLink(item: (typeof modules)[number], active: string, close?: () => void) {
  return (
    <Link
      key={item.path}
      href={item.path}
      onNavigate={close}
      aria-current={active === item.label ? "page" : undefined}
      className={styles.item}
    >
      <span aria-hidden="true">{item.number}</span>
      {item.label}
    </Link>
  );
}

function subscribeCrt(update: () => void) {
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributeFilter: ["data-crt"] });
  return () => observer.disconnect();
}

function CrtToggle() {
  const state = useSyncExternalStore(
    subscribeCrt,
    () => document.documentElement.dataset.crt,
    () => undefined,
  );

  function toggle() {
    const root = document.documentElement;
    const next = root.dataset.crt === "on" ? "off" : "on";
    root.dataset.crt = next;
    try {
      localStorage.setItem("settlements.crt.v1", next);
    } catch {
      // The preference still works for this page when storage is blocked.
    }
  }

  return (
    <button
      type="button"
      className={styles.crt}
      data-print="hide"
      title="CRT effects"
      aria-pressed={state === undefined ? undefined : state === "on"}
      onClick={toggle}
    >
      crt:<span>{state}</span>
    </button>
  );
}

export function TopBar({ active, open, user }: Props) {
  const login = active === "login",
    home = active === "menu",
    inner = !login && !home;
  return (
    <header className={styles.header} data-print="hide" data-inner={inner}>
      {inner && (
        <>
          <Link className={styles.mobile} href="/">
            [← menu]
          </Link>
          <strong className={styles.mobile}>
            {active === "testing"
              ? "Settlements Terminal"
              : (modules.find((m) => m.label === active)?.title ?? "404")}
          </strong>
          <button className={styles.more} aria-label="More panes" aria-haspopup="dialog" onClick={open}>
            [⋯]
          </button>
        </>
      )}
      {inner ? (
        <nav className={styles.nav} aria-label="Main modules">
          {paneLink(modules[0], active)}
          <strong>Settlements Terminal</strong>
          {modules.slice(1).map((m) => paneLink(m, active))}
        </nav>
      ) : (
        <strong>
          {login ? (
            "settlements v0.7"
          ) : (
            <>
              Settlements Terminal<span className={styles.desktop}> · v0.7</span>
            </>
          )}
        </strong>
      )}
      <CrtToggle />
      {!login && (
        <>
          <Telemetry />
          <Account user={user} />
        </>
      )}
    </header>
  );
}

export function PaneMenu({ active, close }: { active: string; close: () => void }) {
  return (
    <div className={styles.menu}>{modules.slice(1).map((item) => paneLink(item, active, close))}</div>
  );
}

export function KeysHelp() {
  const entries = [
    ["0 m", "main menu"],
    ["1–6", "switch pane"],
    ["s t", "setup / guide"],
    ["↑↓ j k", "select row"],
    ["↵", "open selection"],
    ["/", "filter rules"],
    ["[ ] ← →", "cycle view"],
    ["g", "flag rule"],
    ["p", "print"],
    ["r", "reset battle"],
    ["f F9", "feedback"],
    ["?", "toggle help"],
    ["esc", "close / clear"],
  ];
  return (
    <dl className={styles.help}>
      {entries.map(([key, label]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{label}</dd>
        </div>
      ))}
    </dl>
  );
}

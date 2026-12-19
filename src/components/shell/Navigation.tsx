import meta from "@/data/generated/meta.json";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { modules } from "./modules";
import styles from "./shell.module.css";
import { Telemetry } from "./StatusLine";

type Props = { active: string; open: () => void };

function paneLink(item: (typeof modules)[number], active: string, close?: () => void) {
  return (
    <Link
      key={item.path}
      href={item.path}
      onNavigate={close}
      aria-current={active === item.label ? "page" : undefined}
      className={styles.item}
    >
      <span>{item.number}</span>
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

export function TopBar({ active, open }: Props) {
  return (
    <header className={styles.header} data-print="hide">
      <div className={styles.identity}>
        <Link href="/">settlements v0.7</Link>
        <span>
          rules <b>{meta.ruleCount}</b>　items <b>{meta.itemCount}</b>
        </span>
      </div>
      <nav className={styles.nav} aria-label="Main modules">
        {modules.map((item) => paneLink(item, active))}
        <button
          className={styles.more}
          aria-haspopup="dialog"
          aria-label="More panes"
          data-selected={active === "setl" || active === "map"}
          onClick={open}
        >
          ⋯
        </button>
      </nav>
      <div className={styles.tools}>
        <CrtToggle />
        <Telemetry />
      </div>
    </header>
  );
}

export function PaneMenu({ active, close }: { active: string; close: () => void }) {
  return <div className={styles.menu}>{modules.map((item) => paneLink(item, active, close))}</div>;
}

export function KeysHelp() {
  const entries = [
    ["1–7", "switch pane"],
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

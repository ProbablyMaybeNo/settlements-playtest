"use client";

import Link from "next/link";
import {
  createContext,
  useContext,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { getCard, terms } from "../../lib/rules";
import type { Card, GlossaryEntry } from "../../types/vault";
import { FlagStrip, useFlags } from "../flags/Flags";
import { annotateHtml, annotateText } from "./annotate";
import { definition } from "./help";
import styles from "./inspect.module.css";

type Inspection = {
  entry: GlossaryEntry;
  trigger: HTMLElement;
  flag?: "direct" | "drawer";
  nested?: GlossaryEntry;
};
type Context = {
  inspection: Inspection | null;
  show: (value: Inspection | null) => void;
  id: string;
  suffix: string;
};

const Inspect = createContext<Context | null>(null);

export function InspectProvider({ children, suffix = "" }: { children: ReactNode; suffix?: string }) {
  const id = useId();
  const [inspection, show] = useState<Inspection | null>(null);
  return <Inspect.Provider value={{ inspection, show, id, suffix }}>{children}</Inspect.Provider>;
}

function cardEntry(card: Card): GlossaryEntry {
  const glossary = terms.get(card.name);
  if (glossary?.id === card.id && glossary.kind === "keyword") return glossary;
  const kind = card.cardKind === "Weapon" ? "weapon" : card.cardKind === "Skill" ? "skill" : "item";
  return { id: card.id, name: card.name, kind, term: card.name, def: card.summary };
}

export function InspectChip(
  props: { entry: GlossaryEntry; label?: string; inline?: boolean } | { card: Card; label?: string; inline?: boolean },
) {
  const entry = "entry" in props ? props.entry : cardEntry(props.card);
  const label = props.label ?? entry.term;
  const { inspection, show, id, suffix } = useContext(Inspect)!;
  const chipId = useId();
  const expanded = inspection?.trigger.id === chipId;
  const nested = useContext(Inside);
  if (nested && inspection?.nested) {
    return (
      <Link className={styles.chip} data-inline-link={props.inline ? "" : undefined} href={`/rules/${entry.id}${suffix}`} onNavigate={() => show(null)}>
        {entry.term}
      </Link>
    );
  }
  const common = {
    id: chipId,
    "aria-label": label === "?" ? "Inspect " + entry.term : undefined,
    className: styles.chip,
    "data-inspect-id": entry.id,
    "data-hint": definition(entry),
    "data-inspect-term": entry.term,
    "aria-expanded": expanded,
    "aria-controls": id,
    onClick: ({ currentTarget: trigger }: { currentTarget: HTMLElement }) => {
      if (nested && inspection) return show({ ...inspection, nested: entry });
      show(expanded ? null : { entry, trigger });
    },
  };
  return (
    <>
      {props.inline ? (
        // Native buttons cannot form inline boxes, so inline glossary terms use an accessible span.
        <span
          {...common}
          role="button"
          tabIndex={0}
          data-inline-link=""
          data-print="hide"
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              if (event.key === "Enter" && !event.repeat) event.currentTarget.click();
            }
          }}
          onKeyUp={(event) => {
            if (event.key === " ") {
              event.preventDefault();
              event.currentTarget.click();
            }
          }}
        >
          {label}
        </span>
      ) : (
        <button {...common} type="button">
          {label}
        </button>
      )}
      <span className={styles.print}>{label}</span>
    </>
  );
}

const Inside = createContext(false);

function chip(entry: GlossaryEntry, key: number, inline = false) {
  return <InspectChip key={key} entry={entry} inline={inline} />;
}

export function RichRuleText({ html, owner, underPageTitle = false, inlineLinks = false }: { html: string; owner?: string; underPageTitle?: boolean; inlineLinks?: boolean }) {
  const { suffix } = useContext(Inspect)!;
  return <div className={styles.prose}>{annotateHtml(html, chip, owner, suffix, underPageTitle, inlineLinks)}</div>;
}

export function InspectFlag({ card }: { card: Card }) {
  const { inspection, show } = useContext(Inspect)!;
  return (
    <button
      data-section-flag=""
      aria-label={"[g] Flag " + card.id}
      aria-expanded={inspection?.flag === "direct" && inspection.entry.id === card.id}
      onClick={({ currentTarget: trigger }) => show({ entry: cardEntry(card), trigger, flag: "direct" })}
    >
      [g]
    </button>
  );
}

export function InlineInspector() {
  const { counts, queue } = useFlags();
  const { inspection, show, id, suffix } = useContext(Inspect)!;
  const panel = useRef<HTMLElement>(null);
  const trigger = inspection?.trigger;
  useLayoutEffect(() => {
    if (!trigger) return;
    const top = window.scrollY;
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.querySelector("dialog[open]")) {
        event.preventDefault();
        show(null);
      }
    }
    function outside(e: MouseEvent) {
      if (
        e.target instanceof Element &&
        !panel.current?.contains(e.target) &&
        !e.target.closest("dialog") &&
        !trigger
          ?.closest(".tui-pane")
          ?.contains(e.target.closest("[data-inspect-id],[data-section-flag]"))
      ) {
        show(null);
        // React restores the previously focused element after layout cleanup.
        // Leave deliberate focus changes to other controls alone.
        if (!e.target.closest("a,button,input,select,textarea,summary,[data-inline-link]"))
          requestAnimationFrame(() => trigger?.focus({ preventScroll: true }));
      }
    }
    window.addEventListener("click", outside, true);
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      window.removeEventListener("click", outside, true);
      if (trigger.isConnected) {
        trigger.focus({ preventScroll: true });
        window.scrollTo({ top });
      }
    };
  }, [trigger, show]);
  useLayoutEffect(() => {
    if (!inspection) return;
    if (!inspection.flag) {
      panel.current?.scrollTo(0, 0);
      panel.current?.focus({ preventScroll: true });
    }
    // A short mobile reader can grow behind the sticky bar when a definition opens.
    if (matchMedia("(max-width: 1023px)").matches)
      panel.current?.closest(".tui-pane")?.scrollIntoView({ block: "nearest" });
  }, [inspection]);
  if (!inspection) return <span hidden id={id} />;
  const entry = inspection.nested ?? inspection.entry;
  const card = getCard(entry.id)!;
  const queued = queue.some((flag) => flag.cardId === card.id);
  if (inspection.flag) {
    return (
      <aside ref={panel} id={id} aria-label="Flag inspector" className={styles.inline}>
        <FlagStrip
          key={card.id}
          card={card}
          close={() => show(inspection.flag === "direct" ? null : { ...inspection, flag: undefined })}
        />
      </aside>
    );
  }
  return (
    <Inside.Provider value>
      <aside className={styles.inline} id={id} ref={panel} tabIndex={-1} aria-label="Keyword inspector">
        <div>
          <strong>
            ▸ {entry.term} ({entry.id})
          </strong>
          <button data-drawer-flag="" onClick={() => show({ ...inspection, flag: "drawer" })}>
            [g] flag{queued ? " ◌ queued" : counts[card.id] ? " ● " + counts[card.id] : ""}
          </button>
          <button onClick={() => show(null)}>[esc] close</button>
        </div>
        <p>
          {entry.term === "Stat" || entry.term === "Stats"
            ? definition(entry)
            : annotateText(definition(entry), chip, new Set(), entry.id)}
        </p>
        {inspection.nested && (
          <button onClick={() => show({ ...inspection, nested: undefined })}>[←] back </button>
        )}
        <Link data-open-card="" href={`/rules/${entry.id}${suffix}`}>
          [↵ open {entry.id}] {entry.name}
        </Link>
      </aside>
    </Inside.Provider>
  );
}

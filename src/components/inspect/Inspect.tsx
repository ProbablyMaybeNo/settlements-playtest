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
import { FlagButton } from "../flags/Flags";
import { annotateHtml, annotateText } from "./annotate";
import styles from "./inspect.module.css";

type Inspection = {
  entry: GlossaryEntry;
  trigger: HTMLButtonElement;
  related: GlossaryEntry[];
  nested?: GlossaryEntry;
};
type Context = {
  inspection: Inspection | null;
  show: (value: Inspection | null) => void;
  id: string;
  suffix: string;
  inline: boolean;
};

const Inspect = createContext<Context | null>(null);

export function InspectProvider({
  children,
  suffix = "",
  inline = false,
}: {
  children: ReactNode;
  suffix?: string;
  inline?: boolean;
}) {
  const id = useId();
  const [inspection, show] = useState<Inspection | null>(null);
  return (
    <Inspect.Provider value={{ inspection, show, id, suffix, inline }}>
      {children}
      {!inline && inspection && <Inspector current={inspection} />}
    </Inspect.Provider>
  );
}

function cardEntry(card: Card): GlossaryEntry {
  const glossary = terms.get(card.name);
  if (glossary?.id === card.id && glossary.kind === "keyword") return glossary;
  const kind = card.cardKind === "Weapon" ? "weapon" : card.cardKind === "Skill" ? "skill" : "item";
  return { id: card.id, name: card.name, kind, term: card.name, def: card.summary };
}

export function InspectChip(props: { entry: GlossaryEntry } | { card: Card; label?: string }) {
  const entry = "entry" in props ? props.entry : cardEntry(props.card);
  const label = "card" in props ? (props.label ?? entry.term) : entry.term;
  const { inspection, show, id, suffix, inline } = useContext(Inspect)!;
  const chipId = useId();
  const expanded = inspection?.trigger.id === chipId;
  const nested = useContext(Inside);
  if (nested && inspection?.nested) {
    return (
      <Link className={styles.chip} href={`/rules/${entry.id}${suffix}`} onNavigate={() => show(null)}>
        {entry.term}
      </Link>
    );
  }
  return (
    <>
      <button
        id={chipId}
        type="button"
        className={styles.chip}
        data-inspect-id={entry.id}
        data-inspect-term={entry.term}
        aria-expanded={expanded}
        aria-controls={expanded ? id : undefined}
        aria-haspopup={inline ? undefined : "dialog"}
        onClick={({ currentTarget: trigger }) => {
          if (nested && inspection) return show({ ...inspection, nested: entry });
          const block = trigger.closest("td, li, p");
          const siblings = block?.querySelectorAll<HTMLElement>("[data-inspect-term]") ?? [];
          const related = Array.from(siblings)
            .map((el) => terms.get(el.dataset.inspectTerm!))
            .filter((term): term is GlossaryEntry => !!term && term !== entry);
          show({ entry, trigger, related });
        }}
      >
        {label}
      </button>
      <span className={styles.print}>{label}</span>
    </>
  );
}

const Inside = createContext(false);

function chip(entry: GlossaryEntry, key: number) {
  return <InspectChip key={key} entry={entry} />;
}

export function RichRuleText({ html, owner }: { html: string; owner?: string }) {
  const { suffix } = useContext(Inspect)!;
  return <div className={styles.prose}>{annotateHtml(html, chip, owner, suffix)}</div>;
}

function Inspector({ current }: { current: Inspection }) {
  const { id, show, suffix } = useContext(Inspect)!;
  const dialog = useRef<HTMLDialogElement>(null);
  const { trigger, nested, related } = current;
  const entry = nested ?? current.entry;
  const card = getCard(entry.id)!;
  const used = new Set<string>();
  const definition = annotateText(entry.def, chip, used, entry.id);
  const extras = nested ? [] : related.filter((e) => !used.has(e.term)).slice(0, 3 - used.size);
  const touch = useRef(0);

  useLayoutEffect(() => {
    const node = dialog.current!;
    const scrollY = window.scrollY;
    const scrollX = window.scrollX;
    const sheet = window.matchMedia("(max-width: 767px)");
    if (sheet.matches) node.showModal();
    else node.show();

    function place() {
      if (sheet.matches) {
        node.style.removeProperty("top");
        node.style.removeProperty("left");
        return;
      }
      const anchor = trigger.getBoundingClientRect();
      const height = node.offsetHeight;
      const below = anchor.bottom + 8;
      const top = below + height <= innerHeight - 8 ? below : anchor.top - height - 8;
      node.style.top = Math.max(8, Math.min(top, innerHeight - height - 8)) + "px";
      node.style.left = Math.max(8, Math.min(anchor.left, innerWidth - node.offsetWidth - 8)) + "px";
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape" && !document.querySelector("dialog:modal:not([data-inspector])")) {
        event.preventDefault();
        show(null);
      }
    }
    const observer = new ResizeObserver(place);
    observer.observe(node);
    place();
    window.addEventListener("resize", place);
    window.addEventListener("keydown", escape);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", place);
      window.removeEventListener("keydown", escape);
      node.close();
      // Restore after React and the browser have finished dismissing the dialog.
      queueMicrotask(() => {
        if (!trigger.isConnected) return;
        trigger.focus({ preventScroll: true });
        if (window.scrollY !== scrollY || window.scrollX !== scrollX) window.scrollTo(scrollX, scrollY);
      });
    };
  }, [trigger, show]);

  useLayoutEffect(() => {
    dialog.current!.scrollTop = 0;
    dialog.current!.focus({ preventScroll: true });
  }, [entry]);

  return (
    <Inside.Provider value>
      <div
        className={styles.scrim}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => show(null)}
        data-print="hide"
      />
      <dialog
        ref={dialog}
        id={id}
        data-inspector=""
        className={styles.inspector}
        aria-labelledby={id + "-title"}
        onCancel={(event) => {
          event.preventDefault();
          show(null);
        }}
        onClick={(event) => {
          if (event.target === event.currentTarget) show(null);
        }}
      >
        <div>
          <h2
            id={id + "-title"}
            onTouchStart={(event) => {
              touch.current = event.touches[0].clientY;
            }}
            onTouchEnd={(event) => {
              if (event.changedTouches[0].clientY - touch.current > 60) show(null);
            }}
          >
            INSPECT: {card.kind === "rule" && entry.kind === "item" ? "RULE" : entry.kind.toUpperCase()}
          </h2>
          <div className={styles.body}>
            {nested && <button onClick={() => show({ ...current, nested: undefined })}>[← BACK]</button>}
            <h3>
              {entry.term} <span>{entry.id}</span>
            </h3>
            <p>{definition}</p>
            {(entry.kind === "weapon" || entry.kind === "skill") &&
              card.profile.slice(1, 4).map(({ field, value }) => (
                <p key={field}>
                  {field} · {value}
                </p>
              ))}
            {!!extras.length && <p>{extras.map(chip)}</p>}
            <div className={styles.actions}>
              <Link href={`/rules/${entry.id}${suffix}`} onNavigate={() => show(null)}>
                [↵ OPEN FULL CARD]
              </Link>
              <FlagButton card={card} />
              <button onClick={() => show(null)}>[X] ESC</button>
            </div>
          </div>
        </div>
      </dialog>
    </Inside.Provider>
  );
}

export function InlineInspector() {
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
    window.addEventListener("keydown", escape);
    return () => {
      window.removeEventListener("keydown", escape);
      if (trigger.isConnected) {
        trigger.focus({ preventScroll: true });
        window.scrollTo({ top });
      }
    };
  }, [trigger, show]);
  useLayoutEffect(() => {
    if (!inspection) return;
    panel.current?.focus({ preventScroll: true });
    // A short mobile reader can grow behind the sticky bar when a definition opens.
    panel.current?.closest(".tui-pane")?.scrollIntoView({ block: "nearest" });
  }, [inspection]);
  if (!inspection) return null;
  const entry = inspection.nested ?? inspection.entry;
  return (
    <Inside.Provider value>
      <aside className={styles.inline} id={id} ref={panel} tabIndex={-1} aria-label="Keyword inspector">
        <div>
          <strong>
            ▸ {entry.term} ({entry.id})
          </strong>
          <button onClick={() => show(null)}>[esc] close</button>
        </div>
        <p>{annotateText(entry.def, chip, new Set(), entry.id)}</p>
        {inspection.nested && (
          <button onClick={() => show({ ...inspection, nested: undefined })}>[←] back </button>
        )}
        <Link href={`/rules/${entry.id}${suffix}`}>[↵] open {entry.name}</Link>
      </aside>
    </Inside.Provider>
  );
}

"use client";

import Link from "next/link";
import { useRef, useState, useSyncExternalStore, type KeyboardEvent } from "react";
import { setupSteps, setupSummary, type SetupStep } from "@/data/setupSteps";
import { statCards } from "@/data/rosters";
import { getCard } from "@/lib/rules";
import type { Card } from "@/types/vault";
import { InspectChip } from "../inspect/Inspect";
import { Dialog } from "../terminal/Dialog";
import styles from "./setupGuide.module.css";

type OpenCard = (card: Card, trigger: HTMLAnchorElement) => void;
type Props =
  { variant: "page"; onOpenCard: OpenCard } | { variant: "modal"; onDismiss: () => void };

export function SetupGuide(props: Props) {
  return props.variant === "page" ? (
    <GuidePage onOpenCard={props.onOpenCard} />
  ) : (
    <GuideModal onDismiss={props.onDismiss} />
  );
}

function StepBody({ step, onOpenCard, separatePrimary = false }: { step: SetupStep; onOpenCard?: OpenCard; separatePrimary?: boolean }) {
  return (
    <div className={styles.body}>
      {step.formula && <strong>{step.formula}</strong>}
      <p>{step.summary}</p>
      <ul>
        {step.checklist.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
      {step.statChips && (
        <div className={styles.row}>
          {step.statChips.map((key) =>
            onOpenCard ? (
              <InspectChip key={key} card={getCard(statCards[key])!} label={key} />
            ) : (
              <span key={key}>{key}</span>
            ),
          )}
        </div>
      )}
      <div className={styles.row}>
        {step.cards.map(({ card, label }) => {
          const href = "/rules/" + card.id;
          const chip = `[${card.id} ${label}]`;
          return onOpenCard ? (
            <Link
              key={card.id}
              href={href}
              prefetch={false}
              onClick={(event) => {
                if (
                  event.button ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                )
                  return;
                event.preventDefault();
                onOpenCard(card, event.currentTarget);
              }}
            >
              {chip}
            </Link>
          ) : (
            <details key={card.id}>
              <summary>{chip}</summary>
              <p>{card.summary || card.ruleText}</p>
              <Link href={href}>[↗ open full card]</Link>
            </details>
          );
        })}
      </div>
      {(!onOpenCard || step.id !== "finish") && (
        <div className={styles.row}>
          {step.links?.filter(({ primary }) => !separatePrimary || !primary).map(({ href, label, primary }) => (
            <Link key={href} href={href} className={primary ? "primary" : undefined}>
              [{label}]
            </Link>
          ))}
          {!onOpenCard && <Link href="/rules?mode=learn">[open full guide ↗]</Link>}
        </div>
      )}
    </div>
  );
}

const mobileQuery = "screen and (max-width: 767px)";
function subscribe(onChange: () => void) {
  const media = matchMedia(mobileQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function GuidePage({ onOpenCard }: { onOpenCard: OpenCard }) {
  const mobile = useSyncExternalStore(
    subscribe,
    () => matchMedia(mobileQuery).matches,
    () => false,
  );
  return <Steps key={String(mobile)} mobile={mobile} onOpenCard={onOpenCard} />;
}

function Steps({ mobile, onOpenCard }: { mobile: boolean; onOpenCard: OpenCard }) {
  const [expanded, setExpanded] = useState(() =>
    mobile ? [1] : setupSteps.map((step) => step.stepNumber),
  );
  const all = expanded.length === setupSteps.length;
  function toggle(n: number, open: boolean) {
    setExpanded((current) => (open ? [...current, n] : current.filter((item) => item !== n)));
  }
  return (
    <div className={styles.page}>
      <h2>{setupSummary}</h2>
      <nav aria-label="Setup guide steps" className={styles.row} data-print="hide">
        {setupSteps.map(({ id, stepNumber: n, shortLabel }) => (
          <a
            key={id}
            href={"#step-" + n}
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              if (!expanded.includes(n)) toggle(n, true);
              requestAnimationFrame(() =>
                document.querySelector<HTMLElement>(`#step-${n} summary`)?.focus(),
              );
            }}
          >
            [{n} {shortLabel}]
          </a>
        ))}
        {mobile && (
          <button onClick={() => setExpanded(all ? [] : setupSteps.map((step) => step.stepNumber))}>
            [{all ? "collapse" : "expand"} all]
          </button>
        )}
      </nav>
      {setupSteps.map((step) => {
        const n = step.stepNumber;
        const open = expanded.includes(n);
        return (
          <details className={styles.step} id={"step-" + n} key={step.id} open={open}>
            <summary
              onClick={(event) => {
                event.preventDefault();
                toggle(n, !open);
              }}
            >
              <span>
                [0{n}] {step.title}
              </span>
              <small>{step.estimate}</small>
            </summary>
            <StepBody step={step} onOpenCard={onOpenCard} />
          </details>
        );
      })}
      <div className={styles.row}>
        <Link href="/roster">[→ inspect pre-built crews]</Link>
        <Link href="/battle/setup">[→ open battle setup]</Link>
        <Link href="/battle/scratchpad">[→ open tracker]</Link>
      </div>
    </div>
  );
}

function subscribeNarrow(update: () => void) {
  const query = matchMedia("screen and (max-width: 359px)");
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}
function narrowSnapshot() {
  return matchMedia("screen and (max-width: 359px)").matches;
}

function GuideModal({ onDismiss }: { onDismiss: () => void }) {
  const [index, setIndex] = useState(0);
  const narrow = useSyncExternalStore(subscribeNarrow, narrowSnapshot, () => false);
  const finishAction =
    narrow && setupSteps[index].id === "finish"
      ? setupSteps[index].links?.find((link) => link.primary)
      : undefined;
  const tabs = useRef<HTMLDivElement>(null);
  const count = setupSteps.length;
  function focusTab(target: number) {
    tabs.current?.querySelectorAll("button")[target].focus();
  }
  function move(target: number) {
    setIndex(target);
    // Keep focus inside the dialog when the pressed control becomes disabled.
    if (target === 0 || target === count - 1) focusTab(target);
  }
  function navigate(event: KeyboardEvent) {
    const targets: Record<string, number> = {
      ArrowRight: (index + 1) % count,
      ArrowLeft: (index + count - 1) % count,
      Home: 0,
      End: count - 1,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    setIndex(target);
    focusTab(target);
  }
  return (
    <Dialog title="SETUP TEST BATTLE" className={styles.modal} onDismiss={onDismiss}>
      <div
        className={styles.tabs}
        role="tablist"
        aria-label="Setup steps"
        ref={tabs}
        onKeyDown={navigate}
        data-print="hide"
      >
        {setupSteps.map((step, i) => (
          <button
            key={step.id}
            role="tab"
            id={"setup-tab-" + i}
            aria-selected={index === i}
            aria-controls={"setup-panel-" + i}
            tabIndex={index === i ? 0 : -1}
            onClick={() => setIndex(i)}
          >
            [{step.stepNumber} {step.shortLabel}]
          </button>
        ))}
      </div>
      {setupSteps.map((step, i) => (
        <div
          key={step.id}
          className={finishAction && index === i ? `${styles.panel} ${styles.finish}` : styles.panel}
          role="tabpanel"
          hidden={index !== i}
          id={"setup-panel-" + i}
          aria-labelledby={"setup-tab-" + i}
          tabIndex={0}
        >
          {index === i && (
            <>
              <h3
                data-initial=""
                tabIndex={-1}
                aria-live="polite"
                onKeyDown={(event) => {
                  if (event.key === "Tab" && !event.shiftKey) {
                    event.preventDefault();
                    event.stopPropagation();
                    focusTab(index);
                  }
                }}
              >
                <span>
                  STEP {step.stepNumber} OF {count} — {step.title.toUpperCase()}
                </span>
                <small>{step.estimate}</small>
              </h3>
              <StepBody step={step} separatePrimary={!!finishAction && index === i} />
            </>
          )}
        </div>
      ))}
      {finishAction && (
        <div className={styles.continue} data-print="hide">
          <Link href={finishAction.href} className="primary">
            [{finishAction.label}]
          </Link>
        </div>
      )}
      <div className={styles.controls} data-print="hide">
        <button disabled={!index} onClick={() => move(index - 1)}>
          [← prev]
        </button>
        {index + 1} / {count}
        <button disabled={index === count - 1} onClick={() => move(index + 1)}>
          [next →]
        </button>
      </div>
    </Dialog>
  );
}

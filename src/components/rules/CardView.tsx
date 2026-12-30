"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { getCard, neighbors } from "@/lib/rules";
import type { Card, CardId } from "@/types/vault";
import { FlagStrip, useFlags } from "../flags/Flags";
import { InlineInspector, InspectProvider, RichRuleText } from "../inspect/Inspect";
import { TuiPane } from "../terminal/TuiPane";
import styles from "./card.module.css";

function CopyLink({ id }: { id: CardId }) {
  const [label, setLabel] = useState("COPY LINK");
  useEffect(() => {
    if (label === "COPY LINK") return;
    const timer = window.setTimeout(() => setLabel("COPY LINK"), 2000);
    return () => window.clearTimeout(timer);
  }, [label]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(new URL("/rules/" + id, location.origin).href);
      setLabel("✓ COPIED");
    } catch {
      setLabel("✗ COPY FAILED");
    }
  }
  return (
    <button onClick={copy} aria-live="polite">
      [{label}]
    </button>
  );
}

type Props = {
  back: () => void;
  card: Card;
  suffix: string;
  detail?: boolean;
  focused: boolean;
  onFocus: () => void;
  flagRef: React.RefObject<HTMLButtonElement | null>;
};

const singlePane = "(max-width: 767px)";

function subscribeLayout(onChange: () => void) {
  const media = matchMedia(singlePane);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

export function CardView({ back, card, suffix, focused, detail = focused, onFocus, flagRef }: Props) {
  // On narrow screens the index and its page heading are hidden behind the reader.
  const isSinglePane = useSyncExternalStore(
    subscribeLayout,
    () => matchMedia(singlePane).matches,
    () => false,
  );
  const { previous, next } = neighbors(card);
  const catalogue = card.catalogueId && getCard(card.catalogueId);
  const reader = useRef<HTMLElement>(null);
  const { queue, counts } = useFlags();
  const [flagging, setFlagging] = useState(false);
  const queued = queue.some((flag) => flag.cardId === card.id);
  const count = counts[card.id];
  const credit = card.profile.find((p) => p.field === "Credits");
  const link = (id: CardId) => `/rules/${id}${suffix}`;

  useLayoutEffect(() => {
    if (focused && reader.current && !reader.current.contains(document.activeElement)) {
      reader.current.focus({ preventScroll: true });
      if (matchMedia("(max-width: 1023px)").matches) reader.current.scrollIntoView();
    }
  }, [focused]);

  useLayoutEffect(() => {
    if (flagging) reader.current?.scrollIntoView({ block: "nearest" });
  }, [flagging]);

  function closeFlag() {
    setFlagging(false);
    flagRef.current?.focus({ preventScroll: true });
  }

  return (
    <InspectProvider suffix={suffix}>
      <TuiPane
        page={detail && isSinglePane}
        title={`${card.id} ${card.name}`}
        className={`tui-pane-wrap ${styles.reader}`}
        ref={reader}
        tabIndex={-1}
        focused={focused}
        onFocus={onFocus}
        onPointerDown={onFocus}
        right={
          <>
            {" "}
            <button className={styles.back} onClick={back}>
              [← list]
            </button>
            <button ref={flagRef} onClick={() => setFlagging(true)} aria-expanded={flagging}>
              [g] flag{queued ? " ◌ queued" : count ? ` ● ${count}` : ""}
            </button>
          </>
        }
        footer={flagging ? <FlagStrip card={card} close={closeFlag} /> : <InlineInspector />}
      >
        <article>
          <div className={styles.meta}>
            <span>
              kind <b>{card.kind}</b>
            </span>
            <span>
              cat <b>{card.category}</b>
            </span>
            <span>
              status <b data-status={card.status}>● {card.status}</b>
            </span>
            {credit && (
              <span>
                cost <b>{credit.value}cr</b>
              </span>
            )}
            {card.priceStatus && (
              <span className={styles.warning}>price {card.priceStatus.toLowerCase()}</span>
            )}
          </div>
          {!card.ruleText.startsWith(card.summary) && <p className={styles.summary}>{card.summary}</p>}
          <RichRuleText html={card.ruleHtml} owner={card.id} underPageTitle={detail && isSinglePane} inlineLinks />
          <div className={styles.related}>
            {catalogue && <Link href={link(catalogue.id)}>catalogue · {catalogue.name}</Link>}
            {!!card.related.length && <span>related</span>}
            {card.related.map(({ id, label }) => (
              <Link key={id} href={link(id)}>
                {id} {label}
              </Link>
            ))}
          </div>
          <div className={styles.related} data-print="hide">
            {previous && (
              <Link href={link(previous.id)} title={previous.name}>
                [← prev {previous.id}]
              </Link>
            )}
            {next && (
              <Link href={link(next.id)} title={next.name}>
                [next {next.id} →]
              </Link>
            )}
            <CopyLink id={card.id} />
            <Link
              href={"/rules" + suffix}
              onNavigate={(e) => {
                e.preventDefault();
                back();
              }}
            >
              [index]
            </Link>
          </div>
        </article>
      </TuiPane>
    </InspectProvider>
  );
}

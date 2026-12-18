"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { getCard, neighbors } from "@/lib/rules";
import type { Card, CardId } from "@/types/vault";
import { FlagButton } from "../flags/Flags";
import { InspectProvider, RichRuleText } from "../inspect/Inspect";
import styles from "./card.module.css";

function subscribe(update: () => void) {
  window.addEventListener("popstate", update);
  return () => window.removeEventListener("popstate", update);
}

export function CardDetail({ id }: { id: CardId }) {
  const suffix = useSyncExternalStore(
    subscribe,
    () => location.search,
    () => "",
  );
  return (
    <div className={styles.detail}>
      <Link className={styles.back} href={"/rules" + suffix} data-print="hide">
        [← BACK TO RESULTS]
      </Link>
      <CardView key={id} card={getCard(id)!} suffix={suffix} />
    </div>
  );
}

export function Badges({ card }: { card: Card }) {
  return (
    <span className={styles.tags}>
      <span>[{(card.cardKind ?? "rule").toUpperCase()}]</span>
      <span data-status={card.status}>[{card.status.toUpperCase()}]</span>
      {card.priceStatus === "Provisional" && <span className={styles.warning}>[PRICE PROVISIONAL]</span>}
    </span>
  );
}

function CopyLink({ id }: { id: CardId }) {
  const [label, setLabel] = useState("⧉ COPY LINK");
  useEffect(() => {
    if (label === "⧉ COPY LINK") return;
    const timer = window.setTimeout(() => setLabel("⧉ COPY LINK"), 2000);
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

export function CardView({
  card,
  suffix,
  preview = false,
}: {
  card: Card;
  suffix: string;
  preview?: boolean;
}) {
  const { previous, next } = neighbors(card);
  const catalogue = card.catalogueId && getCard(card.catalogueId);
  const Title = preview ? "h2" : "h1";
  const Heading = preview ? "h3" : "h2";
  const link = (id: CardId) => `/rules/${id}${suffix}`;
  return (
    <InspectProvider suffix={suffix}>
      <article className={styles.card}>
        <div className={styles.crumb}>
          RULES › {card.cardKind || card.bookSection} › <span>{card.id}</span>
        </div>
        <Title tabIndex={-1} className={styles.title}>
          {card.name}
        </Title>
        <Badges card={card} />
        <Heading className={styles.section}>SUMMARY</Heading>
        <p className={styles.summary}>{card.summary}</p>
        {/* M1 item ruleHtml starts with the full Field/Value profile, including
            its glossary markup. Render that table once, with both section labels. */}
        <Heading className={styles.section}>
          {card.profile.length > 0 && (
            <>
              <span>PROFILE</span> /{" "}
            </>
          )}
          <span>RULE TEXT</span>
        </Heading>
        <RichRuleText html={card.ruleHtml} owner={card.id} />
        <div className={styles.related}>
          <Heading className={styles.section}>RELATED</Heading>
          {catalogue && <Link href={link(catalogue.id)}>CATALOGUE › {catalogue.name}</Link>}
          {card.related.map(({ id, label }) => (
            <Link key={id} href={link(id)}>
              {id} · {label}
            </Link>
          ))}
          <div className={styles.paging} data-print="hide">
            {previous && (
              <Link href={link(previous.id)} title={previous.name}>
                [← PREV {previous.id}]
              </Link>
            )}
            {next && (
              <Link href={link(next.id)} title={next.name}>
                [NEXT {next.id} →]
              </Link>
            )}
          </div>
        </div>
        <div className={styles.actions} data-print="hide">
          <FlagButton card={card} />
          <CopyLink id={card.id} />
        </div>
      </article>
    </InspectProvider>
  );
}

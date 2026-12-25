import Link from "next/link";
import { useState } from "react";
import type { Card } from "@/types/vault";
import { SetupGuide } from "../guide/SetupGuide";
import { InlineInspector, InspectProvider, RichRuleText } from "../inspect/Inspect";
import { Dialog } from "../terminal/Dialog";
import { usePaneCommands } from "../shell/commands";
import { TuiPane } from "../terminal/TuiPane";
import { useGuide } from "../terminal/useGuide";
import styles from "./index.module.css";
import meta from "@/data/generated/meta.json";

export function RuleTabs({ learn, choose }: { learn: boolean; choose: (learn: boolean) => void }) {
  return (
    <div
      className={styles.tabs}
      role="tablist"
      aria-label="Rules mode"
      onKeyDown={(e) => {
        if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
        e.preventDefault();
        choose(e.key === "Home" || (e.key !== "End" && !learn));
        requestAnimationFrame(() =>
          document.querySelector<HTMLElement>("main [role=tab][aria-selected=true]")?.focus(),
        );
      }}
    >
      &lt;
      <button role="tab" aria-selected={learn} tabIndex={learn ? 0 : -1} onClick={() => choose(true)}>
        learn<span> (start here)</span>
      </button>{" "}
      |
      <button role="tab" aria-selected={!learn} tabIndex={learn ? -1 : 0} onClick={() => choose(false)}>
        browse<span> all</span> {meta.totalCount}
      </button>
      &gt;
    </div>
  );
}

export function Learn({ choose }: { choose: (learn: boolean, search?: boolean) => void }) {
  const [card, setCard] = useState<Card | null>(null);
  const guide = useGuide(
    "rules",
    <>New? Follow steps 1–6 in order to set up and start your first test battle.</>,
  );
  usePaneCommands({ "/": () => choose(false, true) });
  return (
    <InspectProvider>
      <div className={styles.learn}>
        <TuiPane
          title="rules"
          page
          number="³"
          className={`${styles.index} ${styles.learnSingle}`}
          focused
          left={<RuleTabs learn choose={choose} />}
          right={guide.button}
          footer={<InlineInspector />}
        >
          {guide.strip}
          <SetupGuide
            variant="page"
            onOpenCard={(item, trigger) => {
              trigger.focus({ preventScroll: true });
              setCard(item);
            }}
          />
        </TuiPane>
      </div>
      {card && (
        <Dialog
          title={card.id + " " + card.name}
          className={styles.reader}
          onDismiss={() => setCard(null)}
        >
          <InspectProvider>
            <article tabIndex={0}>
              <RichRuleText html={card.ruleHtml} owner={card.id} />
              <Link href={"/rules/" + card.id}>[↗ open full card]</Link>
            </article>
            <InlineInspector />
          </InspectProvider>
        </Dialog>
      )}
    </InspectProvider>
  );
}

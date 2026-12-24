import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { lessons } from "@/data/learn";
import { statCards } from "@/data/rosters";
import { getCard } from "@/lib/rules";
import { InlineInspector, InspectChip, InspectProvider } from "../inspect/Inspect";
import { usePaneCommands } from "../shell/commands";
import { TuiPane } from "../terminal/TuiPane";
import { useGuide } from "../terminal/useGuide";
import { CardView } from "./CardView";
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
  const [card, select] = useState(lessons[0].cards[0].card);
  const [reader, focus] = useState(false);
  const second = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (second.current && matchMedia("(min-width:768px)").matches) second.current.open = true;
  }, []);
  const flag = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLAnchorElement>(null);
  const guide = useGuide("rules", <>New? Read steps 1–6 in order. Tap any V2 card for the full rule.</>);
  function back() {
    focus(false);
    requestAnimationFrame(() => trigger.current?.focus());
  }
  usePaneCommands({
    "/": () => choose(false, true),
    escape: () => {
      if (!document.querySelector("aside")) back();
    },
    g: () => {
      focus(true);
      flag.current?.click();
    },
  });
  return (
    <div className={styles.split} data-learn="" data-detail={reader}>
      <InspectProvider>
        <TuiPane
          title="rules"
          page
          number="²"
          className={styles.index}
          focused={!reader}
          left={<RuleTabs learn choose={choose} />}
          right={guide.button}
          footer={<InlineInspector />}
        >
          {guide.strip}
          <div className={styles.lessons}>
            <h2>5-minute play-order guide</h2>
            {lessons.map(({ title, text, formula, cards }, i) => (
              <details key={title} ref={i === 1 ? second : undefined} open={i === 0}>
                <summary>
                  {i + 1}. {title}
                </summary>
                <strong>{formula}</strong>
                <p>{text}</p>
                {i === 1 && (
                  <div>
                    {Object.entries(statCards).map(([key, id]) => (
                      <InspectChip key={key} card={getCard(id)!} label={key} />
                    ))}
                  </div>
                )}
                <div>
                  {cards.map(({ card: item, label }) => (
                    <Link
                      key={item.id}
                      prefetch={false}
                      href={"/rules/" + item.id}
                      aria-current={card === item ? "true" : undefined}
                      onClick={(event) => {
                        trigger.current = event.currentTarget;
                      }}
                      onNavigate={(event) => {
                        event.preventDefault();
                        select(item);
                        focus(true);
                      }}
                    >
                      [{item.id} {label}]
                    </Link>
                  ))}
                </div>
              </details>
            ))}
            <div>
              <Link href="/roster">[→ inspect pre-built crews]</Link>
              <Link href="/battle/setup">[→ open table setup guide]</Link>
            </div>
          </div>
        </TuiPane>
      </InspectProvider>
      <CardView
        key={card.id}
        card={card}
        suffix=""
        focused={reader}
        onFocus={() => focus(true)}
        back={back}
        flagRef={flag}
      />
    </div>
  );
}

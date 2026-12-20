"use client";

import Link from "next/link";
import { useEffect } from "react";
import { cheatSheet } from "@/data/cheatSheet";
import meta from "@/data/generated/meta.json";
import { getCard } from "@/lib/rules";
import { InlineInspector, InspectChip, InspectFlag, InspectProvider } from "../inspect/Inspect";
import { TuiPane } from "../terminal/TuiPane";
import { BattlePane, References } from "./Common";

type Topic = (typeof cheatSheet)[number];

function TopicPane({ section }: { section: Topic }) {
  const primary = "flagId" in section ? section.flagId : section.ids[0];
  const card = getCard(primary)!;
  return (
    <TuiPane
      title={section.title}
      className="topic"
      right={
        <>
          {"flagId" in section ? (
            <Link href={"/rules/" + primary}>{primary}</Link>
          ) : (
            <InspectChip card={card} label={primary} />
          )}
          <InspectFlag card={card} />
        </>
      }
    >
      {"steps" in section && (
        <ol>
          {section.steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      )}
      {"formulas" in section &&
        section.formulas.map((line) => (
          <p key={line}>
            <b>{line}</b>
          </p>
        ))}
      {"actions" in section &&
        Object.entries(section.actions).map(([cost, lines]) => (
          <div key={cost} className="cost">
            <h3>{cost}</h3>
            {lines.map((line) => (
              <div key={line}>{line}</div>
            ))}
          </div>
        ))}
      {"text" in section && <p>{section.text}</p>}
      <References ids={section.ids.filter((id) => id !== primary)} titles />
    </TuiPane>
  );
}

export function CheatSheet() {
  useEffect(() => {
    if (new URLSearchParams(location.search).get("print") !== "1") return;
    history.replaceState(null, "", location.pathname);
    document.fonts.ready.then(() => window.print());
  }, []);
  const [round, activation, actions, rolls, hit, everyHit, reactions, end, failed] = cheatSheet;
  const columns = [[round, activation, rolls, reactions], [actions], [hit, everyHit, end, failed]];
  function flag() {
    const topic = document.activeElement?.closest(".topic") ?? document.querySelector(".topic");
    topic?.querySelector<HTMLButtonElement>("[data-section-flag]")?.click();
  }
  return (
    <InspectProvider>
      <BattlePane
        mode="cheat-sheet"
        className="sheet"
        commands={{ g: flag }}
        footer={<InlineInspector />}
        right={<button onClick={() => window.print()}>[p] print 1-page sheet</button>}
      >
        <div className="orientation" data-print="hide">
          Keep this open beside the table. Each round follows Init → Alternate Activations → End Phase.
        </div>
        <h2 className="on-paper">SETTLEMENTS · ONE ROUND ON ONE PAGE · {meta.vaultRev}</h2>
        <div className="topics">
          {columns.map((sections) => (
            <div key={sections[0].title}>
              {sections.map((section) => (
                <TopicPane key={section.title} section={section} />
              ))}
            </div>
          ))}
        </div>
      </BattlePane>
    </InspectProvider>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, type ReactNode } from "react";
import { usePaneCommands } from "../shell/commands";
import { InspectChip } from "../inspect/Inspect";
import { TuiPane } from "../terminal/TuiPane";
import { getCard } from "@/lib/rules";

const modes = ["setup", "scratchpad", "cheat-sheet"];
export function BattlePane({
  mode,
  children,
  right,
  footer,
  commands,
  className,
}: {
  mode: "setup" | "scratchpad" | "cheat-sheet";
  children: ReactNode;
  right: ReactNode;
  footer?: ReactNode;
  commands?: Parameters<typeof usePaneCommands>[0];
  className: string;
}) {
  const router = useRouter();

  function cycle(step: number) {
    router.push("/battle/" + modes[(modes.indexOf(mode) + step + modes.length) % modes.length]);
  }
  usePaneCommands({
    arrowleft: () => cycle(-1),
    arrowright: () => cycle(1),
    "[": () => cycle(-1),
    "]": () => cycle(1),
    ...commands,
  });

  return (
    <TuiPane
      page
      number="¹"
      title="battle"
      className={"battle-pane " + className}
      left={
        <div className="modes" role="tablist" aria-label="Battle mode">
          &lt;
          {modes.map((item, i) => (
            <Fragment key={item}>
              {i > 0 && "|"}
              <Link
                role="tab"
                aria-label={["1. setup", "2. tracker (scratchpad)", "3. quick ref (cheat sheet)"][i]}
                id={"tab-" + item}
                aria-controls="battle-view"
                tabIndex={mode === item ? 0 : -1}
                aria-selected={mode === item}
                href={"/battle/" + item}
                aria-current={mode === item ? "page" : undefined}
              >
                {["1. setup", "2. tracker", "3. quick ref"][i]}
              </Link>
            </Fragment>
          ))}
          &gt;
        </div>
      }
      right={right}
      footer={footer}
    >
      <div id="battle-view" role="tabpanel" aria-labelledby={"tab-" + mode}>
        {children}
      </div>
    </TuiPane>
  );
}

export function References({ ids, titles }: { ids: readonly string[]; titles?: boolean }) {
  return (
    <div className="references" data-print="hide">
      {ids.map((id) => {
        const card = getCard(id)!;
        return <InspectChip key={id} card={card} label={titles ? id + " · " + card.name : id} />;
      })}
    </div>
  );
}

export function StorageStatus({
  offline,
  recovered,
  dismiss,
  crewStore,
}: {
  offline: boolean;
  recovered: boolean;
  dismiss: () => void;
  crewStore?: boolean;
}) {
  if (!offline && !recovered) return null;
  return (
    <div role="status" data-print="hide" className="storage">
      {offline && (
        <strong>
          {crewStore
            ? "localStorage unavailable — changes stay in this tab only"
            : "! storage unavailable · in memory only"}
        </strong>
      )}
      {recovered && (
        <>
          ! corrupt save backed up · started fresh <button onClick={dismiss}>[dismiss]</button>
        </>
      )}
    </div>
  );
}

"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { scenario } from "@/data/scenario";
import { getCard } from "@/lib/rules";
import { setup } from "@/lib/battleStorage";
import { InlineInspector, InspectChip, InspectFlag, InspectProvider } from "../inspect/Inspect";
import { TuiPane } from "../terminal/TuiPane";
import { TuiMeter } from "../terminal/TuiMeter";
import { BattlePane, References, StorageStatus } from "./Common";

function Board() {
  const [map, showMap] = useState(false);
  const [expanded, expand] = useState("");
  return (
    <TuiPane
      title="board markers"
      className="board"
      footer={<InlineInspector />}
      right={
        <button aria-expanded={map} onClick={() => showMap(!map)}>
          {map ? "▾ hide map" : "▸ show map"}
        </button>
      }
    >
      <p>{scenario.board}</p>
      <Image
        hidden={!map}
        src="/map.png"
        unoptimized
        width={1290}
        height={1292}
        loading="eager"
        alt="48-inch yard with Blue north, Red south, O1 and lights west, O2 and gate east, crate between T1 and T2 at centre."
      />
      <table className="tui-table markers" aria-label="Board markers">
        <thead>
          <tr>
            {["sym", "name", "pos", "state", "notes"].map((label) => (
              <th key={label}>{label}</th>
            ))}
          </tr>
        </thead>
        {scenario.markers.map(([mark, what, where, start, notes, id]) => {
          const open = expanded === mark;
          const detail = (
            <>
              {notes} {id && <InspectChip card={getCard(id)!} label={id} />}
            </>
          );
          return (
            <tbody key={mark}>
              <tr onClick={() => expand(open ? "" : mark)}>
                <th scope="row">{mark}</th>
                <td>
                  <span>{what}</span>
                  <button aria-expanded={open}>
                    {open ? "▾" : "▸"} {what}
                  </button>
                </td>
                <td>{where}</td>
                <td>{start}</td>
                <td>{detail}</td>
              </tr>
              {open && (
                <tr className="marker-detail">
                  <td colSpan={4}>{detail}</td>
                </tr>
              )}
            </tbody>
          );
        })}
      </table>
      {scenario.sections.map((section) => (
        <section className="briefing" key={section.title}>
          <h3>{section.title}</h3>
          {section.lines.map((line) => (
            <p key={line}>{line}</p>
          ))}
          <References ids={section.ids} />
        </section>
      ))}
    </TuiPane>
  );
}

export function Setup() {
  const state = useSyncExternalStore(setup.subscribe, setup.getSnapshot, setup.getServerSnapshot);
  const steps = state.data;
  const progress = steps.filter(Boolean).length;
  const [selected, select] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  function move(step: number) {
    const next = (selected + step + steps.length) % steps.length;
    list.current?.querySelectorAll("button")[next]?.focus();
  }
  function toggle(i: number) {
    setup.update((prev) => prev.map((v, j) => (j === i ? !v : v)));
  }
  return (
    <InspectProvider>
      <div className="setup">
        <BattlePane
          className="checklist"
          commands={{
            j: () => move(1),
            k: () => move(-1),
            arrowdown: () => move(1),
            arrowup: () => move(-1),
            enter: () => toggle(selected),
            g: () => document.querySelector<HTMLButtonElement>("[data-section-flag]")?.click(),
          }}
          right={
            <>
              <TuiMeter
                label=""
                value={progress}
                max={steps.length}
                display={`${progress}/${steps.length} steps`}
              />
              <button onClick={setup.reset}>[reset]</button>
            </>
          }
        >
          <StorageStatus {...state} dismiss={setup.dismiss} />
          <h2>
            {scenario.title} <InspectFlag card={getCard(scenario.rules[0])!} />
          </h2>
          <p>
            {scenario.intro} {scenario.override}
          </p>
          <References ids={scenario.rules} />
          <div ref={list}>
            {scenario.steps.map(([title, detail], i) => (
              <div className="step" key={title}>
                <button
                  role="checkbox"
                  aria-checked={steps[i]}
                  data-selected={selected === i}
                  onFocus={() => select(i)}
                  onClick={() => {
                    select(i);
                    toggle(i);
                  }}
                >
                  <span aria-hidden="true" className="tui-tree-glyph">
                    {i === steps.length - 1 ? "└─" : "├─"}
                  </span>
                  <b aria-hidden="true">[{steps[i] ? "x" : " "}]</b> {title}
                </button>
                <h3 className="on-paper">[ ] {title}</h3>
                <p>{detail}</p>
                {i === 3 && (
                  <div className="references" data-print="hide">
                    <Link href="/roster">[3] roster</Link>
                    <Link href="/roster/print">print crew sheets</Link>
                  </div>
                )}
              </div>
            ))}
          </div>
          <p className="fixture">! {scenario.fixture}</p>
          <Link data-print="hide" href="/battle/scratchpad">
            [4] start scratchpad
          </Link>
        </BattlePane>
        <Board />
      </div>
    </InspectProvider>
  );
}

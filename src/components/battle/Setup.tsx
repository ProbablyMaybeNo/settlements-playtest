"use client";

import { useGuide } from "../terminal/useGuide";
import Image from "next/image";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import { scenario } from "@/data/scenario";
import { getCard } from "@/lib/rules";
import { useRouter } from "next/navigation";
import { template, validate } from "@/lib/crew";
import { battleStarted, initialGame } from "@/lib/scratchpad";
import { setup, customCrews, scratchpad } from "@/lib/battleStorage";
import { InlineInspector, InspectChip, InspectFlag, InspectProvider } from "../inspect/Inspect";
import { TuiPane } from "../terminal/TuiPane";
import { TuiMeter } from "../terminal/TuiMeter";
import { BattlePane, References, StorageStatus } from "./Common";

function useCrewSelection() {
  const state = useSyncExternalStore(
    customCrews.subscribe,
    customCrews.getSnapshot,
    customCrews.getServerSnapshot,
  );
  const { data: game } = useSyncExternalStore(
    scratchpad.subscribe,
    scratchpad.getSnapshot,
    scratchpad.getServerSnapshot,
  );
  const options = [
    template("red"),
    template("blue"),
    ...[...state.data.crews].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  ];
  const summaries = options.map((crew) => validate(crew));
  const [ids, setIds] = useState(["default:red", "default:blue"]);
  const [confirm, setConfirm] = useState(false);
  const router = useRouter();
  function start(replace = false) {
    const [a, b] = ids.map((id, i) => options.find((c) => c.id === id) ?? options[i]);
    const next = initialGame(a, b);
    if (battleStarted(game) && !replace) {
      // A packet started before crew selection uses legacy red fighter IDs.
      const samePacket =
        game.crews.red.fighters[0]?.id === "R1" && a.id === "default:red" && b.id === "default:blue";
      if (!samePacket && JSON.stringify(game.crews) !== JSON.stringify(next.crews)) {
        setConfirm(true);
        requestAnimationFrame(() =>
          document.querySelector<HTMLButtonElement>(".crew-select .confirm button")?.focus(),
        );
        return;
      }
    } else scratchpad.update(() => next);
    router.push("/battle/scratchpad");
  }
  const section = (
    <section className="crew-select" data-print="hide">
      <h3>Select crews for battle</h3>
      {ids.map((id, i) => {
        const selected = options.findIndex((c) => c.id === id);
        const { spent, warnings } = summaries[selected];
        return (
          <div key={i} data-crew={i ? "blue" : "red"}>
            <label htmlFor={"side" + i}>Crew {i ? "B" : "A"}</label>
            <span className="crew-summary">
              {options[selected].fighters.length} fighters · {spent}/{options[selected].creditLimit}cr{" "}
              {warnings.length > 0 && <strong>⚠ {warnings.length}</strong>}
            </span>
            <select
              id={"side" + i}
              value={id}
              onChange={(e) => {
                setConfirm(false);
                setIds(ids.map((v, j) => (i === j ? e.target.value : v)));
              }}
            >
              {options.map((c, j) => {
                const { spent, warnings } = summaries[j];
                return (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {j < 2 ? " (default)" : ""} · {c.fighters.length} fighters · {spent}/{c.creditLimit}{" "}
                    cr
                    {warnings.length ? " · ⚠ " + warnings.length : ""}
                  </option>
                );
              })}
            </select>
            <Link href={"/roster?crew=" + encodeURIComponent(id.replace("default:", ""))}>[edit]</Link>
          </div>
        );
      })}
      <p>Mirror matches allowed · Side A and B track separately.</p>
      {confirm ? (
        <div className="confirm">
          Replace active Round {game.round} battle?{" "}
          <button onClick={() => start(true)}>[confirm new battle]</button>
          <button onClick={() => setConfirm(false)}>[cancel]</button>
        </div>
      ) : (
        <button className="primary" onClick={() => start()}>
          [start battle with selected crews &gt;]
        </button>
      )}
      <StorageStatus {...state} crewStore dismiss={customCrews.dismiss} />
    </section>
  );
  return { section, start, changed: ids[0] !== "default:red" || ids[1] !== "default:blue" };
}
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
  const selection = useCrewSelection();
  const state = useSyncExternalStore(setup.subscribe, setup.getSnapshot, setup.getServerSnapshot);
  const guide = useGuide(
    "setup",
    "Set up Lights at the Gate on a 48″ × 48″ board. Check each step together, then open the tracker.",
  );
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
          mode="setup"
          className="checklist"
          commands={{
            j: () => move(1),
            k: () => move(-1),
            arrowdown: () => move(1),
            arrowup: () => move(-1),
            enter: () => toggle(selected),
            g: () => document.querySelector<HTMLButtonElement>("[data-section-flag]")?.click(),
          }}
          right={guide.button}
        >
          {guide.strip}
          <div className="prompt" data-print="hide">
            Already set up? <Link href="/battle/scratchpad">[→ jump to live tracker]</Link>
          </div>
          <StorageStatus {...state} dismiss={setup.dismiss} />
          {selection.section}
          <h2>
            {scenario.title} <InspectFlag card={getCard(scenario.rules[0])!} />
          </h2>
          <p>
            {scenario.intro} {scenario.override}
          </p>
          <References ids={scenario.rules} />
          <h3>
            Setup checklist{" "}
            <button data-print="hide" onClick={setup.reset}>
              [reset]
            </button>
          </h3>
          <TuiMeter
            label=""
            value={progress}
            max={steps.length}
            display={`${progress}/${steps.length} steps`}
          />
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
          <Link
            className="primary"
            data-print="hide"
            href="/battle/scratchpad"
            onNavigate={(e) => {
              if (selection.changed) {
                e.preventDefault();
                selection.start();
              }
            }}
          >
            &gt; BOARD READY: OPEN 2. LIVE TRACKER &gt;
          </Link>
        </BattlePane>
        <Board />
      </div>
    </InspectProvider>
  );
}

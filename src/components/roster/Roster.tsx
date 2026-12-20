"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, useRef, useState } from "react";
import {
  crews,
  rosters,
  statCards,
  gradeName,
  weaponProfile,
  type Fighter,
  type Crew,
} from "@/data/rosters";
import { getCard } from "@/lib/rules";
import type { CardId } from "@/types/vault";
import { InlineInspector, InspectChip, InspectProvider } from "../inspect/Inspect";
import { usePaneCommands } from "../shell/commands";
import { TuiMeter } from "../terminal/TuiMeter";
import { TuiPane } from "../terminal/TuiPane";
import styles from "./roster.module.css";

const columns = ["MOV", "STR", "DEX", "AGI", "NRV", "ARM", "WND", "ORD"] as const;
const stats = [...columns.slice(0, 3), "INT", ...columns.slice(3)] as const;
const shortRole: Record<string, string> = {
  LEADER: "LDR",
  VANGUARD: "VNG",
  RIFLEMAN: "RFL",
  TECH: "TCH",
  BRUISER: "BRS",
  SCOUT: "SCT",
};

function display(stat: keyof Fighter["stats"], value: number) {
  if (stat === "MOV") return value + "″";
  return value && ["STR", "DEX", "AGI", "INT", "NRV"].includes(stat) ? "+" + value : String(value);
}

function loadout(f: Fighter) {
  return [
    ...[f.ranged, f.melee, f.armour].map((id) => id && getCard(id)!.name),
    ...f.equipment.map(({ id, count }) => (count > 1 ? count + "× " : "") + getCard(id)!.name),
  ]
    .filter(Boolean)
    .join(", ");
}

function Equipment({ fighter: f, paper = false }: { fighter: Fighter; paper?: boolean }) {
  function chip(id: CardId, label = getCard(id)!.name) {
    return paper ? label : <InspectChip card={getCard(id)!} label={id + " " + label} />;
  }
  function weapon(id: CardId) {
    const { summary, keywords } = weaponProfile(id);
    return (
      <>
        {chip(id)} · {summary}
        {keywords.map((k) => (
          <Fragment key={k.id}>, {chip(k.id, k.label)}</Fragment>
        ))}
      </>
    );
  }
  const heavy = f.melee === "V2-570";
  return (
    <dl className={styles.rows}>
      {!paper && (
        <>
          <dt>grade</dt>
          <dd>{chip(f.grade, gradeName(f.grade))}</dd>
        </>
      )}
      <dt>melee</dt>
      <dd>
        {weapon(f.melee)}
        {heavy && " (fills both sets)"}
      </dd>
      <dt>ranged</dt>
      <dd>{f.ranged ? weapon(f.ranged) : "–"}</dd>
      <dt>armour</dt>
      <dd>
        {f.armour ? (
          <>
            {chip(f.armour)} (ARM {f.stats.ARM})
          </>
        ) : (
          "–"
        )}
      </dd>
      <dt>defence</dt>
      <dd>{f.defence}</dd>
      {!paper && <dt className={styles.subhead}>skills &amp; tracks</dt>}
      {!!f.equipment.length && (
        <>
          <dt>gear</dt>
          <dd>
            {f.equipment.map(({ id, count }, i) => (
              <Fragment key={id}>
                {i > 0 && ", "}
                {count > 1 && count + "× "}
                {chip(id)}
              </Fragment>
            ))}
          </dd>
        </>
      )}
      <dt>skills</dt>
      <dd>
        {f.skills.length
          ? f.skills.map((id, i) => (
              <Fragment key={id}>
                {i > 0 && ", "}
                {chip(id)}
                {id === "V2-314" && " (+1 WND included)"}
                {id === "V2-329" && " (+2 MOV included)"}
              </Fragment>
            ))
          : "–"}
        {heavy && <> (MOV 4 includes {chip("V2-456")} −2, no Sprint or Climb)</>}
      </dd>
      {!paper && f.track && (
        <>
          <dt>track</dt>
          <dd>
            {f.track.label} <b>{"●".repeat(f.track.count)}</b> ({f.track.count})
          </dd>
        </>
      )}
    </dl>
  );
}

function Ticks({ label, count }: { label: string; count: number }) {
  return (
    <span>
      {label}{" "}
      {Array.from({ length: count }, (_, i) => (
        <i key={i} />
      ))}
    </span>
  );
}

function PrintRoster({ crew }: { crew: Crew }) {
  return (
    <TuiPane
      className={styles.preview}
      bodyTabIndex={0}
      page
      number="³"
      title="roster"
      focused
      right={
        <>
          <Link href={"/roster?crew=" + crew}>&lt; back to roster</Link>
          <button onClick={() => window.print()}>[p] print</button>
        </>
      }
    >
      {crews.map((c) => (
        <section className={styles.sheet} key={c} data-crew={c}>
          <h2>{c.toUpperCase()} CREW · 750cr · 6 fighters · 3 orders · provisional prices</h2>
          <div className={styles.grid}>
            {rosters[c].map((f) => (
              <article key={f.id} aria-label={f.name}>
                <div className={styles.head}>
                  <h3>
                    {f.id} {f.name} / {f.role}
                  </h3>
                  <strong>
                    {gradeName(f.grade)} / {f.cost}cr
                  </strong>
                </div>
                <table aria-label={f.name + " stats"}>
                  <thead>
                    <tr>
                      {stats.map((key) => (
                        <th key={key}>{key}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      {stats.map((key) => (
                        <td key={key}>{display(key, f.stats[key])}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
                <Equipment fighter={f} paper />
                <div className={styles.ticks}>
                  <b>{c.toUpperCase()} CREW</b>
                  <Ticks label="WND lost" count={f.stats.WND} />
                  <Ticks label="STRESS" count={5} />
                  {f.track && <Ticks {...f.track} />}
                </div>
              </article>
            ))}
          </div>
          <p>Crew notes · Revived fighters, looted items, Orders used, the crate.</p>
        </section>
      ))}
    </TuiPane>
  );
}

function LiveRoster({ crew }: { crew: Crew }) {
  const team = rosters[crew];
  const [index, select] = useState(0);
  const [inspecting, focus] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const inspector = useRef<HTMLElement>(null);
  const fighter = team[index];

  function move(delta: number) {
    const next = (index + delta + team.length) % team.length;
    select(next);
    list.current?.querySelectorAll("button")[next]?.focus();
  }
  function open() {
    inspector.current?.focus({ preventScroll: true });
    inspector.current?.scrollIntoView({ block: "nearest" });
  }
  function toggle() {
    history.pushState(null, "", "/roster?crew=" + (crew === "red" ? "blue" : "red"));
    focus(false);
  }
  usePaneCommands({
    j: () => move(1),
    k: () => move(-1),
    arrowdown: () => move(1),
    arrowup: () => move(-1),
    arrowleft: toggle,
    arrowright: toggle,
    "[": toggle,
    "]": toggle,
    enter: open,
  });

  return (
    <div className={styles.roster} data-crew={crew}>
      <TuiPane
        page
        number="³"
        title="roster"
        focused={!inspecting}
        bodyRef={list}
        onPointerDown={() => focus(false)}
        onFocus={() => focus(false)}
        left={
          <div className={styles.switcher} role="group" aria-label="Crew">
            &lt;
            {crews.map((c, i) => (
              <Fragment key={c}>
                {i > 0 && "|"}
                <button aria-pressed={crew === c} onClick={() => c !== crew && toggle()}>
                  {c}
                  <span> (750cr)</span>
                </button>
              </Fragment>
            ))}
            &gt;
          </div>
        }
        right={
          <Link
            data-roster-print=""
            href={crew === "blue" ? "/roster/print?crew=blue" : "/roster/print"}
          >
            [p] print
          </Link>
        }
        footer={<div className="tui-num">{team.length} fighters · 750cr</div>}
      >
        <table className={`tui-table ${styles.table}`} aria-label={crew + " crew"}>
          <thead>
            <tr>
              <th>fighter</th>
              <th>role</th>
              <th>pts</th>
              {columns.map((key) => (
                <th key={key}>{key.toLowerCase()}</th>
              ))}
              <th>loadout</th>
            </tr>
          </thead>
          <tbody>
            {team.map((f, i) => (
              <tr
                key={f.id}
                data-selected={index === i}
                data-crew={crew}
                onClick={() => {
                  select(i);
                  if (matchMedia("(max-width:767px)").matches)
                    requestAnimationFrame(() => {
                      open();
                      inspector.current?.querySelector(".tui-pane-body")?.scrollTo(0, 0);
                    });
                }}
              >
                <td>
                  <button
                    aria-pressed={index === i}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        if (index === i) open();
                        else select(i);
                      }
                    }}
                  >
                    <span aria-hidden="true">{index === i ? "▸" : ""}</span>
                    {f.name}
                  </button>
                </td>
                <td>
                  <span>{f.role}</span>
                  <span>{shortRole[f.role]}</span>
                </td>
                <td>{f.cost}</td>
                {columns.map((key) => (
                  <td key={key}>{display(key, f.stats[key])}</td>
                ))}
                <td title={loadout(f)}>{loadout(f)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TuiPane>
      <InspectProvider key={fighter.id}>
        <TuiPane
          title={`▸ inspecting: ${fighter.name} · ${crew.toUpperCase()} ${fighter.role} (${fighter.cost}cr · ${fighter.grade})`}
          className={`tui-pane-wrap ${styles.inspector}`}
          focused={inspecting}
          tabIndex={-1}
          ref={inspector}
          onPointerDown={() => focus(true)}
          onFocus={() => focus(true)}
          footer={<InlineInspector />}
        >
          <div className={styles.split}>
            <div>
              {stats.map((key) => (
                <TuiMeter
                  key={key}
                  label={<InspectChip card={getCard(statCards[key])!} label={key} />}
                  value={fighter.stats[key]}
                  display={display(key, fighter.stats[key])}
                  max={key === "MOV" ? 8 : ["WND", "ORD"].includes(key) ? 2 : 4}
                  tone={
                    key === "WND" ? "coral" : key === "ORD" ? "amber" : key === "ARM" ? "steel" : "sage"
                  }
                />
              ))}
            </div>
            <div>
              <h3>weapons &amp; armour</h3>
              <Equipment fighter={fighter} />
              <Link href={"/battle/scratchpad?crew=" + crew}>[1] track {crew} crew</Link>
            </div>
          </div>
        </TuiPane>
      </InspectProvider>
    </div>
  );
}

export function Roster({ print = false }: { print?: boolean }) {
  const crew = useSearchParams().get("crew") === "blue" ? "blue" : "red";
  return print ? <PrintRoster crew={crew} /> : <LiveRoster crew={crew} />;
}

"use client";

import { Builder, CrewBar, useCrews } from "./Builder";
import { fighterSnapshot, template, total, type CustomCrew } from "@/lib/crew";
import { customCrews } from "@/lib/battleStorage";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment, useRef, useState, useEffect } from "react";
import {
  crews,
  receipt,
  field,
  crewCost,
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
import { useGuide } from "../terminal/useGuide";
import { helpEntry } from "../inspect/help";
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

function PrintEquipment({ fighter: f }: { fighter: Fighter }) {
  function chip(id: CardId, label = getCard(id)!.name) {
    return label;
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
      number="⁴"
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
          <h2>
            {c.toUpperCase()} CREW · {crewCost(c)}cr · 6 fighters · 3 orders · provisional prices
          </h2>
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
                <PrintEquipment fighter={f} />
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

function Anatomy({ fighter: f }: { fighter: Fighter }) {
  const groups = [
    ["STR", "DEX", "INT", "AGI", "NRV"],
    ["MOV", "WND", "ARM", "ORD"],
  ] as const;
  const cues = {
    STR: "melee",
    DEX: "shoot",
    INT: "tech",
    AGI: "agile",
    NRV: "morale",
    MOV: "move",
    WND: "health",
    ARM: "−" + f.stats.ARM + " injury",
    ORD: "single-use",
  };
  const lines = receipt(f);
  return (
    <div className={styles.split}>
      <div>
        <h3>
          {f.role} · {gradeName(f.grade)}
        </h3>
        <p>{f.job}</p>
        <h3>How this fighter is built</h3>
        <div className={styles.receipt}>
          {lines.map(({ id, count, credits }, i) => (
            <div key={id}>
              <span>
                {i === lines.length - 1 ? "└─ " : "├─ "}
                {count > 1 && count + "× "}
                <InspectChip card={getCard(id)!} />
              </span>
              <span>{credits}cr</span>
            </div>
          ))}
          <div>
            <b>TOTAL</b>
            <b>{f.cost}cr</b>
          </div>
        </div>
        <p>
          <InspectChip entry={helpEntry("Credits")} /> · <InspectChip entry={helpEntry("Grade")} />{" "}
          grants {field(f.grade, "Stat points")} stat points, up to {field(f.grade, "Starting skills")}{" "}
          starting skills · {f.stats.ORD} ORD
          {f.role === "LEADER" && " (1 Veteran + 1 Leader)"}
        </p>
        <Link href={"/battle/scratchpad?crew=" + f.crew}>[2] track {f.crew} crew</Link>
      </div>
      <div>
        {groups.map((group, i) => (
          <Fragment key={i}>
            <h3>{i ? "Combat profile" : "Test stats · 1d20 + stat ≥ 13"}</h3>
            <div className={styles.stats}>
              {group.map((key) => (
                <TuiMeter
                  key={key}
                  label={<InspectChip card={getCard(statCards[key])!} label={key} />}
                  value={f.stats[key]}
                  max={key === "MOV" ? 8 : 6}
                  display={display(key, f.stats[key])}
                  hint={cues[key]}
                />
              ))}
            </div>
          </Fragment>
        ))}
        <h3>Weapons, defence &amp; skills</h3>
        {[f.ranged, f.melee].map((id) => {
          if (!id) return null;
          const { summary, keywords } = weaponProfile(id);
          return (
            <div key={id}>
              {getCard(id)!.name} ·{" "}
              {summary.replace(/(\d+) ATK/, (_, n) => n + (n === "1" ? " die" : " dice"))}
              {keywords.map((k) => (
                <Fragment key={k.id}>
                  {" "}
                  · <InspectChip card={getCard(k.id)!} label={k.label} />
                </Fragment>
              ))}
            </div>
          );
        })}
        <p>Defend · {f.defence.replace(/ ([1-9])$/, " +$1")}</p>
        {f.skills.map((id) => (
          <div key={id}>
            <InspectChip card={getCard(id)!} /> [{field(id, "Use")}] ·{" "}
            {id === "V2-316"
              ? "Test DEX within 24″ and sight to mark one enemy for +2 friendly shooting."
              : field(id, "Effect")}
            {id === "V2-314" && " (included in WND)"}
            {id === "V2-329" && " (included in MOV)"}
          </div>
        ))}
        {!f.skills.length && <p>No starting skills.</p>}
      </div>
    </div>
  );
}

function LiveRoster({ crew, onNew }: { crew: Crew; onNew: (id: string) => void }) {
  const team = rosters[crew];
  const guide = useGuide(
    "roster",
    <>
      Two matched {crewCost(crew)}-Credit crews of six, ready to play. Cost = grade + weapons + armour +
      gear. Tap any fighter, stat or item.
    </>,
  );
  const [index, select] = useState(0);
  const [inspecting, focus] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const inspector = useRef<HTMLElement>(null);
  const fighter = team[index];

  function move(delta: number) {
    const next = (index + delta + team.length) % team.length;
    select(next);
    list.current?.querySelectorAll<HTMLButtonElement>("table button")[next]?.focus();
  }
  function open() {
    inspector.current?.focus({ preventScroll: true });
    inspector.current?.scrollIntoView({ block: "nearest" });
  }
  function toggle() {
    customCrews.update((d) => ({
      ...d,
      lastSelectedId: "default:" + (crew === "red" ? "blue" : "red"),
    }));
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
        number="⁴"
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
                  <span> ({crewCost(c)}cr)</span>
                </button>
              </Fragment>
            ))}
            &gt;
          </div>
        }
        right={
          <>
            {guide.button}
            <Link
              aria-label="[p] Print crew sheets"
              data-roster-print=""
              href={crew === "blue" ? "/roster/print?crew=blue" : "/roster/print"}
            >
              [p]<span> print</span>
            </Link>
          </>
        }
        footer={
          <div className="tui-num">
            {team.length} fighters · {crewCost(crew)}cr · {team.reduce((sum, f) => sum + f.stats.ORD, 0)}{" "}
            orders
            <span className={styles.mobileHint}> · tap a fighter for full stats</span>
          </div>
        }
      >
        {guide.strip}
        <CrewBar crew={template(crew)} onNew={onNew} />
        <table className={`tui-table ${styles.table}`} aria-label={crew + " crew"}>
          <thead>
            <tr>
              <th>fighter</th>
              <th>role</th>
              <th title="Cost in Credits">pts</th>
              {columns.map((key) => (
                <th key={key}>
                  {key.toLowerCase()}
                  {key === "WND" && <span className={styles.mobileArmour}>/arm</span>}
                </th>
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
                <td data-fighter-name={f.id + " " + f.name}>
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
                    {f.id} {f.name}
                  </button>
                </td>
                <td>
                  <span>
                    {f.role} · {gradeName(f.grade)}
                  </span>
                  <span title={f.role + " · " + gradeName(f.grade)}>
                    {f.role}
                  </span>
                </td>
                <td>{f.cost}cr</td>
                {columns.map((key) => (
                  <td key={key}>
                    {display(key, f.stats[key])}
                    {key === "WND" && <span className={styles.mobileArmour}>/{f.stats.ARM}</span>}
                  </td>
                ))}
                <td title={loadout(f)}>{loadout(f)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TuiPane>
      <InspectProvider key={fighter.id}>
        <TuiPane
          title={`inspector · ${fighter.id} ${fighter.name} · ${fighter.cost} cr`}
          className={`tui-pane-wrap ${styles.inspector}`}
          focused={inspecting}
          tabIndex={-1}
          ref={inspector}
          onPointerDown={() => focus(true)}
          onFocus={() => focus(true)}
          footer={<InlineInspector />}
        >
          <Anatomy fighter={fighter} />
          <div className={styles.paper}>
            {stats.map((key) => key + " " + display(key, fighter.stats[key])).join(" · ")}
            <PrintEquipment fighter={fighter} />
          </div>
        </TuiPane>
      </InspectProvider>
    </div>
  );
}

function CustomPrint({ crew }: { crew: CustomCrew }) {
  return (
    <TuiPane
      className={styles.preview}
      page
      number="⁴"
      title="roster"
      right={
        <>
          <Link href={"/roster?crew=" + crew.id}>&lt; back to roster</Link>
          <button onClick={() => window.print()}>[p] print</button>
        </>
      }
    >
      <section className={styles.sheet}>
        <h2>
          {crew.name} · {total(crew)}/{crew.creditLimit}cr · {crew.fighters.length} fighters ·
          provisional prices
        </h2>
        <div className={styles.customGrid}>
          {crew.fighters.map((f, i) => {
            const profile = fighterSnapshot(f, f.id);
            return (
              <article key={f.id} aria-label={f.name}>
                <div className={styles.head}>
                  <h3>
                    {i + 1} {f.isLeader ? "★ LDR " : ""}
                    {f.name}
                  </h3>
                  <strong>
                    {gradeName(f.grade)} / {profile.cost}cr
                  </strong>
                </div>
                <table aria-label={f.name + " stats"}>
                  <thead>
                    <tr>
                      {stats.map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      {stats.map((k) => (
                        <td key={k}>{display(k, profile.stats[k])}</td>
                      ))}
                    </tr>
                  </tbody>
                </table>
                {profile.loadoutLines.map((l, j) => (
                  <div key={j}>{l}</div>
                ))}
                <div className={styles.ticks}>
                  <Ticks label="WND lost" count={profile.stats.WND} />
                  <Ticks label="STRESS" count={5} />
                  {profile.tracks.map((t, j) => (
                    <Ticks key={j} {...t} />
                  ))}
                </div>
              </article>
            );
          })}
        </div>
        <p>Crew notes · Revived fighters, looted items, Orders used, the crate.</p>
      </section>
    </TuiPane>
  );
}
export function Roster({ print = false }: { print?: boolean }) {
  const { data } = useCrews();
  const query = useSearchParams().get("crew");
  const id = query ?? data.lastSelectedId;
  const [newId, setNewId] = useState("");
  const onNew = setNewId;
  const custom = data.crews.find((c) => c.id === id);
  useEffect(() => {
    if (!query) return;
    const selected = custom?.id ?? (query === "red" || query === "blue" ? "default:" + query : null);
    if (selected && selected !== data.lastSelectedId)
      customCrews.update((d) => ({ ...d, lastSelectedId: selected }));
  }, [query, custom?.id, data.lastSelectedId]);
  if (custom)
    return print ? (
      <CustomPrint crew={custom} />
    ) : (
      <Builder key={custom.id} crew={custom} rename={newId === custom.id} onNew={onNew} />
    );
  const crew = id === "blue" || id === "default:blue" ? "blue" : "red";
  return print ? <PrintRoster crew={crew} /> : <LiveRoster crew={crew} onNew={onNew} />;
}

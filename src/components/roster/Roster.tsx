"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Fragment } from "react";
import { crews, rosters, statCards, gradeName, weaponProfile, type Fighter, type Crew } from "@/data/rosters";
import { getCard } from "@/lib/rules";
import type { CardId } from "@/types/vault";
import { InspectChip, InspectProvider } from "../inspect/Inspect";
import { Tabs } from "../terminal/Tabs";
import styles from "./roster.module.css";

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

function FighterCard({ fighter: f, print }: { fighter: Fighter; print: boolean }) {
  function chip(id: CardId, label?: string) {
    const card = getCard(id)!;
    return print ? (label ?? card.name) : <InspectChip card={card} label={label} />;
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
    <article className={styles.card} aria-label={f.name}>
      <div className={styles.head}>
        <h2>
          <span>{f.id}</span> {f.name} / {f.role}
        </h2>
        <strong>
          {chip(f.grade, gradeName(f.grade))} / {f.cost} CR
        </strong>
      </div>
      <dl className={styles.stats}>
        {Object.entries(statCards).map(([label, id]) => (
          <div key={label}>
            <dt>{chip(id, label)}</dt>
            <dd>{f.stats[label as keyof Fighter["stats"]]}</dd>
          </div>
        ))}
      </dl>
      <dl className={styles.rows}>
        <dt>MELEE</dt>
        <dd>
          {weapon(f.melee)}
          {heavy && " (fills both sets)"}
        </dd>
        <dt>RANGED</dt>
        <dd>
          {f.ranged ? (
            weapon(f.ranged)
          ) : heavy ? (
            <>– ({chip("V2-456")}, no ranged weapon)</>
          ) : (
            "– (empty ranged set)"
          )}
        </dd>
        <dt>DEFENCE</dt>
        <dd>{f.defence}</dd>
        <dt>ARMOUR</dt>
        <dd>{f.armour ? chip(f.armour) : "No armour"}</dd>
        {!!f.equipment.length && (
          <>
            <dt>GEAR</dt>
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
        <dt>SKILLS</dt>
        <dd>
          {f.skills.length
            ? f.skills.map((id, i) => (
                <Fragment key={id}>
                  {i > 0 && ", "}
                  {chip(id)}
                  {id === "V2-314" && " (+1 WND included)"}
                  {id === "V2-329" && " (+2 MOVE included)"}
                </Fragment>
              ))
            : "–"}
          {heavy && <> (MOV 4 includes {chip("V2-456")} −2, no Sprint or Climb)</>}
        </dd>
      </dl>
      <div className={styles.ticks}>
        <b>{f.crew.toUpperCase()} CREW</b>
        <Ticks label="WND lost" count={f.stats.WND} />
        <Ticks label="STRESS" count={5} />
        {f.track && <Ticks {...f.track} />}
      </div>
    </article>
  );
}

function Sheet({ crew, print }: { crew: Crew; print: boolean }) {
  const team = rosters[crew];
  return (
    <section className={styles.sheet} data-crew={crew} data-preview={print}>
      <div className={styles.total}>
        <div>
          <strong>{crew.toUpperCase()} CREW</strong> · 750 / 750 CR · 6 FIGHTERS · 3 ORDERS
          <div>MIRRORED · PRICES PROVISIONAL</div>
        </div>
        {!print && (
          <Link data-print="hide" data-roster-print="" href={"/roster/print?crew=" + crew}>
            [P] PRINT ROSTER
          </Link>
        )}
      </div>
      <div className={styles.grid}>
        {team.map((f) => (
          <FighterCard key={f.id} fighter={f} print={print} />
        ))}
      </div>
      {print ? (
        <p className={styles.notes}>Crew notes · Revived fighters, looted items, Orders used, the crate.</p>
      ) : (
        <Link data-print="hide" href={"/battle/scratchpad?crew=" + crew}>
          [ TRACK THIS CREW IN SCRATCHPAD → ]
        </Link>
      )}
    </section>
  );
}

export function Roster({ print = false }: { print?: boolean }) {
  const query = useSearchParams().get("crew");
  const selected = query === "blue" ? "blue" : print && query === "both" ? "both" : "red";
  const options: readonly string[] = print ? [...crews, "both"] : crews;
  const path = print ? "/roster/print" : "/roster";
  return (
    <InspectProvider>
      <div className={styles.bar} data-print="hide">
        <h1 tabIndex={-1}>{print ? "PRINT ROSTER" : "ROSTER"}</h1>
        {print ? (
          <>
            <Link href={"/roster?crew=" + (selected === "both" ? "red" : selected)}>[← BACK TO ROSTER]</Link>
            <button onClick={() => window.print()}>[P] PRINT</button>
          </>
        ) : null}
      </div>
      <Tabs
        name="Crew"
        selected={options.indexOf(selected)}
        tabs={options.map((crew) => ({
          crew,
          href: path + "?crew=" + crew,
          label: crew === "both" ? "BOTH CREWS" : crew.toUpperCase() + " CREW" + (print ? "" : " (750 CR)"),
        }))}
      >
        {crews
          .filter((c) => selected === "both" || c === selected)
          .map((c) => (
            <Sheet key={c} crew={c} print={print} />
          ))}
      </Tabs>
      {!print && (
        <div className={styles.bar} data-print="hide">
          <Link href="/">[F1] INTRO</Link>
          <small>MILESTONE 3</small>
        </div>
      )}
    </InspectProvider>
  );
}

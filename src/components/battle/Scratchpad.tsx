"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { initialGame } from "@/lib/scratchpad";
import { usePathname, useSearchParams } from "next/navigation";
import { crews, rosters, type Crew, type Fighter } from "@/data/rosters";
import { conditions, phases, reduceGame, type Game, type RecordSheet } from "@/lib/scratchpad";
import { scratchpad, setup } from "@/lib/battleStorage";
import { TuiMeter } from "../terminal/TuiMeter";
import { TuiPane } from "../terminal/TuiPane";
import { TuiPips } from "../terminal/TuiPips";
import { BattlePane, StorageStatus } from "./Common";

function dispatch(action: Parameters<typeof reduceGame>[1]) {
  scratchpad.update((game) => reduceGame(game, action));
}

const stateLabels = { OK: "●OK", PINNED: "●PIN", DOWN: "✗DOWN", UNCONSCIOUS: "✗UNCON" };
const phaseLabels = ["INIT", "ACT", "END"];
const digits = (n: number) => String(n).padStart(2, "0");

function Tracks({ fighter, record }: { fighter: Fighter; record: RecordSheet }) {
  const { id, name, track } = fighter;
  return (
    <div className="tracks" role="group" aria-label={name + " conditions and tracks"}>
      {conditions.map((condition) => (
        <button
          key={condition}
          aria-pressed={record.conditions.includes(condition)}
          onClick={() => dispatch({ type: "condition", id, condition })}
        >
          {record.conditions.includes(condition) ? "*" : "·"}
          {condition === "BUGGING OUT" ? "BUGGING" : condition}
        </button>
      ))}
      {track && (
        <span>
          {track.label}{" "}
          {record.spent.map((used, value) => (
            <button
              key={value}
              aria-pressed={used}
              aria-label={`${track.label} ${value + 1} spent`}
              onClick={() => dispatch({ type: "spent", id, value })}
            >
              {used ? "◌" : "●"}
            </button>
          ))}
        </span>
      )}
      {record.downRound && <strong>down R{record.downRound}</strong>}
      {!record.wounds && <strong>✗ OUT</strong>}
      {record.stress >= 2 && <strong>! BREAK TEST</strong>}
    </div>
  );
}

function CrewPane({
  crew,
  fighters,
  index,
  select,
}: {
  crew: Crew;
  fighters: Game["fighters"];
  index: number;
  select: (index: number) => void;
}) {
  const team = rosters[crew];
  const active = team.filter(({ id }) => {
    const f = fighters[id];
    return f.wounds && f.casualty !== "DOWN" && f.casualty !== "UNCONSCIOUS";
  }).length;
  const tracks = <Tracks fighter={team[index]} record={fighters[team[index].id]} />;
  return (
    <TuiPane
      title={`${crew.toUpperCase()} CREW (${active} active)`}
      data-crew={crew}
      className="crew"
      footer={<div className="desktop-tracks">{tracks}</div>}
    >
      <table className="tui-table" aria-label={crew + " fighters"}>
        <thead>
          <tr>
            {["fighter", "wnd", "str", "act", "state", "cond"].map((s) => (
              <th key={s}>{s}</th>
            ))}
          </tr>
        </thead>
        {team.map(({ id, name, stats }, i) => {
          const f = fighters[id];
          const selected = i === index;
          return (
            <tbody key={id}>
              <tr data-selected={selected} data-crew={crew} onClick={() => select(i)}>
                <td>
                  <button data-fighter={id} aria-pressed={selected}>
                    <span aria-hidden="true">{selected ? "▸" : ""}</span>
                    {name}
                  </button>
                </td>
                <td>
                  <TuiPips
                    label={name + " wounds"}
                    value={f.wounds}
                    max={stats.WND}
                    onChange={(value) => dispatch({ type: "wounds", id, value })}
                  />
                </td>
                <td>
                  <TuiPips
                    label={name + " stress"}
                    value={f.stress}
                    max={5}
                    onChange={(value) => dispatch({ type: "stress", id, value })}
                  />
                </td>
                <td>
                  <button aria-pressed={f.activated} onClick={() => dispatch({ type: "activate", id })}>
                    {f.activated ? "●" : "◌"}ACT
                  </button>
                </td>
                <td>
                  <button data-state={f.casualty} onClick={() => dispatch({ type: "casualty", id })}>
                    {stateLabels[f.casualty]}
                  </button>
                </td>
                <td>
                  {f.downRound && "R" + f.downRound + " "}
                  {f.conditions.map((c) => "*" + c).join(" ") || "–"}
                </td>
              </tr>
              {selected && (
                <tr className="mobile-tracks">
                  <td colSpan={5}>{tracks}</td>
                </tr>
              )}
            </tbody>
          );
        })}
      </table>
    </TuiPane>
  );
}

export function Scratchpad() {
  const state = useSyncExternalStore(
    scratchpad.subscribe,
    scratchpad.getSnapshot,
    scratchpad.getServerSnapshot,
  );
  const { round, phase, firstPlayer, vp, crateScored, fighters } = state.data;
  const [dismissed, dismiss] = useState(false);
  const prompt =
    usePathname() === "/battle" &&
    !dismissed &&
    JSON.stringify(state.data) === JSON.stringify(initialGame());
  const blueFirst = useSearchParams().get("crew") === "blue";
  const order: readonly Crew[] = blueFirst ? ["blue", "red"] : crews;
  const [selected, select] = useState({ red: 0, blue: 0 });
  const [current, setCurrent] = useState(order[0]);
  const [reset, confirm] = useState(false);
  const resetButton = useRef<HTMLButtonElement>(null);

  function move(step: number) {
    const index = (selected[current] + step + rosters[current].length) % rosters[current].length;
    select({ ...selected, [current]: index });
    document.querySelector<HTMLButtonElement>(`[data-fighter="${rosters[current][index].id}"]`)?.focus();
  }
  function cancel() {
    confirm(false);
    resetButton.current?.focus({ preventScroll: true });
  }
  function clear() {
    dispatch({ type: "reset" });
    setup.reset();
    cancel();
  }
  return (
    <div className="pad">
      <BattlePane
        className="round"
        commands={{
          r: () => confirm(!reset),
          ...(reset && { y: clear, n: cancel, escape: cancel }),
          j: () => move(1),
          k: () => move(-1),
          arrowdown: () => move(1),
          arrowup: () => move(-1),
        }}
        right={
          <button ref={resetButton} aria-expanded={reset} onClick={() => confirm(!reset)}>
            [r] reset
          </button>
        }
      >
        {prompt && (
          <div className="prompt">
            new game? <Link href="/battle/setup">[s] setup guide</Link>{" "}
            <Link href="/testing?guide=1">[t] test battle walkthrough</Link>{" "}
            <button onClick={() => dismiss(true)}>[hide]</button>
          </div>
        )}
        <div className="line">
          <div className="group">
            <TuiMeter label={"rnd " + digits(round) + "/06"} max={6} value={round} display="" />
            <button
              aria-label="prev · Decrease round"
              disabled={round === 1}
              onClick={() => dispatch({ type: "round", value: round - 1 })}
            >
              &lt; prev
            </button>
            |
            <button
              aria-label="next · Increase round"
              disabled={round === 6}
              onClick={() => dispatch({ type: "nextRound" })}
            >
              next &gt;
            </button>
          </div>
          <div className="group" role="group" aria-label="Phase">
            phase:
            {phases.map((p, i) => (
              <button
                key={p}
                aria-pressed={phase === p}
                onClick={() => dispatch({ type: "phase", phase: p })}
              >
                {phase === p ? "●" : "◌"}
                {phaseLabels[i]}
              </button>
            ))}
          </div>
          <div className="group" role="group" aria-label="First player">
            first: &lt;
            <button
              data-crew="red"
              aria-pressed={firstPlayer === "red"}
              onClick={() => dispatch({ type: "first", crew: "red" })}
            >
              RED
            </button>
            |
            <button
              data-crew="blue"
              aria-pressed={firstPlayer === "blue"}
              onClick={() => dispatch({ type: "first", crew: "blue" })}
            >
              BLUE
            </button>
            &gt;
          </div>
        </div>
        <div className="scores">
          {crews.map((crew) => (
            <div key={crew} className="group" data-crew={crew} role="group" aria-label={crew + " score"}>
              <TuiMeter
                label={crew.toUpperCase() + " VP"}
                value={vp[crew]}
                max={15}
                tone={crew === "red" ? "coral" : "steel"}
                display={digits(vp[crew])}
              />
              <button
                aria-label={"Increase " + crew + " VP"}
                onClick={() => dispatch({ type: "vp", crew, value: vp[crew] + 1 })}
              >
                [+]
              </button>
              <button
                aria-label={"Decrease " + crew + " VP"}
                disabled={!vp[crew]}
                onClick={() => dispatch({ type: "vp", crew, value: vp[crew] - 1 })}
              >
                [-]
              </button>
              <button aria-pressed={crateScored[crew]} onClick={() => dispatch({ type: "crate", crew })}>
                crate: [{crateScored[crew] ? "x" : " "}]
              </button>
            </div>
          ))}
        </div>
        {reset && (
          <div className="group confirm">
            reset battle? <button onClick={clear}>[y] confirm</button>
            <button autoFocus onClick={cancel}>
              [n] cancel
            </button>
          </div>
        )}
        <StorageStatus {...state} dismiss={scratchpad.dismiss} />
      </BattlePane>
      {order.map((crew) => (
        <CrewPane
          key={crew}
          crew={crew}
          fighters={fighters}
          index={selected[crew]}
          select={(index) => {
            setCurrent(crew);
            select({ ...selected, [crew]: index });
          }}
        />
      ))}
    </div>
  );
}

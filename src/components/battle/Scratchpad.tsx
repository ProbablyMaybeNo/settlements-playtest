"use client";

import { useState, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";
import { crews, gradeName, rosters, type Fighter } from "@/data/rosters";
import { conditions, phases, reduceGame, type RecordSheet } from "@/lib/scratchpad";
import { scratchpad, setup } from "@/lib/battleStorage";
import { Dialog } from "../terminal/Dialog";
import { StorageStatus } from "./Common";

function dispatch(action: Parameters<typeof reduceGame>[1]) {
  scratchpad.update((game) => reduceGame(game, action));
}

function Stepper({
  name,
  label,
  value,
  min = 0,
  max,
  change,
}: {
  name: string;
  label: string;
  value: number;
  min?: number;
  max?: number;
  change: (n: number) => void;
}) {
  return (
    <div className="stepper">
      <b>{label}</b>
      <button disabled={value === min} aria-label={"Decrease " + name} onClick={() => change(value - 1)}>
        [−]
      </button>
      <output aria-label={name}>
        {value}
        {label === "WND" && "/" + max}
      </output>
      <button disabled={value === max} aria-label={"Increase " + name} onClick={() => change(value + 1)}>
        [+]
      </button>
    </div>
  );
}

function Toggle({ label, active, toggle }: { label: string; active: boolean; toggle: () => void }) {
  return (
    <button aria-pressed={active} onClick={toggle}>
      [{active ? "■" : " "}] {label}
    </button>
  );
}

function FighterRow({ profile, record }: { profile: Fighter; record: RecordSheet }) {
  const { id, name, stats, track } = profile;
  const [open, setOpen] = useState(true);
  const { wounds, stress, casualty, downRound, activated } = record;
  const state = casualty + (downRound ? " R" + downRound : "");
  return (
    <article aria-label={name} className="fighter">
      <div className="row-title">
        <h3>
          <button aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? "▾" : "▸"} <span>{id}</span> {name} <small>{gradeName(profile.grade)}</small>
          </button>
        </h3>
        <Toggle label="ACT" active={activated} toggle={() => dispatch({ type: "activate", id })} />
      </div>
      {!open && (
        <div>
          WND {wounds}/{stats.WND} · STRESS {stress} · {state}
        </div>
      )}
      {!wounds && <strong className="danger">[✗] OUT </strong>}
      {stress >= 2 && <strong className="warning">[!] BREAK TEST</strong>}
      <div hidden={!open}>
        <div className="commands">
          <Stepper
            name={name + " wounds"}
            label="WND"
            value={wounds}
            max={stats.WND}
            change={(value) => dispatch({ type: "wounds", id, value })}
          />
          <div>
            {Array.from({ length: stats.WND }, (_, i) => (
              <button
                key={i}
                aria-label={`Wound ${i + 1}`}
                aria-pressed={wounds > i}
                onClick={() => dispatch({ type: "wounds", id, value: wounds > i ? i : i + 1 })}
              >
                [{wounds > i ? "■" : " "}]
              </button>
            ))}
          </div>
        </div>
        <div className="commands">
          <Stepper
            name={name + " stress"}
            label="STRESS"
            value={stress}
            max={5}
            change={(value) => dispatch({ type: "stress", id, value })}
          />
          <button
            className={casualty === "DOWN" || casualty === "UNCONSCIOUS" ? "danger" : ""}
            onClick={() => dispatch({ type: "casualty", id })}
          >
            STATE · {state} ▸
          </button>
        </div>
        <div className="switches">
          {conditions.map((condition) => (
            <Toggle
              key={condition}
              label={condition}
              active={record.conditions.includes(condition)}
              toggle={() => dispatch({ type: "condition", id, condition })}
            />
          ))}
        </div>
        {track && (
          <div className="switches">
            {record.spent.map((used, i) => (
              <Toggle
                key={i}
                label={track.label + (track.count > 1 ? " " + (i + 1) : "")}
                active={used}
                toggle={() => dispatch({ type: "spent", id, value: i })}
              />
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

export function Scratchpad() {
  const state = useSyncExternalStore(
    scratchpad.subscribe,
    scratchpad.getSnapshot,
    scratchpad.getServerSnapshot,
  );
  const { round, phase, firstPlayer, vp, crateScored, fighters } = state.data;
  const query = useSearchParams().get("crew");
  const [filter, setFilter] = useState(query === "red" || query === "blue" ? query : "both");
  const [reset, confirm] = useState<"reset" | "resetRound" | null>(null);
  return (
    <div className="pad">
      <div className="battle-title">
        <h1 tabIndex={-1}>SCRATCHPAD</h1>
        <StorageStatus {...state} dismiss={scratchpad.dismiss} />
        <button className="danger" onClick={() => confirm("reset")}>
          [ RESET ]
        </button>
      </div>
      <div className="controls">
        <div className="commands">
          <Stepper
            label="ROUND"
            name="round"
            min={1}
            max={6}
            value={round}
            change={(value) => dispatch({ type: "round", value })}
          />
          <button disabled={round === 6} onClick={() => dispatch({ type: "nextRound" })}>
            [ NEXT ROUND ]
          </button>
          <button onClick={() => confirm("resetRound")}>[ RESET ROUND ]</button>
          {round === 6 && <strong className="warning">ROUND 6 IS THE LAST ROUND</strong>}
        </div>
        <div className="commands" role="group" aria-label="Phase">
          {phases.map((p) => (
            <button key={p} aria-pressed={p === phase} onClick={() => dispatch({ type: "phase", phase: p })}>
              [ {p} ]
            </button>
          ))}
          <button
            disabled={round === 6 && phase === "END PHASE"}
            onClick={() => dispatch({ type: "nextPhase" })}
          >
            [ NEXT PHASE ↵ ]
          </button>
        </div>
        <div className="columns">
          {crews.map((crew) => (
            <div key={crew} className="commands" data-crew={crew} role="group" aria-label={crew + " score"}>
              <Stepper
                label={crew.toUpperCase() + " VP"}
                name={crew + " VP"}
                value={vp[crew]}
                change={(value) => dispatch({ type: "vp", crew, value })}
              />
              <Toggle
                label="CRATE SCORED"
                active={crateScored[crew]}
                toggle={() => dispatch({ type: "crate", crew })}
              />
            </div>
          ))}
        </div>
        <div className="commands">
          <div role="group" aria-label="First player">
            FIRST PLAYER{" "}
            {crews.map((crew) => (
              <button
                key={crew}
                aria-pressed={firstPlayer === crew}
                onClick={() => dispatch({ type: "first", crew })}
              >
                ({firstPlayer === crew ? "•" : " "}) {crew.toUpperCase()}
              </button>
            ))}
          </div>
          <div role="group" aria-label="Crew filter">
            SHOW{" "}
            {["both", ...crews].map((c) => (
              <button key={c} aria-pressed={filter === c} onClick={() => setFilter(c)}>
                [ {c.toUpperCase()} ]
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className={filter === "both" ? "columns" : ""}>
        {crews
          .filter((c) => filter === "both" || filter === c)
          .map((crew) => (
            <section key={crew} data-crew={crew}>
              <h2>{crew.toUpperCase()} CREW</h2>
              {rosters[crew].map((profile) => (
                <FighterRow key={profile.id} profile={profile} record={fighters[profile.id]} />
              ))}
            </section>
          ))}
      </div>
      {reset && (
        <Dialog
          title={reset === "reset" ? "RESET GAME?" : "RESET ROUND?"}
          form
          onDismiss={() => confirm(null)}
        >
          <div className="confirm">
            <p>
              {reset === "reset"
                ? "Clear both crews, scores, round and setup checklist for a new game?"
                : "Clear activations, ALERT, REACTED and AIM for both crews?"}
            </p>
            <div className="commands">
              <button onClick={() => confirm(null)}>[ CANCEL ]</button>
              <button
                className="danger"
                onClick={() => {
                  dispatch({ type: reset });
                  if (reset === "reset") setup.reset();
                  confirm(null);
                }}
              >
                [ CONFIRM RESET ]
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}

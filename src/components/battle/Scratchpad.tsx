"use client";

import { useContext, useRef, useState, useSyncExternalStore, type MouseEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { InspectChip, InspectProvider, InlineInspector } from "../inspect/Inspect";
import { helpEntry } from "../inspect/help";
import { scratchpadLegend } from "@/data/scratchpadLegend";
import { getCard } from "@/lib/rules";
import { grade, type BattleFighterSnapshot as Fighter, type BattleCrewSnapshot } from "@/lib/crew";
import { crews, type Crew } from "@/data/rosters";
import { conditions, crewEliminated, phases, reduceGame, type Game, type RecordSheet } from "@/lib/scratchpad";
import { scratchpad, setup } from "@/lib/battleStorage";
import { TuiMeter } from "../terminal/TuiMeter";
import { TuiPane } from "../terminal/TuiPane";
import { TuiPips } from "../terminal/TuiPips";
import { OpenFeedback } from "../shell/commands";
import { BattlePane, StorageStatus } from "./Common";

function dispatch(action: Parameters<typeof reduceGame>[1]) {
  scratchpad.update((game) => reduceGame(game, action));
}

const stateLabels = { OK: "●OK", PINNED: "●PIN", DOWN: "✗DOWN", UNCONSCIOUS: "✗UNCON" };
const phaseLabels = ["INIT", "ACT", "END"];
const digits = (n: number) => String(n).padStart(2, "0");

const guideKey = "settlements.scratchpad.guide.v1";
const guideListeners = new Set<() => void>();
let guideShown: boolean | undefined;

function defaultGuideShown() {
  return typeof window === "undefined" ? false : window.matchMedia("(min-width: 768px)").matches;
}

function subscribeGuide(listener: () => void) {
  if (guideShown === undefined) {
    try {
      const saved = localStorage.getItem(guideKey);
      guideShown = saved === "shown" ? true : saved === "hidden" ? false : defaultGuideShown();
    } catch {
      guideShown = defaultGuideShown();
    }
  }
  guideListeners.add(listener);
  return () => guideListeners.delete(listener);
}

function setGuide(shown: boolean) {
  guideShown = shown;
  try {
    localStorage.setItem(guideKey, shown ? "shown" : "hidden");
  } catch {
    // Keep the preference in memory across client-side navigation.
  }
  guideListeners.forEach((listener) => listener());
}

function GuideButton({ shown }: { shown: boolean }) {
  return (
    <button
      className="tracker-toggle"
      aria-expanded={shown}
      aria-controls="tracker-guide"
      onClick={() => {
        setGuide(!shown);
        requestAnimationFrame(() =>
          document.querySelector<HTMLButtonElement>(".tracker-toggle")?.focus({ preventScroll: true }),
        );
      }}
    >
      {shown ? "[hide guide]" : "[show guide]"}
    </button>
  );
}

function GuidePane({ battleOver }: { battleOver: boolean }) {
  const [stepsOpen, setStepsOpen] = useState(false);
  const [expanded, expand] = useState(false);

  return (
    <TuiPane
      id="tracker-guide"
      className={"tracker-guide tui-pane-wrap" + (expanded ? " tracker-guide-expanded" : "")}
      title="how this tracker works"
      right={<GuideButton shown />}
      data-print="hide"
      bodyTabIndex={0}
    >
      <div className="tracker-copy">
        <p>
          This is the Battle Scratchpad: a digital notepad for a real tabletop game.
          Use it instead of pen and paper to keep track of the round, the phase,
          each crew&apos;s Victory Points, and every fighter&apos;s wounds, stress, turn and
          conditions. Everything is saved automatically in this browser, so a
          refresh or a closed tab won&apos;t lose your game.
        </p>
        <button
          className="tracker-steps-toggle"
          aria-expanded={stepsOpen}
          aria-controls="tracker-steps"
          onClick={() => setStepsOpen(!stepsOpen)}
        >
          {stepsOpen ? "[how to use ▴]" : "[how to use ▾]"}
        </button>
        <div id="tracker-steps">
          <b>During a round:</b>
          <ol>
            <li>Tap a fighter&apos;s name (▸) to select them. Their condition tags appear below their crew&apos;s table.</li>
            <li>Tap wound or stress pips when a fighter loses a Wound or gains Stress.</li>
            <li>Tap ◌ACT when a fighter finishes their activation (it becomes ●ACT).</li>
            <li>Tap a condition tag (·ALERT, ·BROKEN …) to turn it on (*) or off (·).</li>
            <li>Tap a fighter&apos;s state (●OK) to cycle OK → Pinned → Down → Unconscious.</li>
          </ol>
          <p>
            {battleOver
              ? "The battle is over — use [log result] or press f to open the battle report."
              : "When both crews have finished activating, resolve the End Phase, then press next > to start the next round."}
          </p>
        </div>
        <div className="references">
          <button
            aria-expanded={expanded}
            aria-controls="tracker-legend"
            onClick={() => expand(!expanded)}
          >
            {expanded ? "[full legend ▴]" : "[full legend ▾]"}
          </button>
          <Link href="/battle/cheat-sheet">[open 1-page cheat sheet →]</Link>
        </div>
      </div>
      <div id="tracker-legend" hidden={!expanded}>
        {expanded && (
          <InspectProvider>
            <p>Filled pips show Wounds remaining or Stress taken. Uses show ● available or ◌ spent.</p>
            <dl>
              {scratchpadLegend.map(({ term, meaning, cardId }) => {
                const card = cardId && getCard(cardId);
                return (
                  <div key={term}>
                    <dt>{card ? <InspectChip card={card} label={term} /> : term}</dt>
                    <dd>{meaning}</dd>
                  </div>
                );
              })}
            </dl>
            <InlineInspector />
          </InspectProvider>
        )}
      </div>
    </TuiPane>
  );
}

const columns = {
  fighter: "Fighter name; ▸ marks the selected fighter",
  wnd: "Wounds remaining",
  str: "Stress (0–5)",
  act: "Activated this round",
  state: "State: OK, Pinned, Down, Unconscious",
  cond: "Conditions",
};

function Tracks({ fighter, record }: { fighter: Fighter; record: RecordSheet }) {
  const { id, name, tracks } = fighter;
  return (
    <div className="tracks" role="group" aria-label={name + " conditions and tracks"}>
      <span className="tracks-name">▸ {name}:</span>
      <span className="mobile-label">
        <InspectChip entry={helpEntry("cond")} />
      </span>
      {record.casualty !== "OK" && <InspectChip entry={helpEntry(record.casualty)} />}
      {conditions.map((condition) => (
        <span key={condition}>
          <button
            aria-label={"Toggle " + condition}
            aria-pressed={record.conditions.includes(condition)}
            onClick={() => dispatch({ type: "condition", id, condition })}
          >
            {record.conditions.includes(condition) ? "*" : "·"}
            {condition === "BUGGING OUT" ? "BUGGING" : condition}
          </button>
          <InspectChip entry={helpEntry(condition)} label="?" />
        </span>
      ))}
      {tracks.map((track, i) => {
        const offset = tracks.slice(0, i).reduce((s, t) => s + t.count, 0);
        return (
          <span key={i}>
            {track.label === "ORD" ? <InspectChip entry={helpEntry("ORD")} /> : track.label}{" "}
            {record.spent.slice(offset, offset + track.count).map((used, value) => (
              <button
                key={value}
                aria-pressed={used}
                aria-label={`${track.label} ${value + 1} spent`}
                onClick={() => dispatch({ type: "spent", id, value: offset + value })}
              >
                {used ? "◌" : "●"}
              </button>
            ))}
          </span>
        );
      })}
      <div className="battle-profile">
        {fighter.isLeader ? "★ LDR · " : ""}
        {grade(fighter.grade).tag} · MOV {fighter.stats.MOV}″ · ARM {fighter.stats.ARM} · WND{" "}
        {record.wounds}/{fighter.stats.WND} · Stress {record.stress}/5
        <details key={id}>
          <summary>[loadout ▾]</summary>
          {fighter.loadoutLines.map((line, i) => (
            <div key={i}>{line}</div>
          ))}
        </details>
      </div>
      {record.downRound && <strong>down R{record.downRound}</strong>}
      {!record.wounds && <strong>✗ OUT</strong>}
      {record.stress >= 2 &&
        record.casualty !== "DOWN" &&
        record.casualty !== "UNCONSCIOUS" &&
        !record.conditions.some((c) => ["BROKEN", "BOLTING", "BUGGING OUT"].includes(c)) && (
          <InspectChip entry={helpEntry("! BREAK TEST")} />
        )}
    </div>
  );
}

function PhoneStats({ fighter, record }: { fighter: Fighter; record: RecordSheet }) {
  const { id, name, stats } = fighter;
  return (
    <div className="phone-stats">
      <div>
        <InspectChip entry={helpEntry("wnd")} />
        <TuiPips
          label={name + " wounds"}
          value={record.wounds}
          max={stats.WND}
          onChange={(value) => dispatch({ type: "wounds", id, value })}
        />
      </div>
      <div>
        <InspectChip entry={helpEntry("str")} label="stress" />
        <TuiPips
          label={name + " stress"}
          value={record.stress}
          max={5}
          onChange={(value) => dispatch({ type: "stress", id, value })}
        />
      </div>
    </div>
  );
}

function CrewPane({
  snapshot,
  hidden,
  crew,
  fighters,
  index,
  select,
}: {
  snapshot: BattleCrewSnapshot;
  hidden: boolean;
  crew: Crew;
  fighters: Game["fighters"];
  index: number;
  select: (index: number) => void;
}) {
  const team = snapshot.fighters;
  const [expanded, setExpanded] = useState<string | null>(null);
  const active = team.filter(({ id }) => {
    const f = fighters[id];
    return f.wounds && f.casualty !== "DOWN" && f.casualty !== "UNCONSCIOUS";
  }).length;
  const tracks = team[index] && <Tracks fighter={team[index]} record={fighters[team[index].id]} />;
  return (
    <TuiPane
      title={`${snapshot.name} (${active}/${team.length} active)`}
      data-inactive={hidden}
      data-crew={crew}
      className="crew"
      footer={
        <>
          <div className="desktop-tracks">{tracks}</div>
          <InlineInspector />
        </>
      }
    >
      {!team.length && <p>0 fighters in crew</p>}
      <table className="tui-table" aria-label={crew + " fighters"}>
        <thead>
          <tr>
            {Object.entries(columns).map(([s, title]) => (
              <th key={s}>
                <abbr title={title}>{s === "fighter" ? s : <InspectChip entry={helpEntry(s)} />}</abbr>
              </th>
            ))}
          </tr>
        </thead>
        {team.map(({ id, name, stats }, i) => {
          const f = fighters[id];
          const selected = i === index;
          const open = expanded === id;
          const panelId = "fighter-conditions-" + crew + "-" + id;
          const openDetails = (event: MouseEvent<HTMLButtonElement>, stat: number) => {
            event.stopPropagation();
            const tbody = event.currentTarget.closest("tbody")!;
            flushSync(() => {
              select(i);
              setExpanded(id);
            });
            const groups = tbody.querySelectorAll(".mobile-tracks .phone-stats [role='group']");
            const target =
              groups[stat]?.querySelector<HTMLButtonElement>(".tui-pip-btn") ??
              tbody.querySelector<HTMLButtonElement>(".mobile-tracks button");
            target?.focus();
          };
          return (
            <tbody key={id}>
              <tr data-selected={selected} data-crew={crew} onClick={() => select(i)}>
                <td>
                  <button title={name} data-fighter={id} aria-pressed={selected}>
                    <span aria-hidden="true">{selected ? "▸" : ""}</span>
                    {name}
                  </button>
                </td>
                <td>
                  <span className="mobile-label">
                    <InspectChip entry={helpEntry("wnd")} />
                  </span>
                  <TuiPips
                    label={name + " wounds"}
                    value={f.wounds}
                    max={stats.WND}
                    onChange={(value) => dispatch({ type: "wounds", id, value })}
                  />
                  <button
                    type="button"
                    className="compact-stat"
                    aria-label={`${name} wounds ${f.wounds}, open details`}
                    aria-expanded={open}
                    aria-controls={open ? panelId : undefined}
                    onClick={(event) => openDetails(event, 0)}
                  >
                    {f.wounds}
                  </button>
                </td>
                <td>
                  <span className="mobile-label">
                    <InspectChip entry={helpEntry("str")} label="stress" />
                  </span>
                  <TuiPips
                    label={name + " stress"}
                    value={f.stress}
                    max={5}
                    onChange={(value) => dispatch({ type: "stress", id, value })}
                  />
                  <button
                    type="button"
                    className="compact-stat"
                    aria-label={`${name} stress ${f.stress}, open details`}
                    aria-expanded={open}
                    aria-controls={open ? panelId : undefined}
                    onClick={(event) => openDetails(event, 1)}
                  >
                    {f.stress}
                  </button>
                </td>
                <td>
                  <span className="mobile-label">
                    <InspectChip entry={helpEntry("act")} />
                  </span>
                  <button aria-pressed={f.activated} onClick={() => dispatch({ type: "activate", id })}>
                    {f.activated ? "●" : "◌"}ACT
                  </button>
                </td>
                <td>
                  <span className="mobile-label">
                    <InspectChip entry={helpEntry("state")} />
                  </span>
                  <button data-state={f.casualty} onClick={() => dispatch({ type: "casualty", id })}>
                    {stateLabels[f.casualty]}
                  </button>
                </td>
                <td>
                  <span className="condition-summary">
                    {f.downRound && "R" + f.downRound + " "}
                    {f.conditions.map((c) => "*" + c).join(" ") || "–"}
                  </span>
                  <button
                    type="button"
                    className="cond-toggle"
                    aria-label={name + " cond and details"}
                    aria-expanded={open}
                    aria-controls={open ? panelId : undefined}
                    data-active={f.conditions.length > 0 || !!f.downRound}
                    onClick={(event) => {
                      event.stopPropagation();
                      if (!open) select(i);
                      setExpanded(open ? null : id);
                    }}
                  >
                    {f.conditions.length || f.downRound ? "*cond" : "cond"}
                  </button>
                </td>
              </tr>
              {selected && open ? (
                <tr className="mobile-tracks" id={panelId} data-tablet="true" data-phone="true">
                  <td colSpan={6}>
                    <PhoneStats fighter={team[i]} record={f} />
                    {tracks}
                  </td>
                </tr>
              ) : (
                <>
                  {selected && (
                    <tr className="mobile-tracks" data-tablet="true" data-phone="false">
                      <td colSpan={6}>{tracks}</td>
                    </tr>
                  )}
                  {open && (
                    <tr className="mobile-tracks" id={panelId} data-tablet="false" data-phone="true">
                      <td colSpan={6}>
                        <PhoneStats fighter={team[i]} record={f} />
                        <Tracks fighter={team[i]} record={f} />
                      </td>
                    </tr>
                  )}
                </>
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
  const shown = useSyncExternalStore(subscribeGuide, () => guideShown ?? defaultGuideShown(), () => false);
  const blueFirst = useSearchParams().get("crew") === "blue";
  const order: readonly Crew[] = blueFirst ? ["blue", "red"] : crews;
  const [selected, select] = useState({ red: 0, blue: 0 });
  const [current, setCurrent] = useState(order[0]);
  const [reset, confirm] = useState(false);
  const resetButton = useRef<HTMLButtonElement>(null);

  const openFeedback = useContext(OpenFeedback);
  const teams = state.data.crews;
  const battleOver =
    (round === 6 && phase === "END PHASE") ||
    crewEliminated(state.data, "red") ||
    crewEliminated(state.data, "blue");
  const redOut = crewEliminated(state.data, "red");
  const blueOut = crewEliminated(state.data, "blue");
  let wideResult: ReactNode;
  let narrowResult: ReactNode;
  if (redOut && blueOut) {
    const winner = vp.red > vp.blue ? "red" : vp.blue > vp.red ? "blue" : null;
    if (winner) {
      wideResult = (
        <>
          <span data-crew={winner}>{winner.toUpperCase()} WINS</span>
          {" · BOTH WIPED, MORE VP"}
        </>
      );
      narrowResult = (
        <>
          <span data-crew={winner}>{winner.toUpperCase()} WINS</span> (BOTH WIPED, VP)
        </>
      );
    } else {
      wideResult = "DRAW · BOTH WIPED, VP TIED";
      narrowResult = "DRAW (BOTH WIPED, VP TIE)";
    }
  } else if (redOut || blueOut) {
    const winner = redOut ? "blue" : "red";
    const loser = redOut ? "red" : "blue";
    wideResult = (
      <>
        <span data-crew={winner}>{winner.toUpperCase()} WINS</span>
        {" · "}<span data-crew={loser}>{loser.toUpperCase()} WIPED OUT</span>
      </>
    );
    narrowResult = (
      <>
        <span data-crew={winner}>{winner.toUpperCase()} WINS</span> (WIPE)
      </>
    );
  } else {
    const winner = vp.red > vp.blue ? "red" : vp.blue > vp.red ? "blue" : null;
    const label = winner ? (
      <span data-crew={winner}>{winner.toUpperCase()} WINS</span>
    ) : (
      "DRAW"
    );
    wideResult = narrowResult = (
      <>
        {label} <span data-crew="red">{digits(vp.red)}</span>–<span data-crew="blue">{digits(vp.blue)}</span>
      </>
    );
  }
  const packet = teams.red.fighters[0]?.id === "R1";
  function move(step: number) {
    const team = teams[current].fighters;
    if (!team.length) return;
    const index = (selected[current] + step + team.length) % team.length;
    select({ ...selected, [current]: index });
    document.querySelector<HTMLButtonElement>(`[data-fighter="${team[index].id}"]`)?.focus();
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
      {shown ? <GuidePane battleOver={battleOver} /> : <span id="tracker-guide" hidden />}
      <BattlePane
        mode="scratchpad"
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
          <>
            {!shown && <GuideButton shown={false} />}
            <button ref={resetButton} aria-expanded={reset} onClick={() => confirm(!reset)}>
              [r] reset
            </button>
          </>
        }
      >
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
          <button
            type="button"
            disabled={round === 6 && phase === "END PHASE"}
            onClick={() => dispatch({ type: "nextPhase" })}
          >
            [+ next phase]
          </button>
          <Link href="/battle/cheat-sheet" className="tracker-quick-ref">
            [quick ref]
          </Link>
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
                label={<>{crew.toUpperCase()}<span className="score-vp"> VP</span></>}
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
        {battleOver && (
          <div className={redOut && blueOut ? "battle-over battle-over-both" : "battle-over"} role="status">
            <span>
              <span className="battle-over-prefix">BATTLE OVER ·{" "}</span>
              <span className="battle-over-wide">{wideResult}</span>
              <span className="battle-over-narrow">{narrowResult}</span>
              {" "}·
            </span>
            <button type="button" aria-label="[log result]" onClick={() => openFeedback(false)}>
              <span className="battle-over-wide">[log result]</span>
              <span className="battle-over-narrow">[log]</span>
            </button>
          </div>
        )}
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
      {!packet && (
        <div className="side-switch">
          {crews.map((side, i) => (
            <button
              key={side}
              data-crew={side}
              aria-pressed={current === side}
              onClick={() => setCurrent(side)}
            >
              <span className="side-switch-full">
                {side.toUpperCase()} · {teams[side].name} ({teams[side].fighters.length})
              </span>
              <span className="side-switch-short">
                {side.toUpperCase()} ({teams[side].fighters.length})
              </span>
            </button>
          ))}
        </div>
      )}
      {order.map((crew) => (
        <InspectProvider key={crew}>
          <CrewPane
            snapshot={teams[crew]}
            hidden={!packet && current !== crew}
            crew={crew}
            fighters={fighters}
            index={teams[crew].fighters[selected[crew]] ? selected[crew] : 0}
            select={(index) => {
              setCurrent(crew);
              select({ ...selected, [crew]: index });
            }}
          />
        </InspectProvider>
      ))}
    </div>
  );
}

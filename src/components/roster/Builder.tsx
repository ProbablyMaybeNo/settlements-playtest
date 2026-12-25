import Link from "next/link";
import { useState, useRef, useSyncExternalStore, useEffect } from "react";
import { customCrews } from "@/lib/battleStorage";
import {
  derive,
  fighterSnapshot,
  grade,
  gradeIds,
  newFighter,
  presets,
  price,
  statKeys,
  template,
  total,
  validate,
  type CustomCrew,
  type CustomFighter,
  type GradeId,
  type Warning,
} from "@/lib/crew";
import { usePaneCommands } from "../shell/commands";
import { StorageStatus } from "../battle/Common";
import { TuiPane } from "../terminal/TuiPane";
import { useGuide } from "../terminal/useGuide";
import { InlineInspector, InspectProvider } from "../inspect/Inspect";
import { Editor } from "./Editor";
import s from "./builder.module.css";

export function useCrews() {
  return useSyncExternalStore(
    customCrews.subscribe,
    customCrews.getSnapshot,
    customCrews.getServerSnapshot,
  );
}
function select(id: string) {
  customCrews.update((data) => ({ ...data, lastSelectedId: id }));
  history.pushState(null, "", "/roster?crew=" + encodeURIComponent(id.replace("default:", "")));
}
function save(crew: CustomCrew) {
  const now = new Date().toISOString();
  customCrews.update((data) => ({
    ...data,
    crews: [
      { ...crew, createdAt: crew.createdAt || now, updatedAt: now },
      ...data.crews.filter((c) => c.id !== crew.id),
    ],
  }));
}
export function CrewBar({ crew, onNew }: { crew: CustomCrew; onNew: (id: string) => void }) {
  const state = useCrews();
  const defaults = crew.id.startsWith("default:");
  function create(copy: boolean) {
    const id = crypto.randomUUID();
    save({
      id,
      name: copy ? crew.name.slice(0, 27).trim() + " COPY" : "NEW CREW " + (state.data.crews.length + 1),
      fighters: copy ? structuredClone(crew.fighters) : [],
      creditLimit: copy ? crew.creditLimit : 750,
      createdAt: "",
      updatedAt: "",
    });
    onNew(copy ? "" : id);
    select(id);
  }
  return (
    <div className={s.controls} data-print="hide">
      <div className={s.line}>
        <select aria-label="Select crew" value={crew.id} onChange={(e) => select(e.target.value)}>
          {[template("red"), template("blue"), ...state.data.crews].map((c, i) => (
            <option key={c.id} value={c.id}>
              {c.name} · {i < 2 ? "750cr default" : total(c) + "/" + c.creditLimit + "cr"}
            </option>
          ))}
        </select>
        <button onClick={() => create(false)}>[+ new]</button>
        <button onClick={() => create(true)}>
          {defaults ? "[duplicate to customize]" : "[duplicate]"}
        </button>
      </div>
      <StorageStatus {...state} crewStore dismiss={customCrews.dismiss} />
    </div>
  );
}
function Warnings({ items, showNames = false }: { items: Warning[]; showNames?: boolean }) {
  return items.map((w, i) => (
    <p key={i} className={s.warn} data-warning={w.code}>
      ⚠ {showNames && w.fighter ? w.fighter.name + " · " : ""}
      {w.message} <small>{w.refs.join(" · ")}</small>
    </p>
  ));
}
export function Builder({
  crew,
  rename,
  onNew,
}: {
  crew: CustomCrew;
  rename: boolean;
  onNew: (id: string) => void;
}) {
  const guide = useGuide(
    "roster",
    "Choose a grade, spend Stat points and equip each fighter. Changes save automatically. Warnings never prevent play.",
  );
  const [mode, setMode] = useState(rename ? "rename" : "");
  const [index, setIndex] = useState(0);
  const [editing, edit] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [notice, announce] = useState("");
  const { fighters, creditLimit } = crew;
  const fighter = fighters[index];
  const { warnings, vets, specs, others, leaders, spent } = validate(crew);
  const left = creditLimit - spent;
  const update = (patch: Partial<CustomCrew>) => save({ ...crew, ...patch });
  function cancel() {
    setMode("");
    onNew("");
  }
  useEffect(() => {
    if (mode === "rename") input.current?.select();
  }, [mode]);
  function pick(i: number) {
    if (!fighters[i]) return;
    setIndex(i);
    edit(true);
    if (matchMedia("(max-width:1023px)").matches)
      requestAnimationFrame(() =>
        document.querySelector<HTMLElement>("[data-editor]")?.scrollIntoView(),
      );
  }
  function move(step: number) {
    if (!fighters.length) return;
    const i = (index + step + fighters.length) % fighters.length;
    setIndex(i);
    if (!editing || matchMedia("(min-width:768px)").matches)
      list.current?.querySelectorAll("button")[i]?.focus();
  }
  function cycle(step: number) {
    const ids = [
      "default:red",
      "default:blue",
      ...customCrews.getSnapshot().data.crews.map((c) => c.id),
    ];
    select(ids[(ids.indexOf(crew.id) + step + ids.length) % ids.length]);
  }
  usePaneCommands({
    arrowleft: () => cycle(-1),
    arrowright: () => cycle(1),
    j: () => move(1),
    k: () => move(-1),
    arrowdown: () => move(1),
    arrowup: () => move(-1),
    escape: cancel,
    enter: () => pick(index),
  });
  function add(id: GradeId) {
    update({ fighters: [...fighters, newFighter(crypto.randomUUID(), id, fighters.length + 1)] });
    setIndex(fighters.length);
    requestAnimationFrame(() => list.current?.lastElementChild?.scrollIntoView({ block: "nearest" }));
  }
  function reorder(delta: number) {
    const next = [...fighters];
    next.splice(index, 1);
    next.splice(index + delta, 0, fighter);
    update({ fighters: next });
    setIndex(index + delta);
  }
  function remove() {
    update({ fighters: fighters.filter((f) => f !== fighter) });
    setIndex(Math.max(0, index - 1));
    edit(false);
  }
  function change(patch: Partial<CustomFighter>) {
    update({ fighters: fighters.map((f) => (f === fighter ? { ...f, ...patch } : f)) });
  }
  return (
    <div
      className={s.builder}
      data-editing={editing && !!fighter}
      onKeyDown={(e) => {
        if (e.key === "Escape") cancel();
      }}
    >
      <div role="status" aria-live="polite" className={s.sr}>
        {notice} · {spent} of {creditLimit} credits · {warnings.length} warnings
      </div>
      <TuiPane
        page
        number="⁴"
        title="roster"
        focused={!editing}
        right={
          <>
            {guide.button}
            <Link data-roster-print="" href={"/roster/print?crew=" + crew.id}>
              [p] print
            </Link>
          </>
        }
        footer={
          <div className={s.grades}>
            {gradeIds.map((id) => (
              <button key={id} onClick={() => add(id)}>
                + {grade(id).name} {price(id)}
              </button>
            ))}
          </div>
        }
      >
        {guide.strip}
        <CrewBar crew={crew} onNew={onNew} />
        <div className={s.line}>
          {mode === "rename" ? (
            <form
              className={s.line}
              onSubmit={(e) => {
                e.preventDefault();
                update({ name: input.current!.value.trim() || crew.name });
                cancel();
              }}
            >
              <input ref={input} aria-label="Crew name" maxLength={32} defaultValue={crew.name} />
              <button>[save]</button>
              <button type="button" onClick={cancel}>
                [cancel]
              </button>
            </form>
          ) : mode === "delete" ? (
            <>
              Delete {crew.name}?{" "}
              <button
                className={s.danger}
                onClick={() => {
                  customCrews.update((d) => ({ ...d, crews: d.crews.filter((c) => c.id !== crew.id) }));
                  select("default:red");
                }}
              >
                [confirm delete]
              </button>
              <button onClick={cancel}>[cancel]</button>
            </>
          ) : (
            <>
              <b title={crew.name} className={s.trim}>
                {crew.name}
              </b>
              <button onClick={() => setMode("rename")}>[rename]</button>
              <button className={s.danger} onClick={() => setMode("delete")}>
                [delete]
              </button>
            </>
          )}
        </div>
        <div className={s.line}>
          Limit{" "}
          {presets.map((n) => (
            <button key={n} aria-pressed={creditLimit === n} onClick={() => update({ creditLimit: n })}>
              {n.toLocaleString("en-US")}
            </button>
          ))}
          <small className={s.note}>provisional prices · V2-228</small>
        </div>
        <div className={s.line}>
          <strong className={left < 0 ? s.danger : s.good}>
            {spent} / {creditLimit} cr · {left < 0 ? "OVER BY " + -left + "cr" : "+" + left + " left"}
          </strong>
          <span className={s.meter}>
            <i style={{ width: Math.min(100, (spent / creditLimit) * 100) + "%" }} />
          </span>
        </div>
        <div className={s.meta}>
          {vets} Vet · {specs} Spec · {others} Rec/Ftr · Leader ·{" "}
          {leaders.map((l) => l.name).join(", ") || "–"}
        </div>
        {warnings.length > 0 && (
          <details className={s.warn}>
            <summary>⚠ {warnings.length} warnings · show / hide</summary>
            <Warnings items={warnings} showNames />
          </details>
        )}
        {!fighters.length && <p>No fighters yet. Add a Veteran first (125cr) to lead your crew.</p>}
        <div ref={list} className={s.list}>
          {fighters.map((f, i) => {
            const { stats, cost, loadoutLines } = fighterSnapshot(f, f.id);
            return (
              <button key={f.id} aria-pressed={i === index} onClick={() => pick(i)}>
                <span className={s.trim} title={f.name}>
                  {i === index ? "▸ " : ""}
                  {f.isLeader ? "★ " : ""}
                  {f.name || "Unnamed"}{" "}
                  {warnings.some((w) => w.fighter === f) && <span className={s.warn}>⚠</span>}
                </span>
                <b>{grade(f.grade).tag}</b>
                <b>{cost}cr</b>
                <small className={s.trim} title={loadoutLines.join(", ")}>
                  M{stats.MOV}″ W{stats.WND} A{stats.ARM} O{stats.ORD} · {loadoutLines.join(", ")}
                </small>
                <small className={s.values}>
                  {statKeys.map((k) => k + " +" + stats[k]).join(" · ")}
                </small>
              </button>
            );
          })}
        </div>
      </TuiPane>
      <InspectProvider key={fighter?.id}>
        <TuiPane
          data-editor=""
          title={
            fighter
              ? "fighter editor · " +
                (fighter.isLeader ? "★ " : "") +
                fighter.name +
                " · " +
                derive(fighter).cost +
                "cr"
              : "fighter editor"
          }
          focused={editing}
          footer={<InlineInspector />}
        >
          {fighter ? (
            <>
              <div className={s.back}>
                <button
                  onClick={() => {
                    edit(false);
                    requestAnimationFrame(() =>
                      list.current?.querySelectorAll("button")[index]?.focus(),
                    );
                  }}
                >
                  ‹ back to crew
                </button>
                <span className={s.trim}>{fighter.name}</span>
                {derive(fighter).cost}cr
              </div>
              <div className={s.line}>
                <button aria-label="Move up" disabled={!index} onClick={() => reorder(-1)}>
                  ↑
                </button>
                <button
                  aria-label="Move down"
                  disabled={index === fighters.length - 1}
                  onClick={() => reorder(1)}
                >
                  ↓
                </button>
                <button onClick={remove} className={s.danger}>
                  [remove fighter]
                </button>
              </div>
              <Warnings items={warnings.filter((w) => w.fighter === fighter)} />
              <Editor f={fighter} change={change} left={left} spent={spent} announce={announce} />
            </>
          ) : (
            <p>Select a grade to add your first fighter.</p>
          )}
        </TuiPane>
      </InspectProvider>
    </div>
  );
}

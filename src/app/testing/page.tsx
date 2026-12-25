"use client";
import { useContext, useEffect, useState, Fragment } from "react";
import Link from "next/link";
import { SetupGuide } from "@/components/guide/SetupGuide";
import { Dialog } from "@/components/terminal/Dialog";
import { TuiPane } from "@/components/terminal/TuiPane";
import { TuiMeter } from "@/components/terminal/TuiMeter";
import { OpenFeedback, usePaneCommands } from "@/components/shell/commands";
import { complete, useMilestones } from "@/lib/milestones";
import { steps, equipment, fallback, type EquipmentText } from "@/data/testing";
import meta from "@/data/generated/meta.json";
import { changelog } from "@/data/changelog";
import { roadmap } from "@/data/roadmap";
import "./testing.css";

const stageStatus = { done: "● DONE", current: "◉ CURRENT", upcoming: "○ UPCOMING" };

function Guide({ close, setup }: { close: () => void; setup: () => void }) {
  const [index, go] = useState(0);
  const step = steps[index];
  const last = index === steps.length - 1;
  return (
    <Dialog title="START TEST BATTLE" className="guide" onDismiss={close}>
      <button className="setup-link" onClick={setup}>[← need table setup? open Setup Guide]</button>
      <div className="stepper">
        {["Round", "Rolls", "Endgame"].map((title, i) => (
          <button key={title} aria-current={index === i ? "step" : undefined} onClick={() => go(i)}>
            {i + 1}/{steps.length} <span>{title}</span>
          </button>
        ))}
      </div>
      <div key={index} className="instructions" tabIndex={0}>
        <h3 aria-live="polite">{step.title}</h3>
        <ol>
          {step.items.map(([text, ...sub]) => {
            const colon = text.indexOf(":") + 1;
            const List = index === 1 ? "ol" : "ul";
            return (
              <li key={text}>
                <b>{text.slice(0, colon)}</b>
                {text.slice(colon)}
                {sub.length > 0 && (
                  <List>
                    {sub.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </List>
                )}
              </li>
            );
          })}
        </ol>
      </div>
      <div className="launch">
        <Link href="/roster">[open roster →]</Link>
        <Link href="/roster/print">[print crew sheets]</Link>
        <Link href="/battle/cheat-sheet">[open 1-page cheat sheet →]</Link>
        <Link className={last ? "primary" : ""} href="/battle/setup">
          {last ? "> LAUNCH BATTLE SETUP >" : "[open battle setup checklist →]"}
        </Link>
        <Link className={last ? "primary" : ""} href="/battle/scratchpad">
          {last ? "> OPEN LIVE SCRATCHPAD >" : "[open live scratchpad →]"}
        </Link>
      </div>
      <div className="stepper">
        <button disabled={!index} onClick={() => go(index - 1)}>
          [← prev]
        </button>
        <button disabled={last} onClick={() => go(index + 1)}>
          [next →]
        </button>
      </div>
    </Dialog>
  );
}
function Progress() {
  const [data, set] = useState(fallback);
  useEffect(() => {
    if (navigator.onLine)
      fetch("/api/testing-progress")
        .then((r) => r.json())
        .then(set)
        .catch(() => {});
  }, []);
  const { battles, target, flags, live } = data;
  const percent = live ? Math.min(100, Math.round((100 * battles) / target)) : 0;
  const meters = [
    ["battles logged", live ? battles : null, target, "sage"],
    ["flags raised", live ? flags : null, null, "amber"],
    ["rules in index", meta.ruleCount, meta.totalCount, "steel"],
  ] as const;
  const count = (n: number | null, max: number | null) => (n ?? "—") + (max ? " / " + max : "");
  return (
    <TuiPane title="Testing Progress" right="balance">
      <div className="progress">
        <svg
          width="88"
          height="88"
          role="img"
          aria-label={meters.map(([label, n, max]) => label + " " + count(n, max)).join(", ")}
        >
          <g transform="rotate(-90 44 44)" fill="none" strokeWidth="6">
            {[
              [0, percent, "accent-sage"],

              [percent, 100 - percent, "surface-bar-track"],
            ].map(
              ([start, size, color]) =>
                Number(size) > 0 && (
                  <circle
                    key={color}
                    cx="44"
                    cy="44"
                    r="40"
                    pathLength="100"
                    stroke={"var(--st-" + color + ")"}
                    strokeDasharray={Math.max(0, Number(size) - 0.8) + " 100"}
                    strokeDashoffset={-Number(start)}
                  />
                ),
            )}
          </g>
          <text x="44" y="42" textAnchor="middle" fill="white" fontWeight="bold">
            {live ? percent + "%" : "—"}
          </text>
          <text x="44" y="58" textAnchor="middle" fill="var(--st-text-muted)">
            balance
          </text>
        </svg>
        <div>
          {meters.map(([label, n, max, tone]) => (
            <TuiMeter
              key={label}
              label={
                <>
                  <b style={{ color: "var(--st-accent-" + tone + ")" }}>●</b> {label}
                </>
              }
              value={n ?? 0}
              max={max ?? 0}
              tone={tone}
              display={count(n, max)}
            />
          ))}
        </div>
      </div>
      <small>
        {live
          ? "Live battle reports and flags"
          : "Live counts unavailable · target " + target + " games"}
      </small>
    </TuiPane>
  );
}
function Log() {
  const [all, show] = useState(false);
  return (
    <TuiPane title="Change Log" bodyTabIndex={0} right={changelog.length + " entries"}>
      {changelog.slice(0, all ? undefined : 5).map(([version, date, note]) => (
        <p key={version}>
          <b>{version}</b> · <time>{date}</time>　{note}
        </p>
      ))}
      {!all && changelog.length > 5 && (
        <button onClick={() => show(true)}>[show all {changelog.length} entries]</button>
      )}
    </TuiPane>
  );
}
function renderEquipment(parts: EquipmentText) {
  return parts.map((part) =>
    typeof part === "string" ? part : (
      <Link key={part.href} href={part.href}>
        {part.href}
      </Link>
    ),
  );
}

export default function Testing() {
  const [guide, setGuide] = useState<"start" | "setup" | null>(null);
  const setup = () => setGuide("setup");
  const close = () => setGuide(null);
  const done = useMilestones();
  const report = useContext(OpenFeedback);
  function start() {
    complete(1);
    setGuide("start");
  }
  usePaneCommands({ enter: start });
  useEffect(() => {
    const query = location.search;
    if (query === "?guide=1" || query === "?setup=1") {
      const timer = setTimeout(() => {
        history.replaceState(null, "", "/testing");
        if (query === "?setup=1") setGuide("setup");
        else start();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, []);
  return (
    <div className="testing">
      <div>
        <TuiPane page title="Testing" number="¹" className="overview" right="overview">
          <p>
            Welcome to the Settlements playtest! Learn the rules, play a two-player game and send us
            notes.
          </p>
          <h2>
            1. Learn the basics <small>5 min</small>
          </h2>
          <button className="primary" onClick={setup}>
            &gt; SETUP TEST BATTLE &gt;
          </button>
          <Link href="/rules?mode=learn">[→ full single-column guide]</Link>
          <Link href="/roster">[→ Inspect 2 pre-built 750cr crews]</Link>
          <h2>
            2. Play a test battle <small>60–90 min</small>
          </h2>
          <button className="primary" onClick={start}>
            &gt; START TEST BATTLE &gt;
          </button>
          <div>
            <Link href="/battle/setup">[→ open battle setup]</Link>{" "}
            <Link href="/battle/scratchpad">[→ tracker]</Link>
          </div>
          <h2>
            3. Record your test <small>2 min</small>
          </h2>
          <button className="primary" onClick={() => report(true)}>
            &gt; LOG TEST FEEDBACK &gt;
          </button>
        </TuiPane>
        <TuiPane title="What you need to play">
          <dl>
            {equipment.map(([title, body]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>
                  {typeof body === "string"
                    ? body
                    : body.map(({ label, text }) => (
                        <p key={label[0]}>
                          <b>{renderEquipment(label)}</b> {renderEquipment(text)}
                        </p>
                      ))}
                </dd>
              </div>
            ))}
          </dl>
          <Link href="/battle/cheat-sheet">[open 1-page cheat sheet →]</Link>
        </TuiPane>
      </div>
      <div className="project">
        <TuiPane title="Release milestones" right={roadmap.length + " stages"}>
          <ol className="roadmap">
            {roadmap.map((stage) => (
              <li key={stage.id} data-status={stage.status}>
                <b>{stage.label}</b>
                <span>{stageStatus[stage.status]}</span>
                <span>
                  {stage.window}
                  {"goal" in stage && " · goal " + stage.goal}
                </span>
              </li>
            ))}
          </ol>
        </TuiPane>
        <Progress />
        <TuiPane title="Your Playtest Path">
          <div className="path">
            {["Prep & Rules", "Play Battle", "Send Report"].map((label, i) => {
              const active = done.indexOf(false) === i;
              return (
                <Fragment key={label}>
                  {i > 0 && <i data-done={done[i - 1]} />}
                  <button
                    data-done={done[i]}
                    aria-current={active ? "step" : undefined}
                    aria-pressed={i === 1 ? done[i] : undefined}
                    onClick={[start, () => complete(2, !done[1]), () => report()][i]}
                  >
                    <b>
                      [{done[i] ? "✓" : active ? "▸" : "◌"} {i + 1}]
                    </b>
                    {label}
                    <small>{done[i] ? "done" : active ? "in progress" : "next"}</small>
                  </button>
                </Fragment>
              );
            })}
          </div>
          <button
            className="played"
            role="checkbox"
            aria-checked={done[1]}
            onClick={() => complete(2, !done[1])}
          >
            [{done[1] ? "x" : " "}] played
          </button>
        </TuiPane>
        <Log />
      </div>
      {guide === "start" && <Guide close={close} setup={setup} />}
      {guide === "setup" && <SetupGuide variant="modal" onDismiss={close} />}
    </div>
  );
}

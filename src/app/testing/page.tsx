"use client";
import { useContext, useEffect, useState, Fragment } from "react";
import Link from "next/link";
import { Dialog } from "@/components/terminal/Dialog";
import { TuiPane } from "@/components/terminal/TuiPane";
import { TuiMeter } from "@/components/terminal/TuiMeter";
import { OpenFeedback, usePaneCommands } from "@/components/shell/commands";
import { complete, useMilestones } from "@/lib/milestones";
import { steps, equipment, fallback } from "@/data/testing";
import { changelog } from "@/data/changelog";
import "./testing.css";

function Guide({ close }: { close: () => void }) {
  const [index, go] = useState(0);
  const step = steps[index];
  return (
    <Dialog title="START TEST BATTLE" className="guide" onDismiss={close}>
      <div className="stepper">
        {["Setup", "Deploy", "Round", "Combat", "Endgame"].map((title, i) => (
          <button key={title} aria-current={index === i ? "step" : undefined} onClick={() => go(i)}>
            {i + 1}/5 <span>{title}</span>
          </button>
        ))}
      </div>
      <div key={index} className="instructions" tabIndex={0}>
        <h3 aria-live="polite">{step.title}</h3>
        <ol>
          {step.items.map(([text, ...sub]) => {
            const colon = text.indexOf(":") + 1;
            const List = index === 3 ? "ol" : "ul";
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
        <Link className={index === 4 ? "primary" : ""} href="/battle/setup">
          {index === 4 ? "> LAUNCH BATTLE SETUP >" : "[open battle setup checklist →]"}
        </Link>
        <Link className={index === 4 ? "primary" : ""} href="/battle/scratchpad">
          {index === 4 ? "> OPEN LIVE SCRATCHPAD >" : "[open live scratchpad →]"}
        </Link>
      </div>
      <div className="stepper">
        <button disabled={!index} onClick={() => go(index - 1)}>
          [← prev]
        </button>
        <button disabled={index === 4} onClick={() => go(index + 1)}>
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
  const { battles, target, flags, resolved, rules, reviewed, live } = data;
  const percent = Math.min(100, Math.round((100 * battles) / target));
  const review = Math.min(100 - percent, ((100 - percent) * (flags - resolved)) / Math.max(1, flags));
  const meters = [
    ["battles logged", battles, target, "sage"],
    ["rules reviewed", reviewed, rules, "steel"],
    ["flags resolved", resolved, flags, "amber"],
  ] as const;
  return (
    <TuiPane title="Testing Progress" right="balance">
      <div className="progress">
        <svg
          width="88"
          height="88"
          role="img"
          aria-label={meters.map(([label, n, max]) => label + " " + n + " of " + max).join(", ")}
        >
          <g transform="rotate(-90 44 44)" fill="none" strokeWidth="6">
            {[
              [0, percent, "accent-sage"],
              [percent, review, "accent-amber"],
              [percent + review, 100 - percent - review, "surface-bar-track"],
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
            {percent}%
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
              value={n}
              max={max}
              tone={tone}
              display={n + " / " + max}
            />
          ))}
        </div>
      </div>
      <small>
        {live
          ? "Live reports & flags · review counts from snapshot"
          : "Offline snapshot · target " + target + " games"}
      </small>
    </TuiPane>
  );
}
function Log() {
  const [all, show] = useState(false);
  return (
    <TuiPane title="Change Log" right={changelog.length + " entries"}>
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
export default function Testing() {
  const [guide, set] = useState(false);
  const done = useMilestones();
  const report = useContext(OpenFeedback);
  function start() {
    complete(1);
    set(true);
  }
  usePaneCommands({ enter: start });
  useEffect(() => {
    if (location.search === "?guide=1") {
      const timer = setTimeout(() => {
        history.replaceState(null, "", "/testing");
        start();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, []);
  return (
    <div className="testing">
      <div>
        <TuiPane page title="Testing" number="⁶" className="overview" right="overview">
          <p>Thank you for helping test Settlements.</p>
          <p>
            Read the setup checklist, play a 6-round test battle with two 750cr crews using the
            provisional rules, flag unclear rule cards [g], and submit a short balance report [f] when
            you finish.
          </p>
          <p>Tap START TEST BATTLE for the step-by-step setup and play walkthrough.</p>
        </TuiPane>
        <button className="primary" onClick={start}>
          &gt; START TEST BATTLE &gt;
        </button>
        <TuiPane title="What you need to play">
          <dl>
            {equipment.map(([title, body]) => (
              <div key={title}>
                <dt>{title}</dt>
                <dd>
                  {body.split(/([¹³])/).map((part, i) =>
                    /[¹³]/.test(part) ? (
                      <span key={i} aria-hidden="true">
                        {part}
                      </span>
                    ) : (
                      part
                    ),
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <Link href="/battle/cheat-sheet">[open 1-page cheat sheet →]</Link>
        </TuiPane>
      </div>
      <div>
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
                    onClick={[start, () => complete(2, !done[1]), report][i]}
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
      {guide && <Guide close={() => set(false)} />}
    </div>
  );
}

"use client";

import { useState, useSyncExternalStore, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { scenario } from "@/data/scenario";
import { getCard } from "@/lib/rules";
import { setup } from "@/lib/battleStorage";
import { InspectChip, InspectProvider } from "../inspect/Inspect";
import { FlagButton } from "../flags/Flags";
import { Dialog } from "../terminal/Dialog";
import { References, StorageStatus } from "./Common";

function Disclosure({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState<boolean>();
  const desktop = useSyncExternalStore(
    subscribeWidth,
    () => matchMedia(wide).matches,
    () => true,
  );
  const shown = open ?? desktop;
  return (
    <section className="disclosure">
      <h2>
        <button aria-expanded={shown} onClick={() => setOpen(!shown)}>
          {shown ? "▾" : "▸"} {title.toUpperCase()}
        </button>
        <span className="on-paper">{title.toUpperCase()}</span>
      </h2>
      <div hidden={!shown}>{children}</div>
    </section>
  );
}
const wide = "(min-width: 768px)";
function subscribeWidth(listener: () => void) {
  const media = matchMedia(wide);
  media.addEventListener("change", listener);
  return () => media.removeEventListener("change", listener);
}

function Checklist() {
  const state = useSyncExternalStore(setup.subscribe, setup.getSnapshot, setup.getServerSnapshot);
  const steps = state.data;
  return (
    <div>
      <h2>
        SETUP <span data-print="hide">{steps.filter(Boolean).length}/7 DONE</span>
      </h2>
      <StorageStatus {...state} dismiss={setup.dismiss} />
      {scenario.steps.map(([title, detail], i) => (
        <div key={title} className="step">
          <label>
            <input
              type="checkbox"
              checked={steps[i]}
              onChange={() => setup.update((prev) => prev.map((v, j) => (j === i ? !v : v)))}
            />
            <span>
              <b>
                {i + 1} {title.toUpperCase()}
              </b>
              <span>{detail}</span>
            </span>
          </label>
          {i === 3 && (
            <div className="commands" data-print="hide">
              <Link href="/roster">[ ROSTER ]</Link>
              <Link href="/roster/print?crew=both">[ PRINT ROSTER CARDS ]</Link>
            </div>
          )}
        </div>
      ))}
      <div className="commands" data-print="hide">
        <Link href="/battle/scratchpad">[ START SCRATCHPAD ↵ ]</Link>
        <button onClick={setup.reset}>[ RESET CHECKLIST ]</button>
      </div>
    </div>
  );
}

function Board() {
  const [zoom, setZoom] = useState(false);
  const map = (
    <Image
      src="/map.png"
      unoptimized
      width={1290}
      height={1292}
      loading="eager"
      alt="48-inch yard with Blue north, Red south, O1 and lights west, O2 and gate east, crate between T1 and T2 at centre."
    />
  );
  return (
    <div className="board">
      <h2>BOARD MAP</h2>
      <div className="map-view">
        {map}
        <button aria-label="Enlarge board map" onClick={() => setZoom(true)} />
      </div>
      <p>{scenario.board}</p>
      {zoom && (
        <Dialog title="BOARD MAP" onDismiss={() => setZoom(false)}>
          <div className="zoom">{map}</div>
        </Dialog>
      )}
      <h2>MARKER TABLE</h2>
      <table className="markers" aria-label="Markers">
        <thead>
          <tr>
            {["Mark", "What", "Where", "Starts", "Notes"].map((s) => (
              <th key={s}>{s.toUpperCase()}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {scenario.markers.map(([mark, what, where, start, notes, id]) => (
            <tr key={mark}>
              <th scope="row">{mark}</th>
              <td>
                {what} {id && <InspectChip card={getCard(id)!} label={id} />}
              </td>
              <td>{where}</td>
              <td>{start}</td>
              <td>{notes}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function Setup() {
  return (
    <InspectProvider>
      <div className="battle-title">
        <h1 tabIndex={-1}>{scenario.title.toUpperCase()}</h1>
        <span className="warning">[TEST FIXTURE]</span>
        <FlagButton card={getCard("V2-044")!} />
        <button onClick={() => window.print()}>[P] PRINT</button>
      </div>
      <p>
        {scenario.intro} {scenario.override}
      </p>
      <References ids={scenario.rules} />
      <div className="setup-columns">
        <Checklist />
        <Board />
        <div className="briefing">
          {scenario.sections.map((section) => (
            <Disclosure key={section.title} title={section.title}>
              {section.lines.map((line) => (
                <p key={line}>{line}</p>
              ))}
              <References ids={section.ids} />
            </Disclosure>
          ))}
          <p>
            <strong className="warning">[TEST FIXTURE]</strong> {scenario.fixture}
          </p>
        </div>
      </div>
      <div className="commands" data-print="hide">
        <Link href="/">[F1] INTRO</Link>
        <small>MILESTONE 3</small>
      </div>
    </InspectProvider>
  );
}

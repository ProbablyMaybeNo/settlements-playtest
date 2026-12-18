"use client";

import Link from "next/link";
import { useContext, useRef, useState } from "react";
import { OpenFeedback, usePaneCommands } from "@/components/shell/commands";
import { modules } from "@/components/shell/modules";
import { TuiPane } from "@/components/terminal/TuiPane";
import { intro } from "@/data/intro";
import { crews, rosters } from "@/data/rosters";
import meta from "@/data/generated/meta.json";
import styles from "./intro.module.css";

const jumps = [
  `browse ${meta.ruleCount} rules + ${meta.itemCount} items`,
  "inspect Red & Blue 750cr crews",
  "setup guide + live scratchpad",
  "one-round printable cheat sheet",
  "submit balance feedback",
];

export default function Intro() {
  const feedback = useContext(OpenFeedback);
  const [selected, select] = useState(0);
  const grid = useRef<HTMLDivElement>(null);
  function rows() {
    return grid.current!.querySelectorAll<HTMLElement>("[data-jump]");
  }
  function move(step: number) {
    const links = rows();
    links[(selected + step + links.length) % links.length].focus();
  }
  usePaneCommands({
    j: () => move(1),
    arrowdown: () => move(1),
    k: () => move(-1),
    arrowup: () => move(-1),
    enter: () => rows()[selected].click(),
  });
  function row(index: number) {
    return { "data-jump": index, "data-selected": index === selected, onFocus: () => select(index) };
  }
  return (
    <div className={styles.grid} ref={grid}>
      <TuiPane title="overview" number="¹" page>
        <p>{intro.overview}</p>
        <h2 className={styles.pillars}>▸ 5 core pillars</h2>
        <ul>
          {intro.pillars.map((text, i) => (
            <li key={text}>
              <span aria-hidden className="tui-tree-glyph">
                {i === 4 ? "└─" : "├─"}
              </span>
              {text}
            </li>
          ))}
        </ul>
      </TuiPane>
      <TuiPane title="session & quick-jump" number="²" focused={selected < jumps.length}>
        <dl>
          {intro.session.map(([key, value]) => (
            <div key={key}>
              <dt>{key}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {jumps.map((description, i) => {
          const report = i === jumps.length - 1;
          const content = (
            <>
              <span>[{report ? "f" : i + 2}]</span>
              <strong>{report ? "report" : modules[i + 1].label}</strong>
              <span>{description}</span>
            </>
          );
          return report ? (
            <button key={description} {...row(i)} onClick={feedback}>
              {content}
            </button>
          ) : (
            <Link key={description} {...row(i)} href={modules[i + 1].path}>
              {content}
            </Link>
          );
        })}
      </TuiPane>
      <TuiPane title="5-step battle flow" number="³">
        <table className={`tui-table ${styles.flow}`}>
          <tbody>
            {intro.flow.map(([step, detail], i) => (
              <tr key={step}>
                <td>0{i + 1}</td>
                <th scope="row">{step}</th>
                <td>{detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </TuiPane>
      <TuiPane title="default 750cr crews" number="⁴" focused={selected >= jumps.length}>
        <table className={`tui-table ${styles.crews}`} aria-label="Default crews">
          <thead>
            <tr>
              <th>crew</th>
              <th>fighters</th>
              <th>pts</th>
              <th>stat</th>
            </tr>
          </thead>
          <tbody>
            {crews.map((crew, i) => (
              <tr key={crew} data-crew={crew} data-selected={selected === i + jumps.length}>
                <td>
                  <Link {...row(i + jumps.length)} href={`/roster?crew=${crew}`}>
                    {crew.toUpperCase()}
                  </Link>
                </td>
                <td>{rosters[crew].map((f) => f.name[0] + f.name.slice(1).toLowerCase()).join(" ")}</td>
                <td className="tui-num">{rosters[crew].reduce((sum, f) => sum + f.cost, 0)}</td>
                <td>● ok</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className={styles.hint}>tap a crew row to open ³roster directly</p>
      </TuiPane>
    </div>
  );
}

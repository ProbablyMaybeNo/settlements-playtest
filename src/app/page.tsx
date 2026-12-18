import { BracketButton } from "@/components/terminal/BracketButton";
import { Window } from "@/components/terminal/Window";
import { intro } from "@/data/intro";
import styles from "./intro.module.css";

export const metadata = { title: "INTRO" };

function NumberLabel({ index }: { index: number }) {
  return (
    <span aria-hidden="true" className={styles.number}>
      0{index + 1}
    </span>
  );
}

export default function Intro() {
  return (
    <>
      <h1 className={styles.wordmark} tabIndex={-1}>
        SETTLEMENTS<span aria-hidden="true">_</span>
      </h1>
      <p className={styles.tagline}>
        <span aria-hidden="true">&gt;</span>
        {intro.tagline}
      </p>
      <div className={styles.actions} data-print="hide">
        <BracketButton primary href="/battle">
          Start your first game ↵
        </BracketButton>
        <BracketButton href="/roster">F3 See the crews</BracketButton>
        <BracketButton href="/rules">F2 Rule index</BracketButton>
        <BracketButton href="/battle/cheat-sheet?print=1">Print cheat sheet</BracketButton>
      </div>
      <div className={styles.windows}>
        <Window title="What is Settlements?">
          <p>{intro.overview}</p>
          <div className={styles.session}>
            <h3>YOUR SESSION</h3>
            <dl>
              {intro.session.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </Window>
        <Window title="Five pillars">
          <ol className={styles.pillars}>
            {intro.pillars.map(([title, text], index) => (
              <li key={title}>
                <NumberLabel index={index} />
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </Window>
        <Window title="How a battle flows">
          <ol className={styles.flow}>
            {intro.flow.map(([title, text], index) => (
              <li key={title}>
                <NumberLabel index={index} />
                <p>
                  <strong>{title}</strong> {text}
                </p>
              </li>
            ))}
          </ol>
          <p className={styles.objective}>
            {intro.objective} <span>[V2-354]</span>.
          </p>
        </Window>
      </div>
    </>
  );
}

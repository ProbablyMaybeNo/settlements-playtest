import type { ReactNode } from "react";
import { BracketButton } from "./BracketButton";
import { Window, Tag } from "./Window";
import styles from "./module-window.module.css";

type Props = {
  title: string;
  milestone?: 2 | 3;
  children: ReactNode;
};

export function ModuleWindow({ title, milestone, children }: Props) {
  return (
    <div className={styles.module}>
      <Window title={title} page tag={<Tag>{milestone ? `M${milestone}` : "OFFLINE"}</Tag>}>
        <h2>{milestone ? `MODULE STAGED // MILESTONE ${milestone}` : "OFFLINE / COMING SOON"}</h2>
        {children}
        <div className={styles.actions}>
          <BracketButton href="/">F1 Intro</BracketButton>
          {!milestone && <BracketButton href="/battle">F4 Battle</BracketButton>}
        </div>
      </Window>
    </div>
  );
}

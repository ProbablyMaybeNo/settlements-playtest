import type { ReactNode } from "react";
import styles from "./terminal.module.css";

type WindowProps = {
  title: string;
  page?: boolean;
  tag?: ReactNode;
  children: ReactNode;
};

export function Window({ title, page, tag, children }: WindowProps) {
  const Heading = page ? "h1" : "h2";
  return (
    <section className={styles.window}>
      <div className={styles.edge}>
        <Heading tabIndex={page ? -1 : undefined}>{title}</Heading>
        {tag}
      </div>
      {children}
    </section>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className={styles.tag}>[{children}]</span>;
}

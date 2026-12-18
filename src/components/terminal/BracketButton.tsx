import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./terminal.module.css";

type Props = { children: ReactNode; primary?: boolean } & ({ href: string } | { onClick: () => void });

export function BracketButton(props: Props) {
  const className = props.primary ? styles.primary : styles.button;
  const label = <>[ {props.children} ]</>;
  return "href" in props ? (
    <Link href={props.href} className={className}>
      {label}
    </Link>
  ) : (
    <button type="button" onClick={props.onClick} className={className}>
      {label}
    </button>
  );
}

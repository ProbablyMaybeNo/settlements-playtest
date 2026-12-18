"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./tabs.module.css";

type Tab = { href: string; label: string; crew?: string };

export function Tabs({
  tabs,
  selected,
  name,
  children,
}: {
  tabs: Tab[];
  selected: number;
  name: string;
  children: ReactNode;
}) {
  const panel = name + "-panel";
  return (
    <>
      <div
        className={styles.tabs}
        role="tablist"
        aria-label={name}
        data-print="hide"
        onKeyDown={(event) => {
          const current = event.target as HTMLElement;
          if (event.key === " ") {
            event.preventDefault();
            current.click();
            return;
          }
          const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="tab"]'));
          const index = items.indexOf(current);
          const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: items.length - 1 }[
            event.key
          ];
          if (next === undefined) return;
          event.preventDefault();
          const tab = items[(next + items.length) % items.length];
          tab.focus();
          tab.click();
        }}
      >
        {tabs.map(({ href, label, crew }, i) => (
          <Link
            key={href}
            role="tab"
            href={href}
            id={name + i}
            data-crew={crew}
            aria-selected={i === selected}
            aria-controls={panel}
            tabIndex={i === selected ? 0 : -1}
          >
            {label}
          </Link>
        ))}
      </div>
      <div id={panel} role="tabpanel" aria-labelledby={name + selected}>
        {children}
      </div>
    </>
  );
}

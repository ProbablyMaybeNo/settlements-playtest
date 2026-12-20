"use client";
import Link from "next/link";
import { useState } from "react";
import { usePaneCommands } from "@/components/shell/commands";
import { modules } from "@/components/shell/modules";
import { TuiPane } from "@/components/terminal/TuiPane";

export default function Menu() {
  const [selected, select] = useState(1);
  function row(n: number) {
    return document.querySelector<HTMLAnchorElement>(`[data-jump="${n}"]`);
  }
  function move(delta: number) {
    row(((selected + delta + 5) % 6) + 1)?.focus();
  }
  usePaneCommands({
    arrowdown: () => move(1),
    j: () => move(1),
    arrowup: () => move(-1),
    k: () => move(-1),
    enter: () => row(selected)?.click(),
  });
  return (
    <div className="centered">
      <div className="home">
        <TuiPane title="Notice" page>
          <p>
            Settlements is currently being tested for balance. The rules contained in this app are
            provisional and may change throughout the testing period. To participate click the
            &apos;testing&apos; menu item below.
          </p>
        </TuiPane>
        <nav aria-label="Main Menu">
          <ul>
            {modules.slice(1).map(({ title, path, offline }, i) => (
              <li key={path}>
                <Link
                  href={path}
                  data-jump={i + 1}
                  data-selected={selected === i + 1}
                  onFocus={() => select(i + 1)}
                  onMouseEnter={() => select(i + 1)}
                  aria-label={title + (offline ? ", coming soon" : "")}
                >
                  <span
                    aria-hidden="true"
                    data-hint={(selected === i + 1 ? "▸" : " ") + " [" + (i + 1) + "]"}
                  />
                  {title}
                  {offline ? (
                    <small aria-hidden="true" data-hint="offline" />
                  ) : path === "/testing" ? (
                    <small aria-hidden="true" data-hint="● open" />
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </div>
  );
}

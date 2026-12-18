"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Tabs } from "@/components/terminal/Tabs";
import "./battle.css";

const tabs = [
  { href: "/battle/setup", label: "[1] SETUP" },
  { href: "/battle/scratchpad", label: "[2] SCRATCHPAD" },
  { href: "/battle/cheat-sheet", label: "[3] CHEAT SHEET" },
];

export default function Battle({ children }: { children: ReactNode }) {
  const path = usePathname();
  return (
    <div className="battle">
      <Tabs
        name="Battle"
        tabs={tabs}
        selected={Math.max(
          0,
          tabs.findIndex((t) => t.href === path),
        )}
      >
        {children}
      </Tabs>
    </div>
  );
}

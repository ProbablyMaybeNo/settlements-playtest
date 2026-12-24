"use client";

import { Suspense, useSyncExternalStore } from "react";
import { Scratchpad } from "@/components/battle/Scratchpad";
import { Setup } from "@/components/battle/Setup";
import { scratchpad } from "@/lib/battleStorage";
import { battleStarted } from "@/lib/scratchpad";

export default function Battle() {
  const state = useSyncExternalStore(
    scratchpad.subscribe,
    scratchpad.getSnapshot,
    scratchpad.getServerSnapshot,
  );
  if (state === scratchpad.getServerSnapshot()) return null;
  return battleStarted(state.data) ? (
    <Suspense>
      <Scratchpad />
    </Suspense>
  ) : (
    <Setup />
  );
}

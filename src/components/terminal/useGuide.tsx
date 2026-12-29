"use client";

import { useId, useSyncExternalStore, type ReactNode } from "react";

const listeners = new Map<string, Set<() => void>>();
const memory = new Map<string, boolean>();

function readOpen(key: string) {
  if (memory.has(key)) return memory.get(key)!;
  try {
    return localStorage.getItem(key) !== "hidden";
  } catch {
    return true;
  }
}

function subscribe(key: string, listener: () => void) {
  let set = listeners.get(key);
  if (!set) {
    set = new Set();
    listeners.set(key, set);
  }
  set.add(listener);
  return () => {
    set!.delete(listener);
  };
}

function writeOpen(key: string, next: boolean) {
  memory.set(key, next);
  try {
    localStorage.setItem(key, next ? "open" : "hidden");
  } catch {
    // Keep the disclosure usable when storage is disabled.
  }
  listeners.get(key)?.forEach((fn) => fn());
}

export function useGuide(name: string, content: ReactNode) {
  const id = useId();
  const key = "settlements.guide." + name;
  const open = useSyncExternalStore(
    (cb) => subscribe(key, cb),
    () => readOpen(key),
    () => true,
  );

  function toggle() {
    writeOpen(key, !open);
  }

  return {
    button: (
      <button
        type="button"
        className="guide-toggle"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
      >
        {open ? "[hide guide]" : "[? guide]"}
      </button>
    ),
    strip: (
      <div hidden={!open} id={id} className="orientation" data-print="hide">
        {content}
      </div>
    ),
  };
}

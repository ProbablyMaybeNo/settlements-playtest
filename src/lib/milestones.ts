import { useSyncExternalStore } from "react";
const key = "settlements.milestones.v1";
let memory = 0;
function read() {
  try {
    return Number(localStorage.getItem(key)) & 7;
  } catch {
    return memory;
  }
}
export function complete(step: 1 | 2 | 3, done = true) {
  const mask = 1 << (step - 1);
  memory = done ? read() | mask : read() & ~mask;
  try {
    localStorage.setItem(key, String(memory));
  } catch {
    /* memory only */
  }
  window.dispatchEvent(new Event(key));
}
function subscribe(fn: () => void) {
  window.addEventListener(key, fn);
  window.addEventListener("storage", fn);
  return () => {
    window.removeEventListener(key, fn);
    window.removeEventListener("storage", fn);
  };
}
export function useMilestones() {
  const bits = useSyncExternalStore(subscribe, read, () => 0);
  return [1, 2, 4].map((mask) => !!(bits & mask));
}

import { validStore, type CustomCrewStoreState } from "./crew";
import { initialGame, migrateGame, isBits, isGame } from "./scratchpad";
import { scenario } from "../data/scenario";

type StorageAccess = () => Pick<Storage, "getItem" | "setItem">;

// A store per tool keeps unsaved changes alive across client-side tab changes.
// Access localStorage only after hydration. Even its getter can throw in private mode.
export function battleStore<T>(
  name: "scratchpad" | "setup" | "custom-crews",
  defaults: () => T,
  validate: (data: unknown) => data is T,
  storage: StorageAccess = () => window.localStorage,
  migrate?: (data: unknown) => T | undefined,
) {
  const key = "settlements." + name + ".v1";
  const server = { data: defaults(), offline: false, recovered: false };
  let snapshot = server;
  const listeners = new Set<() => void>();

  function publish(next: typeof server) {
    snapshot = next;
    listeners.forEach((listener) => listener());
  }
  function save(data: T) {
    let offline = false;
    try {
      storage().setItem(key, JSON.stringify(data));
    } catch {
      offline = true;
    }
    publish({ ...snapshot, data, offline });
  }
  function load() {
    try {
      const raw = storage().getItem(key);
      if (raw !== null) {
        let data: unknown;
        try {
          // Retired AIM markers would otherwise invalidate the entire saved battle.
          data = JSON.parse(raw, (field, value) =>
            name === "scratchpad" && field === "conditions" && Array.isArray(value)
              ? value.filter((condition) => condition !== "AIM")
              : value,
          );
        } catch {
          /* Invalid JSON follows the same recovery path. */
        }
        const migrated = migrate?.(data);
        if (migrated !== undefined) return save(migrated);
        if (validate(data)) {
          publish({ ...server, data });
          return;
        }
        storage().setItem(`settlements.${name}.corrupt.${Date.now()}`, raw);
        snapshot = { ...server, recovered: true };
      }
      save(defaults());
    } catch {
      publish({ ...server, offline: true });
    }
  }
  return {
    subscribe(listener: () => void) {
      listeners.add(listener);
      if (snapshot === server) load();
      return () => {
        listeners.delete(listener);
      };
    },
    getSnapshot: () => snapshot,
    getServerSnapshot: () => server,
    update: (change: (data: T) => T) => save(change(snapshot.data)),
    reset: () => save(defaults()),
    dismiss: () => publish({ ...snapshot, recovered: false }),
  };
}

export const scratchpad = battleStore("scratchpad", initialGame, isGame, undefined, migrateGame);
export const setup = battleStore(
  "setup",
  (): boolean[] => scenario.steps.map(() => false),
  (data): data is boolean[] => isBits(data, scenario.steps.length),
);

export const customCrews = battleStore(
  "custom-crews",
  (): CustomCrewStoreState => ({ version: 1, crews: [], lastSelectedId: null }),
  validStore,
);

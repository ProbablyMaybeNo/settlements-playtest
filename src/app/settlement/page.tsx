import { ModuleWindow } from "@/components/terminal/ModuleWindow";

export const metadata = { title: "SETTLEMENT · OFFLINE" };

export default function Settlement() {
  return (
    <ModuleWindow title="Settlement">
      <p>
        Between games, your crew lives in a settlement: a roster of inhabitants, a stash of gear and
        structures you build up.
      </p>
      <p>This Companion App module is not part of this playtest.</p>
    </ModuleWindow>
  );
}

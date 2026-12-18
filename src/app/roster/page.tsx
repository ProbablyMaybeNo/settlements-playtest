import { ModuleWindow } from "@/components/terminal/ModuleWindow";

export const metadata = { title: "ROSTER" };

export default function Roster() {
  return (
    <ModuleWindow title="Roster" milestone={3}>
      <p>The Red and Blue crew rosters arrive in M3.</p>
    </ModuleWindow>
  );
}

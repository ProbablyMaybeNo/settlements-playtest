import { Suspense } from "react";
import { Roster } from "@/components/roster/Roster";

export const metadata = { title: "PRINT ROSTER" };
export default function Page() {
  return (
    <Suspense>
      <Roster print />
    </Suspense>
  );
}

import { Suspense } from "react";
import { Roster } from "@/components/roster/Roster";

export const metadata = { title: "ROSTER" };
export default function Page() {
  return (
    <Suspense>
      <Roster />
    </Suspense>
  );
}

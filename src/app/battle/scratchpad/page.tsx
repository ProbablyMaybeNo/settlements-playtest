import { Suspense } from "react";
import { Scratchpad } from "@/components/battle/Scratchpad";

export const metadata = { title: "SCRATCHPAD" };
export default function Page() {
  return (
    <Suspense>
      <Scratchpad />
    </Suspense>
  );
}

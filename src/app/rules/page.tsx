import { Suspense } from "react";
import { RuleIndex } from "@/components/rules/RuleIndex";

export const metadata = { title: "RULES INDEX" };

export default function Rules() {
  return (
    <Suspense fallback={<p>loading rules…</p>}>
      <RuleIndex />
    </Suspense>
  );
}

import { Suspense } from "react";
import { RuleIndex } from "@/components/rules/RuleIndex";

export const metadata = { title: "RULES INDEX" };

export default function Rules() {
  return (
    <Suspense fallback={<p>LOADING RULES VAULT…</p>}>
      <RuleIndex />
    </Suspense>
  );
}

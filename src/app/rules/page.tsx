import { ModuleWindow } from "@/components/terminal/ModuleWindow";
import meta from "@/data/generated/meta.json";

export const metadata = { title: "RULES" };

export default function Rules() {
  return (
    <ModuleWindow title="Rules" milestone={2}>
      <p>The Rule Index and individual cards arrive in M2.</p>
      <p>
        RULES: {meta.ruleCount} | ITEMS: {meta.itemCount} | TOTAL: {meta.totalCount}
      </p>
    </ModuleWindow>
  );
}

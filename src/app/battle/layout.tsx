import type { ReactNode } from "react";
import "./battle.css";

export default function Battle({ children }: { children: ReactNode }) {
  return <div className="battle">{children}</div>;
}

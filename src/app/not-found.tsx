import Link from "next/link";
import { TuiPane } from "@/components/terminal/TuiPane";

export const metadata = { title: "ERR 404" };

export default function NotFound() {
  return (
    <TuiPane title="ERR 404 · page not found" page focused>
      <Link href="/">[1] return to intro</Link>
    </TuiPane>
  );
}

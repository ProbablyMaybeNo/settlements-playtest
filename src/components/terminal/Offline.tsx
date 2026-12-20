import Link from "next/link";
import { TuiPane } from "./TuiPane";
import styles from "./pane.module.css";

export function Offline({ map = false }: { map?: boolean }) {
  return (
    <div data-offline className={styles.center}>
      <TuiPane
        page
        focused
        number={map ? "⁵" : "⁴"}
        title={map ? "map" : "settlement"}
        right={<span className={styles.warning}>OFFLINE / COMING SOON</span>}
      >
        <p>
          {map
            ? "Explore the Companion App’s interactive hex campaign map."
            : "Manage your settlement between battles in the Companion App."}
        </p>
        <p>
          {map
            ? "Track territory and routes between settlements."
            : "Record injuries and sort the salvage your crew brings home."}
        </p>
        <p>
          {map
            ? "Choose where your crew will fight next."
            : "Spend supplies on equipment and settlement upgrades."}
        </p>
        <div className={styles.links}>
          <Link href="/">[0] menu</Link>
          <Link href="/battle">[1] battle</Link>
          <Link href="/rules">[2] rules</Link>
          <Link href="/roster">[3] roster</Link>
          <Link href="/testing">[6] testing</Link>
        </div>
      </TuiPane>
    </div>
  );
}

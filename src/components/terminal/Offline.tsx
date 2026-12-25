import Link from "next/link";
import { TuiPane } from "./TuiPane";
import styles from "./pane.module.css";

export function Offline({ map = false }: { map?: boolean }) {
  return (
    <div data-offline className={styles.center}>
      <TuiPane
        page
        focused
        number={map ? "⁶" : "⁵"}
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
          <Link href="/testing">[1] testing</Link>
          <Link href="/battle">[2] battle</Link>
          <Link href="/rules">[3] rules</Link>
          <Link href="/roster">[4] roster</Link>
        </div>
      </TuiPane>
    </div>
  );
}

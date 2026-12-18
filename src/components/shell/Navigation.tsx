import meta from "@/data/generated/meta.json";
import Link from "next/link";
import { modules, type Panel } from "./modules";
import styles from "./shell.module.css";

type Props = { active: string; open: (panel: Panel) => void };

export function TopBar({ active, open }: Props) {
  return (
    <header className={styles.header} data-print="hide">
      <div className={styles.top}>
        <Link href="/" className={styles.brand}>
          SETTLEMENTS
        </Link>
        <span className={styles.version}>TERMINAL v0.7-PLAYTEST</span>
        <span className={styles.vault}>VAULT @ {meta.vaultRev}</span>
        <button aria-haspopup="dialog" onClick={() => open("FEEDBACK")} className={styles.feedback}>
          [F9 FEEDBACK]
        </button>
        <button className={styles.keys} onClick={() => open("KEYS")}>
          [? KEYS]
        </button>
      </div>
      <div className={styles.path}>SYS://SETTLEMENTS/{active}</div>
    </header>
  );
}

export function Navigation({ active, open }: Props) {
  function item(module: (typeof modules)[number], index: number) {
    return (
      <Link
        key={module.path}
        href={module.path}
        aria-current={active === module.label ? "page" : undefined}
        className={styles.item}
      >
        <span className={styles.key}>
          <span aria-hidden="true" className={styles.marker} />
          <span aria-hidden="true" className={styles.bracket}>
            [
          </span>
          F{index + 1}
          <span aria-hidden="true" className={styles.bracket}>
            ]
          </span>
        </span>{" "}
        <span className={styles.full}>{module.label}</span>
        <span aria-hidden="true" className={styles.short}>
          {module.short}
        </span>
        {index >= 4 && (
          <span className={styles.off}>
            OFF<span>LINE</span>
          </span>
        )}
      </Link>
    );
  }

  return (
    <nav className={styles.nav} aria-label="Main modules" data-print="hide">
      <Link href="/" className={styles.logo}>
        SETTLEMENTS
      </Link>
      <div className={styles.play}>
        <div className={styles.caption}>PLAYTEST</div>
        {modules.slice(0, 4).map(item)}
      </div>
      <div className={styles.future}>
        <div className={styles.caption}>COMPANION (FUTURE)</div>
        {modules.slice(4).map((mod, i) => item(mod, i + 4))}
      </div>
      <button
        className={styles.more}
        aria-haspopup="dialog"
        data-selected={modules.slice(4).some((m) => m.label === active)}
        onClick={() => open("MORE")}
      >
        <span className={styles.key}>F7</span> MORE
      </button>
      <div className={styles.session}>
        <div className={styles.caption}>SESSION</div>
        <button aria-haspopup="dialog" onClick={() => open("FEEDBACK")} className={styles.item}>
          [F9] FEEDBACK
        </button>
        <button className={styles.item} onClick={() => open("KEYS")}>
          [?] KEYS
        </button>
      </div>
    </nav>
  );
}

export function MoreMenu({ open, close }: Pick<Props, "open"> & { close: () => void }) {
  return (
    <div className={styles.menu}>
      {modules.slice(4).map((mod, i) => (
        <Link key={mod.path} href={mod.path} onNavigate={close}>
          [F{i + 5}] {mod.label} (OFFLINE)
        </Link>
      ))}
      <button aria-haspopup="dialog" onClick={() => open("FEEDBACK")}>
        [F9] FEEDBACK
      </button>
      <button
        onClick={() => {
          close();
          window.print();
        }}
      >
        [P] PRINT THIS PAGE
      </button>
      <button onClick={() => open("KEYS")}>[?] KEYS</button>
    </div>
  );
}

export function KeysHelp() {
  const entries = modules.map((mod, i) => [
    `F${i + 1} / ${i + 1}`,
    mod.label + (i >= 4 ? " (OFFLINE)" : ""),
  ]);
  entries.push(
    ["F7 / 7", "MORE (PHONE / TABLET)"],
    ["F9 / 9", "FEEDBACK"],
    ["/", "SEARCH RULES"],
    ["P", "PRINT THIS PAGE"],
    ["?", "KEYS"],
    ["ESC", "CLOSE"],
  );
  return (
    <dl className={styles.help}>
      {entries.map(([key, label]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{label}</dd>
        </div>
      ))}
    </dl>
  );
}

"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Fragment, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Learn, RuleTabs } from "./Learn";
import { useGuide } from "../terminal/useGuide";
import meta from "@/data/generated/meta.json";
import { getCard, queryCards } from "@/lib/rules";
import type { Card } from "@/types/vault";
import { usePaneCommands } from "../shell/commands";
import { TuiPane } from "../terminal/TuiPane";
import { CardView } from "./CardView";
import styles from "./index.module.css";

const types = ["all", "rules", "items"] as const;
type Scope = (typeof types)[number];

function groupName(card: Card) {
  return card.kind === "rule" ? (card.bookSection ?? card.category) : card.category;
}

function subscribeSmallScreen(update: () => void) {
  const media = matchMedia("(max-width: 767px)");
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}

const modeKey = "settlements.rules.mode";

export function RuleIndex() {
  const path = usePathname();
  const params = useSearchParams();
  const [learn, setLearn] = useState(true);
  const lookup =
    path !== "/rules" || ["q", "type", "card", "stat", "cat"].some((key) => params.has(key));
  useLayoutEffect(() => {
    let preferred = true;
    try {
      preferred = localStorage.getItem(modeKey) !== "browse";
    } catch {
      /* memory only */
    }
    const mode = params.get("mode");
    if (mode === "learn" || mode === "browse") {
      try {
        localStorage.setItem(modeKey, mode);
      } catch {
        /* memory only */
      }
    }
    const next = !lookup && location.hash !== "#search-rules" && (mode ? mode === "learn" : preferred);
    queueMicrotask(() => setLearn(next));
  }, [lookup, params]);

  function choose(next: boolean, search = false) {
    try {
      localStorage.setItem(modeKey, next ? "learn" : "browse");
    } catch {
      /* memory only */
    }
    if (location.pathname + location.search + location.hash !== "/rules")
      history.pushState(null, "", "/rules");
    setLearn(next);
    if (search) requestAnimationFrame(() => document.getElementById("search-rules")?.focus());
  }

  return !lookup && learn ? <Learn choose={choose} /> : <Browse choose={choose} />;
}

function Browse({ choose }: { choose: (learn: boolean) => void }) {
  const guide = useGuide(
    "rules",
    "Filter by name, keyword or V2 id.",
  );
  const path = usePathname();
  const params = useSearchParams();
  const type = types.find((t) => t === params.get("type")) ?? "all";
  const q = params.get("q") ?? "";
  const cat = params.get("cat") ?? "";
  const stat = params.get("stat") ?? "";
  const direct = getCard(path.split("/")[2] ?? "");
  const [reader, focusReader] = useState(!!direct || !!params.get("card"));
  useLayoutEffect(() => {
    function restore() {
      focusReader(location.pathname.startsWith("/rules/"));
    }
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  const savedOffset = useRef<number | null>(null);
  const [last, setLast] = useState("");
  function back(searching = false) {
    history.pushState(null, "", "/rules" + suffix);
    focusReader(false);
    requestAnimationFrame(() => {
      const pane = list.current;
      if (!pane) return;
      if (savedOffset.current !== null) pane.scrollTop = savedOffset.current;
      savedOffset.current = null;
      (searching ? search.current : pane.querySelector<HTMLElement>('[aria-current="true"]'))?.focus({
        preventScroll: true,
      });
    });
  }
  const [collapsed, collapse] = useState<string[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const flag = useRef<HTMLButtonElement>(null);
  const groups = useMemo(() => {
    const groups = new Map<string, Card[]>();
    for (const item of queryCards({ q, type, cat, stat })) {
      const name = groupName(item);
      if (!groups.has(name)) groups.set(name, []);
      groups.get(name)!.push(item);
    }
    return [...groups];
  }, [q, type, cat, stat]);
  const visible = groups.flatMap(([name, items]) => (collapsed.includes(name) ? [] : items));
  const selected = direct?.id ?? params.get("card")?.toUpperCase() ?? last;
  const card =
    direct && !collapsed.includes(groupName(direct))
      ? direct
      : (visible.find((item) => item.id === selected) ?? visible[0]);
  const filters = new URLSearchParams(params);
  filters.delete("card");
  const suffix = filters.size ? "?" + filters : "";

  // Native typing can outrun the router. Never replace newer keystrokes with
  // a stale render while synchronizing history navigation and clear actions.
  useLayoutEffect(() => {
    const input = search.current!;
    const latest = new URLSearchParams(location.search).get("q") ?? "";
    if (q === latest && input.value !== q) input.value = q;
  }, [q, params]);

  useLayoutEffect(() => {
    if (location.hash === "#search-rules") search.current?.focus();
  }, []);

  useLayoutEffect(() => {
    const pane = list.current!;
    const row = pane.querySelector<HTMLElement>('[aria-current="true"]');
    if (!row) return;
    const bounds = pane.getBoundingClientRect();
    const rect = row.getBoundingClientRect();
    const top = bounds.top + (pane.querySelector("thead")?.offsetHeight ?? 0);
    if (rect.top < top) pane.scrollTop += rect.top - top;
    if (rect.bottom > bounds.bottom) pane.scrollTop += rect.bottom - bounds.bottom;
  }, [card, collapsed]);

  function filter(text: string, scope: Scope, typing = false) {
    try {
      localStorage.setItem(modeKey, "browse");
    } catch {
      /* memory only */
    }
    const next = new URLSearchParams();
    if (text) next.set("q", text);
    if (scope !== "all") next.set("type", scope);
    if (typing && cat) next.set("cat", cat);
    if (typing && stat) next.set("stat", stat);
    const href = "/rules" + (next.size ? "?" + next : "");
    if (typing && new URLSearchParams(location.search).has("q")) history.replaceState(null, "", href);
    else history.pushState(null, "", href);
    collapse([]);
    focusReader(false);
  }

  function move(step: number) {
    if (!visible.length) return;
    const index = (visible.indexOf(card) + step + visible.length) % visible.length;
    const next = visible[index];
    const query = new URLSearchParams(filters);
    query.set("card", next.id);
    history.replaceState(null, "", "/rules?" + query);
    list.current
      ?.querySelector<HTMLElement>(`[data-result="${next.id}"]`)
      ?.focus({ preventScroll: true });
    focusReader(false);
  }
  function cycle(step: number) {
    filter(q, types[(types.indexOf(type) + step + types.length) % types.length]);
  }
  function open(item: Card) {
    savedOffset.current = list.current?.scrollTop ?? 0;
    setLast(item.id);
    const href = "/rules/" + item.id + suffix;
    if (location.pathname + location.search !== href) history.pushState(null, "", href);
    focusReader(true);
  }
  usePaneCommands({
    "/": () => {
      if (reader && matchMedia("(max-width:767px)").matches) back(true);
      else search.current?.focus();
    },
    arrowdown: () => move(1),
    j: () => move(1),
    arrowup: () => move(-1),
    k: () => move(-1),
    "[": () => cycle(-1),
    "]": () => cycle(1),
    arrowleft: () => cycle(-1),
    arrowright: () => cycle(1),
    enter: () => card && open(card),
    g: () => {
      focusReader(true);
      flag.current?.click();
    },
    escape: () => {
      if (document.querySelector("aside")) return;
      if (reader && matchMedia("(max-width:767px)").matches) back();
      else if (q) filter("", type);
    },
  });

  const detail = !!card && (!!direct || reader);
  const smallScreen = useSyncExternalStore(
    subscribeSmallScreen,
    () => matchMedia("(max-width: 767px)").matches,
    () => false,
  );
  return (
    <div className={styles.split} data-detail={detail}>
      <TuiPane
        page={!(detail && smallScreen)}
        title="rules"
        number="³"
        focused={!reader}
        bodyRef={list}
        className={styles.index}
        onFocus={() => focusReader(false)}
        onPointerDown={() => focusReader(false)}
        left={
          <>
            <RuleTabs learn={false} choose={choose} />
            <div className={styles.tools}>
              <label className={styles.filter}>
                /
                <input
                  ref={search}
                  id="search-rules"
                  aria-label="Search rules and items"
                  type="search"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="filter"
                  defaultValue={q}
                  onChange={(event) => filter(event.target.value, type, true)}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") {
                      event.preventDefault();
                      if (event.currentTarget.value) filter("", type, true);
                      else search.current?.blur();
                    } else if (event.key === "Enter" && card) open(card);
                    else if (event.key === "ArrowDown" && card) {
                      event.preventDefault();
                      list.current?.querySelector<HTMLElement>('[aria-current="true"]')?.focus();
                    }
                  }}
                />
              </label>
              <div className={styles.scope} role="group" aria-label="Card type">
                &lt;
                {types.map((scope, i) => (
                  <Fragment key={scope}>
                    {i > 0 && "|"}
                    <button aria-pressed={scope === type} onClick={() => filter(q, scope)}>
                      {scope}
                    </button>
                  </Fragment>
                ))}
                &gt;
              </div>
            </div>
          </>
        }
        right={guide.button}
        footer={
          <div role="status" className="tui-num">
            {(cat || stat) && (
              <button onClick={() => filter(q, type)}>
                [{cat} {stat} ×]{" "}
              </button>
            )}
            <Link href="/battle/cheat-sheet">[sheet]</Link> {visible.length}/{meta.totalCount} shown
          </div>
        }
      >
        {guide.strip}
        <table className={`tui-table ${styles.table}`} aria-label="Rule and item index">
          <thead>
            <tr>
              <th>id</th>
              <th>title</th>
              <th>kind</th>
              <th>cat</th>
            </tr>
          </thead>
          {groups.map(([name, items], i) => {
            const closed = collapsed.includes(name);
            return (
              <tbody key={name}>
                <tr>
                  <td colSpan={3}>
                    <button
                      className={styles.group}
                      aria-expanded={!closed}
                      onClick={() =>
                        collapse(closed ? collapsed.filter((g) => g !== name) : [...collapsed, name])
                      }
                    >
                      <span className="tui-tree-glyph">{i === groups.length - 1 ? "└─" : "├─"}</span>
                      {closed ? "[+]" : "[-]"} {name} ({items.length})
                    </button>
                  </td>
                </tr>
                {!closed &&
                  items.map((item) => (
                    <tr key={item.id} data-selected={item === card} className={styles.row}>
                      <td>
                        <span className="tui-tree-glyph">{item === card ? "▸" : "│"}</span>
                        {item.id}
                      </td>
                      <td>
                        <Link
                          href={`/rules/${item.id}${suffix}`}
                          prefetch={false}
                          data-result={item.id}
                          aria-label={item.id + " " + item.name}
                          title={item.name}
                          aria-current={item === card ? "true" : undefined}
                          onNavigate={(event) => {
                            event.preventDefault();
                            open(item);
                          }}
                        >
                          {item.name}
                        </Link>
                      </td>
                      <td>{item.kind}</td>
                      <td title={item.category}>{item.category}</td>
                    </tr>
                  ))}
              </tbody>
            );
          })}
        </table>
        {!groups.length && (
          <div className={styles.empty}>
            No match for “{q}”{" "}
            <button onClick={() => filter("", "all")}>[show all {meta.totalCount}]</button>
          </div>
        )}
      </TuiPane>
      {card ? (
        <CardView
          key={card.id}
          card={card}
          suffix={suffix}
          detail={detail}
          focused={reader}
          onFocus={() => focusReader(true)}
          back={() => back()}
          flagRef={flag}
        />
      ) : (
        <div className={styles.empty}>No card selected.</div>
      )}
    </div>
  );
}

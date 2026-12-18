"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import meta from "@/data/generated/meta.json";
import { itemKinds, queryCards, ruleChapters, sections, stats, type Filters } from "@/lib/rules";
import { Badges, CardView } from "./CardView";
import styles from "./index.module.css";

const counts = { all: meta.totalCount, rules: meta.ruleCount, items: meta.itemCount };
const ruleSections = sections.map((title) => ({
  title,
  count: queryCards({ type: "rules", cat: title }).length,
}));
const types = ["all", "rules", "items"] as const;
type State = Filters & { card?: string };

function readFilters(params: Pick<URLSearchParams, "get">) {
  const type = types.find((t) => t === params.get("type")) ?? "all";
  const q = params.get("q") ?? "";
  const cat = params.get("cat") ?? "";
  const stat = params.get("stat") ?? "";
  return { type, q, cat, stat };
}

function serialize({ q, type, cat, stat, card }: State) {
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (type && type !== "all") params.set("type", type);
  if (cat) params.set("cat", cat);
  if (stat) params.set("stat", stat);
  if (card) params.set("card", card);
  return params.size ? "?" + params : "";
}

function move(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
  const links = [...event.currentTarget.querySelectorAll<HTMLElement>("[data-result]")];
  const index = links.indexOf(document.activeElement as HTMLElement);
  const next = links[index + (event.key === "ArrowDown" ? 1 : -1)];
  if (next) {
    event.preventDefault();
    next.focus();
  }
}

export function RuleIndex() {
  const params = useSearchParams();
  const { type, q, cat, stat } = readFilters(params);
  const selected = params.get("card")?.toUpperCase();
  const results = useMemo(() => queryCards({ q, type, cat, stat }), [q, type, cat, stat]);
  const card = results.find((c) => c.id === selected) ?? results[0];
  const suffix = serialize({ q, type, cat, stat, card: selected });
  const [draft, setDraft] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const delay = useRef<number>(undefined);
  const list = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (location.hash === "#search-rules") input.current?.focus();
    function restore() {
      window.clearTimeout(delay.current);
      setDraft(null);
    }
    window.addEventListener("popstate", restore);
    return () => {
      window.removeEventListener("popstate", restore);
      window.clearTimeout(delay.current);
    };
  }, []);

  useEffect(() => {
    const pane = list.current;
    if (!pane || !matchMedia("(min-width: 1024px)").matches) return;
    const row = pane.querySelector<HTMLElement>('[aria-current="true"]');
    if (!row) return;
    const bounds = pane.getBoundingClientRect();
    const rect = row.getBoundingClientRect();
    if (rect.top < bounds.top) pane.scrollTop += rect.top - bounds.top;
    if (rect.bottom > bounds.bottom) pane.scrollTop += rect.bottom - bounds.bottom;
  }, [card]);

  function update(change: State, replace = false) {
    window.clearTimeout(delay.current);
    setDraft(null);
    const live = new URLSearchParams(location.search);
    const liveType = types.find((t) => t === live.get("type")) ?? "all";
    const next = serialize({
      type: liveType,
      cat: live.get("cat") ?? "",
      stat: live.get("stat") ?? "",
      q: draft ?? live.get("q") ?? "",
      ...change,
    });
    if (next === location.search) return;
    const href = "/rules" + next;
    if (replace) history.replaceState(null, "", href);
    else history.pushState(null, "", href);
  }

  function category(title: string, count: number, group: State["type"]) {
    const active = cat === title && group === type;
    return (
      <button
        key={title}
        aria-pressed={active}
        onClick={() => update({ type: group, cat: active ? "" : title, stat: "" })}
      >
        <span>{title}</span> <span>{count}</span>
      </button>
    );
  }

  const value = draft ?? q;
  return (
    <div className={styles.index}>
      <div className={styles.controls} data-print="hide">
        <div className={styles.heading}>
          <h1 tabIndex={-1}>RULES INDEX</h1>
          <span role="status" aria-live="polite">
            {results.length} {results.length === 1 ? "CARD" : "CARDS"}
          </span>
        </div>
        <div className={styles.commands}>
          <div className={styles.prompt}>
            <label htmlFor="search-rules">
              <span aria-hidden="true">&gt; SEARCH_RULES:</span>
              <span className={styles.hidden}>Search rules and items</span>
            </label>
            <input
              ref={input}
              id="search-rules"
              type="search"
              value={value}
              placeholder="█"
              autoComplete="off"
              spellCheck={false}
              onChange={(event) => {
                const text = event.target.value;
                setDraft(text);
                window.clearTimeout(delay.current);
                delay.current = window.setTimeout(() => update({ q: text }, !!new URLSearchParams(location.search).get("q")), 150);
              }}
              onKeyDown={(event) => {
                if (event.key !== "Escape") return;
                event.preventDefault();
                if (value) update({ q: "" });
                else input.current?.blur();
              }}
            />
            {value && (
              <button
                aria-label="Clear search"
                onClick={() => {
                  update({ q: "" });
                  input.current?.focus();
                }}
              >
                [×]
              </button>
            )}
          </div>
          <div className={styles.types} role="group" aria-label="Card type">
            {types.map((t) => (
              <button
                key={t}
                aria-pressed={type === t}
                onClick={() => update({ type: t, cat: "", stat: "" })}
              >
                [ {t.toUpperCase()} {counts[t]} ]
              </button>
            ))}
          </div>
        </div>
        {(type !== "all" || cat || stat) && (
          <div className={styles.active}>
            {type !== "all" && (
              <button onClick={() => update({ type: "all", cat: "", stat: "" })}>
                [{type.toUpperCase()} ×]
              </button>
            )}
            {cat && (
              <button onClick={() => update({ cat: "", stat: "" })}>[{cat.toUpperCase()} ×]</button>
            )}
            {stat && <button onClick={() => update({ stat: "" })}>[{stat} ×]</button>}
            <button onClick={() => update({ type: "all", cat: "", stat: "", q: "" })}>[ CLEAR ]</button>
          </div>
        )}
      </div>
      <div className={styles.panes}>
        <div className={styles.filters} data-print="hide">
          <h2>CHAPTERS</h2>
          <div className={styles.categories} role="group" aria-label="Categories">
            <div className={type === "items" ? styles.desktop : styles.group}>
              <div className={styles.divider}>BOOK ORDER</div>
              {ruleChapters.map(({ title, ids }) =>
                category(title, ids.length, type === "rules" ? "rules" : "all"),
              )}
              <div className={styles.divider}>── SECTIONS ──</div>
              {ruleSections.map(({ title, count }) => category(title, count, "rules"))}
            </div>
            <div className={type === "rules" ? styles.desktop : styles.group}>
              <div className={styles.divider}>── ITEMS ──</div>
              {itemKinds.map(({ title, ids }) => category(title, ids.length, "items"))}
            </div>
          </div>
          {type === "items" && cat === "Skill" && (
            <div className={styles.stats} role="group" aria-label="Skill stat">
              {stats.map((s) => (
                <button
                  key={s}
                  aria-pressed={stat === s}
                  onClick={() => update({ stat: stat === s ? "" : s })}
                >
                  [{s}]
                </button>
              ))}
            </div>
          )}
        </div>
        <div className={styles.results} onKeyDown={move}>
          <h2>RESULTS</h2>
          <div className={styles.list} ref={list}>
            {results.map((item) => (
              <div key={item.id} className={styles.row}>
                <Link
                  prefetch={false}
                  data-result=""
                  aria-current={item === card ? "true" : undefined}
                  href={`/rules/${item.id}${suffix}`}
                  onNavigate={(event) => {
                    if (matchMedia("(min-width: 1024px)").matches) {
                      event.preventDefault();
                      update({ card: item.id });
                    }
                  }}
                >
                  <span className={styles.identifier}>{item.id}</span>
                  <span className={styles.name}>{item.name}</span>
                  <Badges card={item} />
                </Link>
                <Link
                  prefetch={false}
                  className={styles.direct}
                  aria-label={`Open full card ${item.id}`}
                  href={`/rules/${item.id}${suffix}`}
                >
                  ↗
                </Link>
              </div>
            ))}
            {!results.length && (
              <div className={styles.empty}>
                <p>NO MATCH FOR &quot;{q}&quot;</p>
                <button onClick={() => update({ q: "" })}>[ CLEAR SEARCH ]</button>
                <button onClick={() => update({ type: "all", cat: "", stat: "", q: "" })}>
                  [ SHOW ALL {meta.totalCount} ]
                </button>
              </div>
            )}
          </div>
        </div>
        {card && (
          <div className={styles.preview}>
            <h2>CARD</h2>
            <div className={styles.reader} key={card.id}>
              <CardView card={card} suffix={suffix} preview />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

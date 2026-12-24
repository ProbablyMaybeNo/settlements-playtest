import Fuse from "fuse.js";
import data from "../data/generated/cards.json";
import glossary from "../data/generated/glossary.json";
import order from "../data/generated/order.json";
import type { Card, Chapter, GlossaryEntry } from "../types/vault";

export const cards = [...(data as Card[])].sort((a, b) => a.order - b.order);
export const chapters = order as Chapter[];
export const terms = new Map<string, GlossaryEntry>(
  (glossary as GlossaryEntry[]).map((entry) => [entry.term, entry]),
);
const byId = new Map<string, Card>(cards.map((card) => [card.id, card]));

export function getCard(id: string) {
  return byId.get(id.trim().toUpperCase());
}

// V2-015 “Five stats” and the characteristic cards V2-457 through V2-461.
const fighterProfile = getCard("V2-015")!;
for (const term of ["Stat", "Stats"]) {
  if (terms.has(term)) continue;
  terms.set(term, {
    term,
    id: fighterProfile.id,
    name: fighterProfile.name,
    kind: "characteristic",
    def: "A fighter has five Stats. Stats range from 0 to +6. STR — Strength: ordinary melee, force and carrying. DEX — Dexterity: shooting and precise work. AGI — Agility: movement tests and Agile melee attacks. INT — Intelligence: technical work, hacking and medicine. NRV — Nerve: morale and leadership.",
  });
}

export function neighbors(card: Card) {
  const index = cards.indexOf(getCard(card.id)!);
  return { previous: cards[index - 1], next: cards[index + 1] };
}

export const sections = [
  ...new Set(
    cards
      .filter((c) => c.kind === "rule")
      .sort((a, b) => Number(a.bookChapter) - Number(b.bookChapter))
      .map((c) => c.bookSection)
      .filter((s): s is string => !!s),
  ),
];
export const itemKinds = chapters.filter((group) => getCard(group.ids[0])?.kind === "item");
export const ruleChapters = chapters.filter((group) => getCard(group.ids[0])?.kind === "rule");
export const stats = ["STR", "DEX", "AGI", "INT", "NRV"];

export type Filters = {
  q?: string;
  type?: "all" | "rules" | "items";
  cat?: string;
  stat?: string;
};

let index: Fuse<Card> | undefined;

function matches(query: string) {
  const key = query.toUpperCase();
  // Numeric IDs are identifiers. Fuzzy substitutions here obscure a short prefix.
  if (/^V2-\d*$/u.test(key)) return cards.filter((c) => c.id.startsWith(key));
  index ??= new Fuse(cards, {
    keys: [
      "id",
      { name: "name", weight: 4 },
      "summary",
      "ruleText",
      "category",
      "cardKind",
      "bookSection",
    ],
    threshold: 0.3,
    ignoreLocation: true,
    ignoreFieldNorm: true,
  });
  function rank(card: Card) {
    const name = card.name.toUpperCase();
    return name === key ? 0 : name.startsWith(key) ? 1 : name.includes(key) ? 2 : 3;
  }
  return index
    .search(query)
    .map(({ item }) => item)
    .sort((a, b) => rank(a) - rank(b));
}

export function queryCards({ q = "", type = "all", cat, stat }: Filters = {}) {
  const chapter = ruleChapters.find((group) => group.title === cat);
  return (q.trim() ? matches(q.trim()) : cards).filter((card) => {
    if (type === "rules" && card.kind !== "rule") return false;
    if (type === "items" && card.kind !== "item") return false;
    if (stat && (card.cardKind !== "Skill" || card.category !== `Skills · ${stat}`)) return false;
    if (!cat) return true;
    if (chapter) return chapter.ids.includes(card.id);
    return type === "items" ? card.cardKind === cat : card.bookSection === cat || card.category === cat;
  });
}

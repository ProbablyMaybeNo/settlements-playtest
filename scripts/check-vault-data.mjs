import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (name) =>
  JSON.parse(readFileSync(new URL(`../src/data/generated/${name}.json`, import.meta.url), "utf8"));
const cards = read("cards");
const glossary = read("glossary");
const order = read("order");
const meta = read("meta");
const rules = cards.filter((c) => c.kind === "rule").length;
const items = cards.filter((c) => c.kind === "item").length;
const total = cards.length;
assert.deepEqual([rules, items, total], [81, 200, 281]);
assert.deepEqual([meta.ruleCount, meta.itemCount, meta.totalCount], [rules, items, total]);
console.log(`rules: ${rules} | items: ${items} | total: ${total}`);

const ids = new Set(cards.map((c) => c.id));
const required = ["V2-587", "V2-588", "V2-589", "V2-590", "V2-591"];
for (const id of required) assert(ids.has(id), `Missing ${id}`);
const alternate = cards.find((c) => c.id === "V2-591");
assert.equal(alternate.status, "Deferred");
assert.equal(alternate.publication, "Deferred");
console.log(`present: ${required.join(", ")} (Deferred)`);
assert.equal(total - ids.size, 0, "Duplicate IDs");
console.log("duplicate IDs: 0");

const output = JSON.stringify({ cards, glossary, order, meta });
assert.doesNotMatch(
  output,
  /review_notes|review_status|##\s*(Review notes|Source|Open items)|<!--|%%/i,
  "Private material in snapshot",
);
console.log("private notes (review_notes, ## Review notes, ## Source, ## Open items): 0");
for (const card of cards) {
  assert(card.ruleHtml && card.ruleText, `Missing content: ${card.id}`);
  assert.doesNotMatch(card.ruleHtml + card.ruleText, /\^[a-z0-9-]+/i, `Block ID in ${card.id}`);
  for (const [, id] of card.ruleHtml.matchAll(/href="\/rules\/([^"]+)"/g)) assert(ids.has(id), id);
  for (const link of card.related) assert(ids.has(link.id), link.id);
  if (card.catalogueId) assert(ids.has(card.catalogueId), card.catalogueId);
}
console.log("raw block IDs: 0");
assert.doesNotMatch(output, /Archive\/|\[\[|\]\]/i, "Unresolved wikilinks");
console.log("raw wikilinks or Archive/ paths: 0");

assert(glossary.length && order.length, "Empty glossary or book order");
for (const entry of glossary) assert(ids.has(entry.id) && entry.term && entry.def, entry.term);
assert.deepEqual(
  order.flatMap((ch) => ch.ids),
  cards.map((c) => c.id),
  "Book order mismatch",
);
console.log(`glossary: ${glossary.length} terms | order: ${order.length} groups`);

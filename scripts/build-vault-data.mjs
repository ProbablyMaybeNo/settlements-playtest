import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import yaml from "js-yaml";
import { clean, linkParts, plain, profileRows, renderer } from "./vault-markdown.mjs";

const vault =
  process.env.VAULT_PATH ||
  "/workspace/repos/obsidian-vault/Settlements/Rules System/Master Rules System";
const output = new URL("../src/data/generated/", import.meta.url);
const read = (...parts) => readFileSync(join(vault, ...parts), "utf8").replaceAll("\r\n", "\n");

function parseCard(file, kind) {
  const [, front, body] = read(file).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/) ?? [];
  assert(front, `Missing frontmatter in ${file}`);
  const fm = yaml.load(front);
  const id = fm.rule_id;
  assert(/^V2-\d+$/.test(id), `Missing ID in ${file}`);

  // Allowlist player-facing sections and fields. Never serialize the YAML object.
  const sections = new Map(
    clean(body)
      .split(/^## /m)
      .slice(1)
      .map((section) => {
        const [title, ...lines] = section.split("\n");
        return [title.trim(), lines.join("\n").trim()];
      }),
  );
  // The twelve draft weapons in c345815 have intentionally empty rule sections.
  let text = sections.get("Rule text");
  if (text === "" && fm.card_kind === "Weapon" && /^V2-(59[2-9]|60[0-3])$/.test(id))
    text = "Rule text pending.";
  assert(text, `Missing rule text for ${id}`);
  const refs = sections.get("Conditions referenced");
  const source = refs ? `${text}\n\n### Conditions referenced\n\n${refs}` : text;
  const profile = kind === "item" ? profileRows(text) : [];
  const card = {
    id,
    name: fm.rule_name,
    kind,
    entryType: fm.card_kind ?? fm.entry_type,
    cardKind: fm.card_kind ?? null,
    category: fm.category,
    bookSection: fm.book_section ?? null,
    bookSubsection: fm.book_subsection ?? null,
    bookChapter: fm.book_chapter ?? null,
    summary: plain(fm.summary ?? sections.get("Summary")),
    status: fm.status,
    publication: fm.publication,
    priceStatus: fm.price_status ?? null,
    profile,
    catalogueId: fm.catalogue_id ?? null,
  };
  const related = [...(fm.related_rules ?? [])];
  if (fm.alternate_to) related.push(fm.alternate_to);
  return { card, source, related };
}

function loadCards() {
  const cards = new Map();
  for (const [dir, kind] of [
    ["Rule Cards", "rule"],
    ["Item Cards", "item"],
  ]) {
    const paths = readdirSync(join(vault, dir), { recursive: true })
      .filter((path) => path.endsWith(".md"))
      .sort();
    for (const path of paths) {
      const entry = parseCard(join(dir, path), kind);
      const { id } = entry.card;
      assert(!cards.has(id), `Duplicate card ${id}`);
      cards.set(id, entry);
    }
  }
  return cards;
}

function bookOrder(cards) {
  const chapters = [];
  const remaining = new Set(cards.keys());
  const embeds = read("Master Rules System.md").matchAll(/!\[\[[^\]]*Rulebook Sections\/([^\]#|]+)/g);
  for (const [, name] of embeds) {
    assert(!name.includes("/"), "Expected a rulebook section filename");
    const section = read("Rulebook Sections", `${name}.md`);
    const title = section.match(/^# (.+)$/m)[1].trim();
    const ids = [...section.matchAll(/!\[\[[^\]]*?(V2-\d+)/g)].map((m) => m[1]);
    for (const id of ids) assert(remaining.delete(id), `Invalid or repeated embed ${id}`);
    chapters.push({ title, ids });
  }
  assert(chapters.length, "No rulebook sections found");
  // Keep unplaced rules (including the deferred alternate) and items discoverable.
  const groups = new Map();
  for (const id of remaining) {
    const title = cards.get(id).card.cardKind ?? "Catalogues and reference";
    if (!groups.has(title)) groups.set(title, []);
    groups.get(title).push(id);
  }
  for (const [title, ids] of groups) chapters.push({ title, ids });
  return chapters;
}

function buildGlossary(cards) {
  const glossary = new Map();
  const conditions = new Map();
  for (const { card } of cards.values()) {
    const { id, name, cardKind, profile, summary } = card;
    if (!["Stat", "Weapon keyword"].includes(cardKind)) continue;
    const field = (key) => profile.find((row) => row.field === key)?.value;
    const term = cardKind === "Stat" ? field("Characteristic") : name;
    const rule = field("Rule") ?? field("Meaning");
    const def = rule && !/^See\b/.test(rule) ? rule : summary;
    const entry = { term, def, id, name, kind: cardKind === "Stat" ? "characteristic" : "keyword" };
    glossary.set(term, entry);
    if (term.endsWith(" X")) {
      const alias = term.slice(0, -2);
      glossary.set(alias, { ...entry, term: alias });
    }
  }

  for (const block of read("Conditions Reference.md").split(/^## /m).slice(1)) {
    const terms = block.split("\n")[0].split(" / ");
    for (const [, id, anchor, slug] of block.matchAll(
      /\[\[[^\]]*?(V2-\d+)[^\]]*\]\]\s*\^(condition-([a-z0-9-]+))/g,
    )) {
      const { name, summary } = cards.get(id).card;
      const term =
        terms.find((t) => t.toLowerCase().replaceAll(" ", "-") === slug) ??
        slug.replaceAll("-", " ").replace(/^./, (c) => c.toUpperCase());
      const entry = { term, def: summary, id, name, kind: "condition" };
      conditions.set(anchor, entry);
      // The reader resolves explicit links for these markers but doesn't auto-chip them.
      if (!["Activated", "Reacted"].includes(term)) glossary.set(term, entry);
    }
  }
  return { glossary, conditions };
}

const cards = loadCards();
const order = bookOrder(cards);
const { glossary, conditions } = buildGlossary(cards);
const render = renderer(cards, conditions, glossary);
const data = order
  .flatMap((chapter) => chapter.ids)
  .map((id, index) => {
    const { card, source, related } = cards.get(id);
    const links = new Map();
    for (const ref of related) {
      const { id: target, label } = linkParts(ref.replace(/^\[\[|\]\]$/g, ""));
      if (cards.has(target)) links.set(target, label === target ? cards.get(target).card.name : label);
    }
    return {
      ...card,
      ...render(source, id),
      related: [...links].map(([id, label]) => ({ id, label })),
      order: index,
    };
  });

// Use the source commit time so rebuilding the same revision is reproducible.
const [vaultRev, date] = execFileSync("git", ["-C", vault, "log", "-1", "--format=%h %cI"], {
  encoding: "utf8",
})
  .trim()
  .split(" ");
const ruleCount = data.filter((c) => c.kind === "rule").length;
const meta = {
  ruleCount,
  itemCount: data.length - ruleCount,
  totalCount: data.length,
  vaultRev,
  generatedAt: new Date(date).toISOString(),
};
mkdirSync(output, { recursive: true });
for (const [key, value] of Object.entries({
  cards: data,
  glossary: [...glossary.values()],
  order,
  meta,
})) {
  writeFileSync(new URL(`${key}.json`, output), JSON.stringify(value, null, 2) + "\n");
}
console.log(`Vault ${vaultRev}: ${data.length} cards, ${glossary.size} terms, ${order.length} groups`);

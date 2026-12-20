import { describe, expect, it } from "vitest";
import cards from "../../src/data/generated/cards.json";
import glossary from "../../src/data/generated/glossary.json";
import order from "../../src/data/generated/order.json";
import meta from "../../src/data/generated/meta.json";
import { clean, renderer } from "../../scripts/vault-markdown.mjs";

const byId = new Map(cards.map((card) => [card.id, card]));

describe("committed vault", () => {
  it("contains the complete snapshot including the deferred alternate", () => {
    expect(cards).toHaveLength(meta.totalCount);
    expect(cards.filter((c) => c.kind === "rule")).toHaveLength(meta.ruleCount);
    expect(cards.filter((c) => c.kind === "item")).toHaveLength(meta.itemCount);
    expect(meta).toMatchObject({ ruleCount: 80, itemCount: 224, totalCount: 304 });
    expect(byId.size).toBe(cards.length);
    for (let n = 587; n <= 591; n++) expect(byId.has(`V2-${n}`)).toBe(true);
    expect(byId.get("V2-591")).toMatchObject({ status: "Deferred", publication: "Deferred" });
    expect(byId.get("V2-555")?.status).toBe("Drafted");
    for (const id of ["V2-552", "V2-553"]) expect(byId.get(id)?.bookChapter).toBeNull();
    expect(byId.get("V2-554")?.ruleText).toBeTruthy();
  });

  it("ships only player-facing fields and rendered references", () => {
    const json = JSON.stringify({ cards, glossary, order, meta });
    expect(json).not.toMatch(
      /review_notes|review_status|## (Source|Review notes|Open items)|<!--|Archive\/|\[\[|\]\]|\^[a-z0-9-]+/i,
    );
    expect(byId.get("V2-591")?.ruleText).not.toContain("Default, unresolved");
    expect(cards.filter((c) => c.ruleHtml.includes("Conditions referenced"))).toHaveLength(16);
    for (const card of cards) {
      expect(card.ruleText).not.toMatch(/<\/?[a-z]+[ >]/i);
      for (const [, id] of card.ruleHtml.matchAll(/href="\/rules\/([^"]+)"/g))
        expect(byId.has(id)).toBe(true);
    }
  });

  it("keeps book order, profiles and the glossary linked to the right owners", () => {
    expect(order[0].ids[0]).toBe("V2-002");
    expect(order.flatMap((group) => group.ids)).toEqual(cards.map((c) => c.id));
    expect(cards.filter((c) => c.profile.length)).toHaveLength(194);
    expect(byId.get("V2-570")?.profile).toContainEqual({ field: "Damage", value: "6" });
    expect(byId.get("V2-486")?.ruleHtml).toContain('href="/rules/V2-570">Claymore</a>');
    expect(new Set(glossary.filter((g) => g.kind === "keyword").map((g) => g.id)).size).toBe(30);
    expect(glossary.filter((g) => g.kind === "characteristic")).toHaveLength(8);
    expect(glossary.filter((g) => g.kind === "condition")).toHaveLength(32);
  });
});

describe("Markdown conversion", () => {
  const render = renderer(
    byId,
    new Map([["condition-down", { id: "V2-122" }]]),
    new Map(glossary.map((entry) => [entry.term, entry])),
  );

  it("strips anchors and comments and resolves condition, archive and aliased links", () => {
    const text = clean(
      "A ^inline-id\n^block-id\n<!-- private -->\n[[Archive/V2-017 - Old|Old]] [[Conditions Reference#^condition-down|Down]] [[V2-017|Tests]]",
    );
    const { ruleHtml, ruleText } = render(text, "V2-001");
    expect(ruleText).toBe("A Old Down Tests");
    expect(ruleHtml).toContain('Old <a href="/rules/V2-122">Down</a> <a href="/rules/V2-017">Tests</a>');
  });

  it("chips up to three distinct whole terms per paragraph, outside links, headings and code", () => {
    const { ruleHtml } = render(
      "### Pinned\n\n[[V2-122|Down]] `Stress` down Downed Heavy **Heavy** Down Pinned Stress\n\nStress",
      "V2-001",
    );
    expect([...ruleHtml.matchAll(/data-term="([^"]+)"/g)].map((m) => m[1])).toEqual([
      "Heavy",
      "Down",
      "Pinned",
      "Stress",
    ]);
    expect(ruleHtml).toContain("<h3>Pinned</h3>");
    expect(ruleHtml).toContain('href="/rules/V2-122">Down</a>');
  });
});

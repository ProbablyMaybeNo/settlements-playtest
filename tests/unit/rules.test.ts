import { describe, expect, it } from "vitest";
import meta from "../../src/data/generated/meta.json";
import { cards, getCard, neighbors, queryCards, terms } from "../../src/lib/rules";
import { annotateHtml } from "../../src/components/inspect/annotate";

describe("rule index", () => {
  it("keeps all cards in outline order, including the deferred alternate", () => {
    expect(queryCards()).toHaveLength(meta.totalCount);
    expect(queryCards({ type: "rules" })).toHaveLength(meta.ruleCount);
    expect(queryCards({ type: "items" })).toHaveLength(meta.itemCount);
    expect(getCard("v2-591")).toMatchObject({ status: "Deferred", publication: "Deferred" });
    expect(getCard("bad")).toBeUndefined();
    expect(neighbors(cards[0])).toEqual({ previous: undefined, next: cards[1] });
    expect(neighbors(cards[meta.totalCount - 1]).previous).toEqual(cards[meta.totalCount - 2]);
  });

  it("prioritizes IDs and titles, with fuzzy matches for prose", () => {
    for (const q of ["V2-139", "v2-570"]) expect(queryCards({ q })[0].id).toBe(q.toUpperCase());
    expect(queryCards({ q: "v2-57" }).every((c) => c.id.startsWith("V2-57"))).toBe(true);
    expect(queryCards({ q: "stress" })[0].id).toBe("V2-139");
    expect(queryCards({ q: "claymre" }).map((c) => c.id)).toContain("V2-570");
  });

  it("intersects query, type, outline group, section, item kind and skill stat", () => {
    expect(queryCards({ type: "rules", cat: "Gameplay rules" })).toHaveLength(54);
    expect(queryCards({ q: "stress", type: "rules", cat: "Fighting Battles" })[0].id).toBe("V2-139");
    expect(queryCards({ q: "V2-570", type: "rules" })).toHaveLength(0);
    expect(queryCards({ type: "items", cat: "Weapon" })).toHaveLength(43);
    const skills = queryCards({ type: "items", cat: "Skill", stat: "DEX" });
    expect(skills).toContain(getCard("v2-316"));
    expect(skills.every((c) => c.category === "Skills · DEX")).toBe(true);
  });

  it("annotates whole case-sensitive terms once per block with a shared limit across markup", () => {
    expect(terms.size).toBe(72);
    expect(terms.get("Stress")?.id).toBe("V2-139");
    const seen: string[] = [];
    annotateHtml(
      `<h3>Stress</h3><p><a href="/rules/V2-139">Stress</a> down Downed
      <button data-term="Heavy">Heavy</button> <strong>Heavy Down</strong> Pinned Stress</p>
      <p>Stress Stress</p><table><tr><td>Down</td><td>Down</td></tr></table>`,
      (entry) => seen.push(entry.term),
    );
    expect(seen).toEqual(["Heavy", "Down", "Pinned", "Stress", "Down", "Down"]);
  });
});

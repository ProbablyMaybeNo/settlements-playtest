import { createElement, type ReactNode } from "react";
import { parseDocument } from "htmlparser2";
import { terms } from "../../lib/rules";
import type { GlossaryEntry } from "../../types/vault";

const names = [...terms.keys()]
  .sort((a, b) => b.length - a.length)
  .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const pattern = new RegExp(`(?<![\\w/-])(${names.join("|")})(?![\\w-])`, "g");
type Chip = (entry: GlossaryEntry, key: number, inline?: boolean) => ReactNode;

export function annotateText(text: string, chip: Chip, used = new Set<string>(), owner?: string, inline = false) {
  return text.split(pattern).map((part, index) => {
    const entry = index % 2 ? terms.get(part) : undefined;
    if (!entry || entry.id === owner || used.size >= 3 || used.has(part)) return part;
    used.add(part);
    return chip(entry, index, inline);
  });
}

type Nodes = ReturnType<typeof parseDocument>["children"];

// Only links surrounded by other text qualify for the inline sentence treatment.
function hasSurroundingText(nodes: Nodes): boolean {
  return nodes.some((node) => {
    if (node.type === "text") return /[\p{L}\p{N}]/u.test(node.data);
    if (node.type !== "tag" || ["a", "button", "ul", "ol"].includes(node.name)) return false;
    return hasSurroundingText(node.children);
  });
}
const allowed = new Set(
  "p h1 h2 h3 h4 h5 h6 strong em code a ul ol li table thead tbody tr th td br".split(" "),
);

// The generator marks some terms with buttons. Walk their text like other
// inline markup so existing and unmarked terms share one budget per block.
export function annotateHtml(html: string, chip: Chip, owner?: string, suffix = "", promoteH3 = false, inlineLinks = false) {
  function render(nodes: Nodes, used?: Set<string>, inline = false): ReactNode {
    return nodes.map((node, key) => {
      if (node.type === "text") {
        if (!node.data.trim() && node.data.includes("\n")) return null;
        return used ? annotateText(node.data, chip, used, owner, inline) : node.data;
      }
      if (node.type !== "tag") return null;
      const tag = node.name;
      if (tag === "button") return render(node.children, used, inline);
      if (!allowed.has(tag)) return null;
      const budget = /^(p|li|td)$/.test(tag)
        ? new Set<string>()
        : /^(a|h[1-6]|th|code)$/.test(tag)
          ? undefined
          : used;
      const href =
        tag === "a" && /^\/rules\/V2-\d+$/.test(node.attribs.href)
          ? node.attribs.href + suffix
          : undefined;
      const inSentence = inlineLinks && /^(p|li|td|th|ul|ol)$/.test(tag)
        ? /^(ul|ol)$/.test(tag) ? false : hasSurroundingText(node.children)
        : inline;
      const element = createElement(
        promoteH3 && tag === "h3" ? "h2" : tag,
        { key, href, "data-inline-link": href && inSentence ? "" : undefined },
        tag === "br" ? undefined : render(node.children, budget, inSentence),
      );
      return tag === "table" ? createElement("div", { key, "data-table": "" }, element) : element;
    });
  }
  return render(parseDocument(html).children);
}

import { createElement, type ReactNode } from "react";
import { parseDocument } from "htmlparser2";
import { terms } from "../../lib/rules";
import type { GlossaryEntry } from "../../types/vault";

const names = [...terms.keys()]
  .sort((a, b) => b.length - a.length)
  .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
const pattern = new RegExp(`(?<![\\w/-])(${names.join("|")})(?![\\w-])`, "g");
type Chip = (entry: GlossaryEntry, key: number) => ReactNode;

export function annotateText(text: string, chip: Chip, used = new Set<string>(), owner?: string) {
  return text.split(pattern).map((part, index) => {
    const entry = index % 2 ? terms.get(part) : undefined;
    if (!entry || entry.id === owner || used.size >= 3 || used.has(part)) return part;
    used.add(part);
    return chip(entry, index);
  });
}

type Nodes = ReturnType<typeof parseDocument>["children"];
const allowed = new Set(
  "p h1 h2 h3 h4 h5 h6 strong em code a ul ol li table thead tbody tr th td br".split(" "),
);

// The generator marks some terms with buttons. Walk their text like other
// inline markup so existing and unmarked terms share one budget per block.
export function annotateHtml(html: string, chip: Chip, owner?: string, suffix = "", promoteH3 = false) {
  function render(nodes: Nodes, used?: Set<string>): ReactNode {
    return nodes.map((node, key) => {
      if (node.type === "text") {
        if (!node.data.trim() && node.data.includes("\n")) return null;
        return used ? annotateText(node.data, chip, used, owner) : node.data;
      }
      if (node.type !== "tag") return null;
      const tag = node.name;
      if (tag === "button") return render(node.children, used);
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
      const element = createElement(
        promoteH3 && tag === "h3" ? "h2" : tag,
        { key, href },
        tag === "br" ? undefined : render(node.children, budget),
      );
      return tag === "table" ? createElement("div", { key, "data-table": "" }, element) : element;
    });
  }
  return render(parseDocument(html).children);
}

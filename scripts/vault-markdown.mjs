import MarkdownIt from "markdown-it";

const wiki = /!?\[\[([^\]]+)\]\]/g;
export function linkParts(inner) {
  const [target, alias] = inner.replaceAll("\\|", "|").split("|");
  const [path, anchor] = target.trim().split("#");
  const base = path.split("/").pop();
  const label = alias?.trim() || base.replace(/^V2-\d+ - /, "") || anchor;
  const archived = path.startsWith("Archive/");
  const id = archived ? null : base.match(/V2-\d+/)?.[0];
  return { label, id, condition: !archived && base === "Conditions Reference" && anchor?.slice(1) };
}

export function clean(value) {
  return value
    .replace(/%%[\s\S]*?%%|<!--[\s\S]*?-->/g, "")
    .replace(/(?:^|[ \t]+)\^[a-z0-9-]+[ \t]*$/gim, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function plain(value) {
  return clean(String(value))
    .replace(wiki, (_, inner) => linkParts(inner).label)
    .replace(/\s+/g, " ")
    .trim();
}

export function profileRows(source) {
  const table = source.match(/^\| Field \| Value \|\n\|[- |:]+\|\n((?:\|[^\n]+\|(?:\n|$))+)/m);
  if (!table) return [];
  return [...table[1].matchAll(/^\|([^|]+)\|(.+)\|$/gm)].map(([, field, value]) => ({
    field: plain(field),
    value: plain(value),
  }));
}

export function renderer(cards, conditions, glossary) {
  const md = new MarkdownIt({ html: false });
  const terms = [...glossary.keys()]
    .sort((a, b) => b.length - a.length)
    .map((term) => term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp(`(?<![a-zA-Z0-9_/-])(${terms.join("|")})(?![a-zA-Z0-9_-])`, "g");

  // Each inline token covers one paragraph, list paragraph or table cell.
  // Only generate markup from escaped text, never from the vault's raw HTML.
  md.core.ruler.push("glossary", ({ tokens, env }) => {
    for (const [i, block] of tokens.entries()) {
      if (block.type !== "inline" || ["heading_open", "th_open"].includes(tokens[i - 1]?.type)) continue;
      const used = new Set();
      let linked = false;
      for (const token of block.children) {
        if (token.type === "link_open") linked = true;
        if (token.type === "link_close") linked = false;
        if (linked || token.type !== "text") continue;
        token.type = "html_inline";
        token.content = md.utils.escapeHtml(token.content).replace(pattern, (term) => {
          if (used.size === 3 || used.has(term) || glossary.get(term).id === env.id) return term;
          used.add(term);
          return `<button type="button" class="chip" data-term="${term}" aria-haspopup="dialog" aria-expanded="false">${term}</button>`;
        });
      }
    }
  });

  return (source, owner) => {
    const markdown = source.replace(wiki, (_, inner) => {
      const { id, label, condition } = linkParts(inner);
      const target = condition ? conditions.get(condition)?.id : id;
      const safe = label.replace(/[[\]\\]/g, "\\$&");
      return cards.has(target) ? `[${safe}](/rules/${target})` : safe;
    });
    const ruleHtml = md.render(markdown, { id: owner }).trim();
    const ruleText = md.utils.unescapeAll(
      ruleHtml
        .replace(/<\/(?:p|li|td|th|h\d)>|<br>/g, " ")
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim(),
    );
    return { ruleHtml, ruleText };
  };
}

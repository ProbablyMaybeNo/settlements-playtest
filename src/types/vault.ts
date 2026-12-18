export type CardId = `V2-${string}`;
export type CardStatus = "Drafted" | "Confirmed" | "Deferred";

export interface Card {
  id: CardId;
  name: string;
  kind: "rule" | "item";
  entryType: string;
  cardKind: string | null;
  category: string;
  bookSection: string | null;
  bookSubsection: string | null;
  bookChapter: number | null;
  summary: string;
  status: CardStatus;
  publication: string;
  priceStatus: "Provisional" | "Deferred" | null;
  profile: { field: string; value: string }[];
  ruleHtml: string;
  ruleText: string;
  related: { id: CardId; label: string }[];
  catalogueId: CardId | null;
  order: number;
}

export interface GlossaryEntry {
  term: string;
  def: string;
  id: CardId;
  name: string;
  kind: "keyword" | "condition" | "characteristic" | "weapon" | "skill" | "item";
}

export interface Chapter {
  title: string;
  ids: CardId[];
}

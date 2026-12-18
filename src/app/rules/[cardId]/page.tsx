import { notFound } from "next/navigation";
import { cards, getCard } from "@/lib/rules";
import { CardDetail } from "@/components/rules/CardView";

type Props = { params: Promise<{ cardId: string }> };

export function generateStaticParams() {
  return cards.map(({ id }) => ({ cardId: id }));
}

export async function generateMetadata({ params }: Props) {
  const card = getCard((await params).cardId);
  if (!card) notFound();
  return { title: `RULES · ${card.id} ${card.name}` };
}

export default async function RulePage({ params }: Props) {
  const card = getCard((await params).cardId);
  if (!card) notFound();
  return <CardDetail id={card.id} />;
}

"use client";

import { InspectChip } from "../inspect/Inspect";
import { getCard } from "@/lib/rules";

export function References({ ids, titles }: { ids: readonly string[]; titles?: boolean }) {
  return (
    <div className="references" data-print="hide">
      {ids.map((id) => {
        const card = getCard(id)!;
        return <InspectChip key={id} card={card} label={titles ? id + " · " + card.name : id} />;
      })}
    </div>
  );
}

export function StorageStatus({
  offline,
  recovered,
  dismiss,
}: {
  offline: boolean;
  recovered: boolean;
  dismiss: () => void;
}) {
  return (
    <div role="status" data-print="hide" className="storage">
      {offline ? <strong>[!] STORAGE UNAVAILABLE — IN-MEMORY ONLY</strong> : "[✓] LOCAL_MEM: SYNCED"}
      {recovered && (
        <div>
          <strong>[!] CORRUPT SAVE BACKED UP · STARTED FRESH</strong>{" "}
          <button onClick={dismiss}>[ DISMISS ]</button>
        </div>
      )}
    </div>
  );
}

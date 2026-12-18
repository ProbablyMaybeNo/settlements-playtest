"use client";

import { useEffect } from "react";
import { cheatSheet } from "@/data/cheatSheet";
import meta from "@/data/generated/meta.json";
import { getCard } from "@/lib/rules";
import { FlagButton } from "../flags/Flags";
import { InspectProvider } from "../inspect/Inspect";
import { References } from "./Common";

export function CheatSheet() {
  useEffect(() => {
    if (new URLSearchParams(location.search).get("print") !== "1") return;
    history.replaceState(null, "", location.pathname);
    document.fonts.ready.then(() => window.print());
  }, []);
  return (
    <InspectProvider>
      <div className="battle-title reference-title">
        <h1 tabIndex={-1}>
          <span className="on-paper">SETTLEMENTS · </span>ONE ROUND ON ONE PAGE
        </h1>
        <button onClick={() => window.print()}>[P] PRINT CHEAT SHEET</button>
      </div>
      <div className="cheat">
        {cheatSheet.map((section) => (
          <section
            key={section.title}
            aria-label={section.title}
            className={"actions" in section ? "actions" : ""}
          >
            <div className="battle-title">
              <h2>{section.title.toUpperCase()}</h2>
              <FlagButton card={getCard("flagId" in section ? section.flagId : section.ids[0])!} />
            </div>
            {"steps" in section && (
              <ol>
                {section.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
            )}
            {"formulas" in section &&
              section.formulas.map((line) => (
                <p key={line}>
                  <b>{line}</b>
                </p>
              ))}
            {"actions" in section && (
              <table aria-label="Actions">
                <tbody>
                  {Object.entries(section.actions).map(([cost, lines]) => (
                    <tr key={cost}>
                      <th scope="row">{cost}</th>
                      <td>
                        {lines.map((line) => (
                          <div key={line}>{line}</div>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {"text" in section && <p>{section.text}</p>}
            <References ids={section.ids} titles />
          </section>
        ))}
      </div>
      <div className="snapshot">SETTLEMENTS PLAYTEST · RULES SNAPSHOT {meta.vaultRev}</div>
    </InspectProvider>
  );
}

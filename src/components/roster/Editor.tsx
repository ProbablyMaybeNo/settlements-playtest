import { useState } from "react";
import { field } from "@/data/rosters";
import {
  BOMBER_PAYLOAD_PRICES,
  derive,
  grade,
  gradeIds,
  gearCost,
  hands,
  inStat,
  mounts,
  nameOf,
  price,
  requirement,
  skills,
  statKeys,
  type CustomFighter,
  type EquippedGearEntry,
  type GradeId,
  type StatKey,
  type BomberPayloadId,
} from "@/lib/crew";
import type { CardId } from "@/types/vault";
import { InspectChip } from "../inspect/Inspect";
import { Picker } from "./Picker";
import s from "./builder.module.css";

export type EditProps = {
  f: CustomFighter;
  change: (patch: Partial<CustomFighter>) => void;
  left: number;
  spent: number;
  announce: (text: string) => void;
};
function Skills({ f, change }: Pick<EditProps, "f" | "change">) {
  const [stat, setStat] = useState<StatKey>("STR");
  const [query, filter] = useState("");
  const selected = (k: StatKey) => f.skills.filter((id) => inStat(id, k)).length;
  const cap = grade(f.grade).skills;
  function toggle(id: CardId) {
    change({ skills: f.skills.includes(id) ? f.skills.filter((x) => x !== id) : [...f.skills, id] });
  }
  return (
    <>
      <h3>
        Skills · {f.skills.length}/{cap} max · 0cr
      </h3>
      <div className={s.line}>
        {f.skills.map((id) => (
          <button key={id} onClick={() => toggle(id)}>
            × {nameOf(id)}
          </button>
        ))}
      </div>
      <details>
        <summary>Pick skills ▾</summary>
        <div className={s.line}>
          {statKeys.map((k) => (
            <button key={k} aria-pressed={stat === k} onClick={() => setStat(k)}>
              {k} {selected(k)}/{Math.floor(f.stats[k] / 2)}
            </button>
          ))}
        </div>
        <p>
          {stat} +{f.stats[stat]} → {selected(stat)}/{Math.floor(f.stats[stat] / 2)} unlocked
        </p>
        <input
          aria-label="Filter skills"
          placeholder="Filter skills…"
          value={query}
          onChange={(e) => filter(e.target.value)}
        />
        {skills
          .filter((c) => inStat(c.id, stat) && c.name.toLowerCase().includes(query.toLowerCase()))
          .map((c) => {
            const checked = f.skills.includes(c.id);
            const needed = 2 * (selected(stat) + Number(!checked));
            return (
              <div key={c.id} className={s.skill}>
                <button
                  role="checkbox"
                  aria-checked={checked}
                  aria-label={c.name}
                  onClick={() => toggle(c.id)}
                >
                  [{checked ? "x" : " "}] {c.name} · {field(c.id, "Use")}{" "}
                  {needed > f.stats[stat] ? (
                    <span className={s.warn}>
                      ⚠ needs {stat} +{needed}
                    </span>
                  ) : (
                    !checked &&
                    (f.skills.length < cap ? (
                      <span className={s.good}>eligible</span>
                    ) : (
                      <span className={s.warn}>⚠ over cap</span>
                    ))
                  )}
                  <small className={s.trim} title={c.summary}>
                    {c.summary}
                  </small>
                </button>
                <InspectChip card={c} label="?" />
              </div>
            );
          })}
      </details>
    </>
  );
}
function Equipment({ f, change, announce }: EditProps) {
  const { melee, slots, limit } = derive(f);
  function remove(id: CardId, patch: Partial<CustomFighter>) {
    change(patch);
    announce(nameOf(id) + " removed");
  }
  return (
    <>
      {(["meleeWeapons", "rangedWeapons"] as const).map((key) => (
        <div key={key}>
          <h3>
            {key === "meleeWeapons"
              ? "Melee set · " + melee + "/2 H"
              : "Ranged set · " + f.rangedWeapons.length + "/" + (f.skills.includes("V2-318") ? 2 : 1)}
          </h3>
          {!f[key].length && (key === "meleeWeapons" ? "Unarmed" : "–")}
          {f[key].map((id, i) => (
            <div className={s.line} key={i}>
              {nameOf(id)} · {price(id)}cr · {hands(id)}H{" "}
              <button
                aria-label={"Remove " + nameOf(id)}
                onClick={() => remove(id, { [key]: f[key].filter((_, j) => i !== j) })}
              >
                ×
              </button>
            </div>
          ))}
        </div>
      ))}
      <h3>Armour · {Number(!!f.armour)}/1</h3>
      {f.armour ? (
        <div className={s.line}>
          {nameOf(f.armour)} · {price(f.armour)}cr{" "}
          <button aria-label="Remove armour" onClick={() => remove(f.armour!, { armour: null })}>
            ×
          </button>
        </div>
      ) : (
        "–"
      )}
      <h3>
        Equipment & drones · {slots}/{limit} slots
      </h3>
      {!f.gear.length && "No equipment · use [+ add item]"}
      {f.gear.map((g) => {
        const id = g.cardId,
          req = requirement(id);
        function patch(data: Partial<EquippedGearEntry>) {
          change({ gear: f.gear.map((x) => (x === g ? { ...g, ...data } : x)) });
        }
        return (
          <div key={g.uid}>
            <div className={s.line}>
              {g.count > 1 && g.count + "× "}
              {nameOf(id)} · {price(id)}cr ·{" "}
              {id in BOMBER_PAYLOAD_PRICES ? "1 slot/pair" : id === "V2-499" ? "0 slots" : "1 slot"}{" "}
              <button
                aria-label={"Remove " + nameOf(id)}
                onClick={() => remove(id, { gear: f.gear.filter((x) => x !== g) })}
              >
                ×
              </button>
            </div>
            <div className={s.nested}>
              {id === "V2-545" &&
                [0, 1].map((i) => (
                  <label key={i}>
                    Payload {i + 1}
                    <select
                      value={g.bomberPayloads?.[i] ?? ""}
                      onChange={(e) => {
                        const bomberPayloads = [...(g.bomberPayloads ?? [null, null])];
                        bomberPayloads[i] = (e.target.value || null) as BomberPayloadId | null;
                        patch({ bomberPayloads });
                      }}
                    >
                      <option value="">-- none --</option>
                      {Object.entries(BOMBER_PAYLOAD_PRICES).map(([key, p]) => (
                        <option key={key} value={key}>
                          {p.name.replace(" (payload)", "")} · {p.credits}cr
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              {id === "V2-549" && (
                <label>
                  Mounted 2H ranged
                  <select
                    value={g.supportMountedWeaponId ?? ""}
                    onChange={(e) =>
                      patch({ supportMountedWeaponId: (e.target.value || null) as CardId | null })
                    }
                  >
                    <option value="">-- none --</option>
                    {mounts.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} · {price(m.id)}cr
                      </option>
                    ))}
                  </select>
                  Ignores Heavy & Reload
                </label>
              )}
              {["V2-545", "V2-549"].includes(id) && <p>Subtotal · {gearCost(g)}cr</p>}
              {req && !f.skills.includes(req.id) && (
                <div className={s.warn}>
                  ⚠ Requires {req.name} (INT){" "}
                  <button onClick={() => change({ skills: [...f.skills, req.id] })}>[add skill]</button>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}
export function Editor(props: EditProps) {
  const { f, change } = props;
  const [picker, open] = useState(false);
  const { points, stats, slots, limit } = derive(f);
  const g = grade(f.grade);
  return (
    <>
      <div className={s.line}>
        <input
          aria-label="Fighter name"
          maxLength={32}
          value={f.name}
          onChange={(e) => change({ name: e.target.value })}
        />
        <select
          aria-label="Grade"
          value={f.grade}
          onChange={(e) => change({ grade: e.target.value as GradeId })}
        >
          {gradeIds.map((id) => (
            <option key={id} value={id}>
              {grade(id).name} · {price(id)}cr
            </option>
          ))}
        </select>
        <button aria-pressed={f.isLeader} onClick={() => change({ isLeader: !f.isLeader })}>
          {f.isLeader ? "★" : "☆"} Leader
        </button>
      </div>
      <b>
        MOV {stats.MOV}″ · WND {stats.WND} · ARM {stats.ARM} · ORD {stats.ORD} · {slots}/{limit} slots
      </b>
      <div className={s.columns}>
        <div>
          <h3>
            Stats · {points}/{g.pts} pts · {g.pts - points} left · max +{g.max}
          </h3>
          {statKeys.map((k) => (
            <div key={k} className={s.line}>
              {k}
              <button
                aria-label={"Decrease " + k}
                disabled={!stats[k]}
                onClick={() => change({ stats: { ...f.stats, [k]: stats[k] - 1 } })}
              >
                −
              </button>
              +{stats[k]}
              <button
                aria-label={"Increase " + k}
                disabled={stats[k] === 6}
                onClick={() => change({ stats: { ...f.stats, [k]: stats[k] + 1 } })}
              >
                +
              </button>
              <small>
                {Math.floor(stats[k] / 2)} skill {Math.floor(stats[k] / 2) === 1 ? "slot" : "slots"}
              </small>
            </div>
          ))}
          <Skills {...props} />
        </div>
        <div>
          <div className={s.line}>
            <b>Equipped gear</b>
            <button onClick={() => open(true)}>[+ add item]</button>
          </div>
          <Equipment {...props} />
        </div>
      </div>
      {picker && <Picker {...props} close={() => open(false)} />}
    </>
  );
}

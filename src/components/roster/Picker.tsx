import { useRef, useState } from "react";
import {
  BOMBER_PAYLOAD_PRICES,
  catalogue,
  derive,
  hands,
  price,
  requirement,
  stackable,
  weaponKind,
} from "@/lib/crew";
import { field } from "@/data/rosters";
import type { Card } from "@/types/vault";
import { Dialog } from "../terminal/Dialog";
import type { EditProps } from "./Editor";
import s from "./builder.module.css";

const categories = ["All", "Weapons", "Armour", "Tools", "Consumables", "Deployables", "Turrets"];
function category(c: Card) {
  switch (c.entryType) {
    case "Weapon":
      return 1;
    case "Armour":
      return 2;
    case "Equipment":
      return stackable(c.id) ? 4 : 3;
    case "Deployable":
      return 5;
    default:
      return 6;
  }
}
function details(c: Card) {
  const id = c.id;
  if (c.entryType === "Weapon")
    return [
      field(id, "Dice") +
        " ATK · DMG " +
        field(id, "Damage") +
        " · " +
        field(id, "Range").replace(" inches", "″") +
        " · " +
        field(id, "Characteristics"),
      hands(id) + "H · " + weaponKind(id),
    ];
  if (c.entryType === "Armour") return [field(id, "Rule"), "Armour"];
  const slots = c.entryType === "Equipment" ? field(id, "Equipment slots") : field(id, "Slots");
  return [
    id === "V2-545" ? "MOV 12 · 2 payloads" : id === "V2-549" ? "MOV 4 · 2H mount" : c.summary,
    (id in BOMBER_PAYLOAD_PRICES ? "1 per pair" : slots) + " sl · " + (requirement(id)?.name ?? "Gear"),
  ];
}
export function Picker({ f, left, spent, change, close, announce }: EditProps & { close: () => void }) {
  const [query, search] = useState("");
  const [sort, order] = useState("Name");
  const [tab, select] = useState(0);
  const [message, setMessage] = useState("");
  const results = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const { slots, limit } = derive(f);
  const rows = catalogue
    .filter(
      (c) =>
        (!tab || category(c) === tab) &&
        [c.id, c.name, ...details(c)].join(" ").toLowerCase().includes(query.toLowerCase().trim()),
    )
    .sort((a, b) =>
      sort === "Name"
        ? a.name.localeCompare(b.name)
        : (price(a.id) - price(b.id)) * (sort === "Price ↑" ? 1 : -1),
    );
  function equip(c: Card, delta = 1) {
    const id = c.id;
    const entry = stackable(id) && f.gear.find((g) => g.cardId === id);
    if (c.entryType === "Weapon") {
      const key = weaponKind(id) === "Ranged" ? "rangedWeapons" : "meleeWeapons";
      change({ [key]: [...f[key], id] });
    } else if (c.entryType === "Armour") change({ armour: id });
    else if (entry)
      change({
        gear: f.gear
          .map((g) => (g === entry ? { ...g, count: g.count + delta } : g))
          .filter((g) => g.count),
      });
    else
      change({
        gear: [
          ...f.gear,
          {
            uid: crypto.randomUUID(),
            cardId: id,
            count: 1,
            ...(id === "V2-545" ? { bomberPayloads: [null, null] } : {}),
            ...(id === "V2-549" ? { supportMountedWeaponId: null } : {}),
          },
        ],
      });
    const note = c.name + (delta > 0 ? " added" : " removed");
    announce(note);
    setMessage(note);
    if (!stackable(id)) close();
  }
  return (
    <Dialog
      title={"add item · " + f.name}
      form
      titleAction={<button onClick={close}>[close]</button>}
      onDismiss={close}
      className={s.picker}
    >
      <div
        className={s.catalogue}
        onKeyDown={(e) => {
          if (e.key === "/" && e.target !== input.current) {
            e.preventDefault();
            input.current?.focus();
          }
        }}
      >
        <div role="status">
          {left} cr left · {slots}/{limit} slots · {message || rows.length + " items"}
        </div>
        <div className={s.line}>
          <input
            data-initial=""
            ref={input}
            aria-label="Search items"
            placeholder="/ name, trait or skill…"
            value={query}
            onChange={(e) => {
              search(e.target.value);
              setMessage("");
              results.current?.scrollTo(0, 0);
            }}
          />
          <select aria-label="Sort items" value={sort} onChange={(e) => order(e.target.value)}>
            {["Name", "Price ↑", "Price ↓"].map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </div>
        <div className={s.tabs}>
          {categories.map((label, i) => (
            <button
              key={i}
              aria-pressed={tab === i}
              onClick={() => {
                select(i);
                setMessage("");
                results.current?.scrollTo(0, 0);
              }}
            >
              {label} {catalogue.filter((c) => !i || category(c) === i).length}
            </button>
          ))}
        </div>
        <div ref={results} className={s.results}>
          <div className={s.item}>
            <b>Item</b>
            <b>Cr</b>
            <b>Key stats</b>
            <b>Req / slots</b>
            <b>Action</b>
          </div>
          {!rows.length && (
            <p>
              No items match “{query}”. <button onClick={() => search("")}>[clear search]</button>
            </p>
          )}
          {rows.map((c) => {
            const id = c.id,
              cost = price(id),
              delta = cost - (c.entryType === "Armour" ? price(f.armour) : 0);
            const qty = stackable(id) && f.gear.find((g) => g.cardId === id)?.count;
            const [stats, req] = details(c);
            return (
              <div key={id} className={s.item} data-item={id}>
                <b>{c.name}</b>
                <span>{cost}cr</span>
                <small className={s.trim} title={stats}>
                  {stats}
                </small>
                <span>{req}</span>
                <div>
                  {qty ? (
                    <>
                      <button aria-label={"Decrease " + c.name} onClick={() => equip(c, -1)}>
                        −
                      </button>
                      {qty}
                      <button aria-label={"Increase " + c.name} onClick={() => equip(c)}>
                        +
                      </button>
                    </>
                  ) : (
                    <button aria-label={"Add " + c.name} onClick={() => equip(c)}>
                      [+ add]
                    </button>
                  )}
                </div>
                <small className={delta > left ? s.warn : s.meta}>
                  {spent} {delta < 0 ? "−" : "+"} {Math.abs(delta)} = {spent + delta}/{spent + left} cr{" "}
                  {delta > left && "⚠ " + (delta - left) + " over"}
                </small>
              </div>
            );
          })}
        </div>
      </div>
    </Dialog>
  );
}

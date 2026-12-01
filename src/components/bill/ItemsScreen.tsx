"use client";

import { useId, useState, type FormEvent } from "react";
import { StickyActionBar } from "@/components/StickyActionBar";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Critter } from "@/components/mascot/Critter";
import { Icon } from "@/components/ui/Icon";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Screen } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { StepHeader } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  addItem,
  animalFor,
  itemsSubtotal,
  parseItemDraft,
  removeItem,
  toggleAssignment,
  toggleEveryone,
  unassignedItems,
  updateItem,
  type ItemFieldError,
  type StoredBill,
} from "@/lib/bill";
import type { Item, Person } from "@/lib/calc";
import { newId } from "@/lib/id";
import { formatAmount } from "@/lib/money";
import { useBill } from "./BillProvider";

const errorText: Record<ItemFieldError, string> = {
  name: en.items.errName,
  price: en.items.errPrice,
  quantity: en.items.errQuantity,
};

/** Items (step 2, "What did we eat?"): add items, tap who had them (FR-7 – FR-12). */
export function ItemsScreen() {
  const { bill, update } = useBill();
  // null = closed, "new" = adding, otherwise the id being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const money = (n: number) => formatAmount(n, bill.currency);
  const open = unassignedItems(bill);
  const editingItem = bill.items.find((i) => i.id === editing);
  const count =
    bill.items.length === 1
      ? en.items.itemOne
      : fill(en.items.itemOther, { n: bill.items.length });

  return (
    <Screen color="items">
      <main className="flex flex-1 flex-col gap-3 px-4 pt-[18px]">
        <StepHeader step={2} backHref="/bill/setup" />

        <div className="px-1">
          <h1 className="font-display text-[34px] leading-[1.05] font-bold">
            {en.items.title}
          </h1>
          <p className="mt-1 flex items-baseline gap-2" aria-live="polite">
            <span className="font-display text-[26px] font-bold">
              {bill.currency} {money(itemsSubtotal(bill))}
            </span>
            <span className="text-sub text-sm font-bold">
              {fill(en.items.subtotalLine, { n: count })}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditing("new")}
          className="bg-btn-bg text-btn-fg font-display flex h-12 items-center justify-center gap-1.5 self-end rounded-full px-[18px] text-base font-semibold"
        >
          <Icon name="plus" size={20} strokeWidth={2.6} />
          {en.items.add}
        </button>

        {bill.items.length === 0 ? (
          <p className="bg-card text-card-sub shadow-chunk rounded-[26px] p-4 font-bold">
            {en.items.empty}
          </p>
        ) : (
          <ul className="flex flex-col gap-3">
            {bill.items.map((item) => (
              <li key={item.id}>
                <ItemCard
                  bill={bill}
                  item={item}
                  money={money}
                  onEdit={() => setEditing(item.id)}
                  onToggle={(personId) =>
                    update((b) => toggleAssignment(b, item.id, personId))
                  }
                  onEveryone={() => update((b) => toggleEveryone(b, item.id))}
                />
              </li>
            ))}
          </ul>
        )}

        <StickyActionBar>
          {open.length > 0 && (
            <div className="bg-card text-card-fg mb-2.5 flex items-center gap-2 rounded-3xl py-1.5 pr-3.5 pl-1">
              <BillToucan pose="think" size={64} />
              <span role="status" className="text-sm font-extrabold">
                {open.length === 1
                  ? fill(en.items.blockedOne, { item: open[0].name })
                  : fill(en.items.blockedMany, { n: open.length })}
              </span>
            </div>
          )}
          {bill.items.length === 0 ? (
            <PrimaryAction disabled>{en.items.needItems}</PrimaryAction>
          ) : open.length > 0 ? (
            <PrimaryAction disabled>{en.items.needAssigned}</PrimaryAction>
          ) : (
            <PrimaryAction href="/bill/extras">{en.items.next}</PrimaryAction>
          )}
        </StickyActionBar>

        {editing && (
          <ItemSheet
            key={editing}
            currency={bill.currency}
            people={bill.people}
            item={editingItem}
            onClose={() => setEditing(null)}
            onSave={(fields) => {
              if (editingItem) {
                update((b) => updateItem(b, editingItem.id, fields));
              } else {
                update((b) => addItem(b, { id: newId(), ...fields }));
              }
              setEditing(null);
            }}
            onDelete={
              editingItem
                ? () => {
                    update((b) => removeItem(b, editingItem.id));
                    setEditing(null);
                  }
                : undefined
            }
          />
        )}
      </main>
    </Screen>
  );
}

function ItemCard({
  bill,
  item,
  money,
  onEdit,
  onToggle,
  onEveryone,
}: {
  bill: StoredBill;
  item: Item;
  money: (n: number) => string;
  onEdit: () => void;
  onToggle: (personId: string) => void;
  onEveryone: () => void;
}) {
  const total = item.unitPrice * item.quantity;
  const assigned = item.assignedTo;
  const everyone =
    bill.people.length > 0 && assigned.length === bill.people.length;
  const qty =
    item.quantity > 1 ? `${item.quantity} × ${money(item.unitPrice)} · ` : "";
  const nameOf = (id: string) => bill.people.find((p) => p.id === id)?.name;
  const note =
    assigned.length === 0
      ? en.items.unassigned
      : assigned.length === 1
        ? qty + (nameOf(assigned[0]) ?? "")
        : qty +
          fill(en.items.each, {
            amount: money(Math.round(total / assigned.length)),
          });
  const chip = (on: boolean) =>
    `flex h-10 items-center gap-1.5 rounded-full border-2 pr-3.5 pl-1.5 text-sm font-extrabold ${
      on
        ? "border-card-fg bg-card-fg text-card"
        : "border-line bg-field text-card-fg"
    }`;
  return (
    <article
      className={`bg-card text-card-fg shadow-chunk flex flex-col gap-3 rounded-[26px] border-[2.5px] p-4 ${
        assigned.length === 0
          ? "border-bad-fg border-dashed"
          : "border-transparent"
      }`}
    >
      <button
        type="button"
        onClick={onEdit}
        className="flex min-h-11 w-full items-start justify-between gap-2 text-left"
      >
        <span className="min-w-0">
          <span className="sr-only">
            {fill(en.items.editNamed, { name: item.name })}.
          </span>
          <span
            aria-hidden="true"
            className="font-display block truncate text-[19px] font-semibold"
          >
            {item.name}
          </span>
          <span
            className={`block text-[13px] font-extrabold ${
              assigned.length === 0 ? "text-bad-fg" : "text-card-sub"
            }`}
          >
            {note}
          </span>
        </span>
        <span className="font-display shrink-0 text-xl font-bold">
          {money(total)}
        </span>
      </button>
      <div className="flex flex-wrap gap-1.5">
        {bill.people.map((p, i) => {
          const on = assigned.includes(p.id);
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={on}
              aria-label={fill(en.items.assignTo, {
                name: p.name,
                item: item.name,
              })}
              onClick={() => onToggle(p.id)}
              className={chip(on)}
            >
              <Critter kind={animalFor(p, i)} size={28} bg="#FFF6E9" />
              {p.name}
            </button>
          );
        })}
        <button
          type="button"
          aria-pressed={everyone}
          onClick={onEveryone}
          className={`h-10 rounded-full border-2 px-3.5 text-sm font-extrabold ${
            everyone
              ? "border-card-fg bg-card-fg text-card"
              : "border-card-sub text-card-fg border-dashed"
          }`}
        >
          {en.items.everyone}
        </button>
      </div>
    </article>
  );
}

/** Add or edit one item. Price opens the numeric keypad (NFR-3). */
function ItemSheet({
  currency,
  people,
  item,
  onClose,
  onSave,
  onDelete,
}: {
  currency: string;
  people: Person[];
  item?: Item;
  onClose: () => void;
  onSave: (
    fields: Pick<Item, "name" | "unitPrice" | "quantity" | "assignedTo">,
  ) => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [price, setPrice] = useState(
    item
      ? formatAmount(item.unitPrice, currency, "en-US").replace(/,/g, "")
      : "",
  );
  const [quantity, setQuantity] = useState(item ? String(item.quantity) : "1");
  const [assigned, setAssigned] = useState<string[]>(
    () => item?.assignedTo ?? [],
  );
  const [error, setError] = useState<ItemFieldError | null>(null);
  const ids = {
    name: useId(),
    price: useId(),
    qty: useId(),
    error: useId(),
    who: useId(),
  };
  const everyone = people.length > 0 && assigned.length === people.length;
  const toggle = (id: string) =>
    setAssigned((a) =>
      a.includes(id) ? a.filter((x) => x !== id) : [...a, id],
    );

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const r = parseItemDraft({ name, price, quantity }, currency);
    if (!r.ok) return setError(r.field);
    onSave({ ...r.item, assignedTo: assigned });
  }

  const field =
    "border-line bg-field h-12 w-full rounded-full border-2 px-[18px] text-base font-bold outline-none focus:border-current";
  const label = "text-card-sub px-2 text-[13px] font-extrabold";
  return (
    <Sheet open onClose={onClose} title={item ? en.items.edit : en.items.add}>
      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <label htmlFor={ids.name} className={label}>
          {en.items.name}
        </label>
        <input
          id={ids.name}
          value={name}
          autoFocus
          autoComplete="off"
          aria-invalid={error === "name" || undefined}
          aria-describedby={error ? ids.error : undefined}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          className={field}
        />
        <div className="grid grid-cols-[1fr_6rem] gap-3">
          <div className="flex flex-col gap-3">
            <label htmlFor={ids.price} className={label}>
              {en.items.price} ({currency})
            </label>
            <input
              id={ids.price}
              value={price}
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={error === "price" || undefined}
              aria-describedby={error ? ids.error : undefined}
              onChange={(e) => {
                setPrice(e.target.value);
                setError(null);
              }}
              className={field}
            />
          </div>
          <div className="flex flex-col gap-3">
            <label htmlFor={ids.qty} className={label}>
              {en.items.quantity}
            </label>
            <input
              id={ids.qty}
              value={quantity}
              inputMode="numeric"
              autoComplete="off"
              aria-invalid={error === "quantity" || undefined}
              aria-describedby={error ? ids.error : undefined}
              onChange={(e) => {
                setQuantity(e.target.value);
                setError(null);
              }}
              className={field}
            />
          </div>
        </div>
        {people.length > 0 && (
          <div
            role="group"
            aria-labelledby={ids.who}
            className="flex flex-col gap-2"
          >
            <span id={ids.who} className={label}>
              {en.items.forWho}
            </span>
            <div className="flex flex-wrap gap-1.5">
              {people.map((p, i) => {
                const on = assigned.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggle(p.id)}
                    className={`flex h-11 items-center gap-1.5 rounded-full border-2 pr-3.5 pl-1.5 text-sm font-extrabold ${
                      on
                        ? "border-card-fg bg-card-fg text-card"
                        : "border-line bg-field text-card-fg"
                    }`}
                  >
                    <Critter kind={animalFor(p, i)} size={28} bg="#FFF6E9" />
                    {p.name}
                  </button>
                );
              })}
              <button
                type="button"
                aria-pressed={everyone}
                onClick={() =>
                  setAssigned(everyone ? [] : people.map((p) => p.id))
                }
                className={`h-11 rounded-full border-2 px-3.5 text-sm font-extrabold ${
                  everyone
                    ? "border-card-fg bg-card-fg text-card"
                    : "border-card-sub text-card-fg border-dashed"
                }`}
              >
                {en.items.everyone}
              </button>
            </div>
          </div>
        )}
        <p
          id={ids.error}
          role="alert"
          className="text-bad-fg px-2 text-[13px] font-extrabold empty:hidden"
        >
          {error && errorText[error]}
        </p>
        <div className={`grid gap-2 ${onDelete ? "grid-cols-2" : ""}`}>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="bg-field text-bad-fg font-display h-12 rounded-full text-[17px] font-semibold"
            >
              {en.items.deleteItem}
            </button>
          )}
          <button
            type="submit"
            className="bg-card-fg text-card font-display h-12 rounded-full text-[17px] font-semibold"
          >
            {en.common.save}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

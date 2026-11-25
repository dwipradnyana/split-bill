"use client";

import { useId, useState, type FormEvent } from "react";
import { StickyActionBar } from "@/components/StickyActionBar";
import { Icon } from "@/components/ui/Icon";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Sheet } from "@/components/ui/Sheet";
import { StepHeader } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  addItem,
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
import type { Item } from "@/lib/calc";
import { newId } from "@/lib/id";
import { formatAmount } from "@/lib/money";
import { useBill } from "./BillProvider";

const errorText: Record<ItemFieldError, string> = {
  name: en.items.errName,
  price: en.items.errPrice,
  quantity: en.items.errQuantity,
};

/** Items (step 2): add items and tap people to assign them (FR-7 – FR-12). */
export function ItemsScreen() {
  const { bill, update } = useBill();
  // null = closed, "new" = adding, otherwise the id being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const money = (n: number) => formatAmount(n, bill.currency);
  const missing = unassignedItems(bill).length;
  const editingItem = bill.items.find((i) => i.id === editing);

  const reason =
    bill.items.length === 0
      ? en.items.needItems
      : missing > 0
        ? en.items.needAssigned
        : undefined;

  return (
    <main className="flex flex-1 flex-col px-4 pt-4">
      <StepHeader step={2} backHref="/bill/setup" />

      <div className="px-1 pt-[22px] pb-4">
        <h1 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.03em]">
          {en.items.title}
        </h1>
        <p className="mt-2 flex items-baseline gap-2" aria-live="polite">
          <span className="text-muted text-[13px] font-semibold">
            {en.items.subtotal}
          </span>
          <span className="font-display text-xl font-extrabold tabular-nums">
            {bill.currency} {money(itemsSubtotal(bill))}
          </span>
        </p>
        {missing > 0 && (
          <p className="text-warn mt-1 text-[13px] font-semibold">
            {fill(en.items.unassignedCount, { n: missing })}
          </p>
        )}
      </div>

      {bill.items.length === 0 ? (
        <p className="bg-card text-muted rounded-3xl p-4 text-sm">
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

      <button
        type="button"
        onClick={() => setEditing("new")}
        className="border-line mt-3 flex h-14 items-center justify-center gap-2 rounded-full border-[1.5px] border-dashed text-base font-bold"
      >
        <Icon name="plus" size={20} strokeWidth={2.4} />
        {en.items.add}
      </button>

      <StickyActionBar>
        <PrimaryAction
          href="/bill/extras"
          disabled={Boolean(reason)}
          disabledReason={reason}
        >
          {en.items.next}
        </PrimaryAction>
      </StickyActionBar>

      {editing && (
        <ItemSheet
          key={editing}
          currency={bill.currency}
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
  const everyone =
    bill.people.length > 0 && item.assignedTo.length === bill.people.length;
  const chip = (on: boolean) =>
    `h-11 rounded-full px-4 text-sm font-bold ${
      on ? "bg-accent text-on-accent" : "bg-soft text-ink"
    }`;
  return (
    <div
      className={`bg-card rounded-3xl p-4 ${
        item.assignedTo.length === 0 ? "ring-warn ring-2" : ""
      }`}
    >
      <button
        type="button"
        onClick={onEdit}
        className="flex min-h-11 w-full items-start justify-between gap-3 text-left"
      >
        <span className="min-w-0">
          <span className="sr-only">
            {fill(en.items.editNamed, { name: item.name })}.
          </span>
          <span
            aria-hidden="true"
            className="block truncate text-[17px] font-bold"
          >
            {item.name}
          </span>
          {item.quantity > 1 && (
            <span className="text-muted block text-[13px] tabular-nums">
              {item.quantity} × {money(item.unitPrice)}
            </span>
          )}
        </span>
        <span className="font-display shrink-0 text-lg font-extrabold tabular-nums">
          {money(item.unitPrice * item.quantity)}
        </span>
      </button>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={everyone}
          onClick={onEveryone}
          className={chip(everyone)}
        >
          {en.items.everyone}
        </button>
        {bill.people.map((p) => {
          const on = item.assignedTo.includes(p.id);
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
              {p.name}
            </button>
          );
        })}
      </div>
      {item.assignedTo.length === 0 && (
        <p className="text-warn mt-2 text-[13px] font-semibold">
          {en.items.unassigned}
        </p>
      )}
    </div>
  );
}

/** Add or edit one item. Price opens the numeric keypad (NFR-3). */
function ItemSheet({
  currency,
  item,
  onClose,
  onSave,
  onDelete,
}: {
  currency: string;
  item?: Item;
  onClose: () => void;
  onSave: (fields: Pick<Item, "name" | "unitPrice" | "quantity">) => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState(item?.name ?? "");
  const [price, setPrice] = useState(
    item
      ? formatAmount(item.unitPrice, currency, "en-US").replace(/,/g, "")
      : "",
  );
  const [quantity, setQuantity] = useState(item ? String(item.quantity) : "1");
  const [error, setError] = useState<ItemFieldError | null>(null);
  const ids = { name: useId(), price: useId(), qty: useId(), error: useId() };

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const r = parseItemDraft({ name, price, quantity }, currency);
    if (!r.ok) return setError(r.field);
    onSave(r.item);
  }

  const field =
    "bg-card h-12 w-full rounded-full px-[18px] text-base outline-none";
  const label = "text-muted px-2 text-[13px] font-semibold";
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
        <p
          id={ids.error}
          role="alert"
          className="text-warn px-2 text-[13px] font-semibold empty:hidden"
        >
          {error && errorText[error]}
        </p>
        <div className={`grid gap-2 ${onDelete ? "grid-cols-2" : ""}`}>
          {onDelete && (
            <button
              type="button"
              onClick={onDelete}
              className="bg-card text-warn h-12 rounded-full font-bold"
            >
              {en.items.deleteItem}
            </button>
          )}
          <button
            type="submit"
            className="bg-fg text-bg h-12 rounded-full font-bold"
          >
            {en.common.save}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

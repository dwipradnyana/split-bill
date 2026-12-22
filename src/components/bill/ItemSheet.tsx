"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { Stepper } from "@/components/ui/Stepper";
import {
  detailText,
  errorText,
  field,
  labelText,
  sheetDanger,
  sheetMain,
  sheetQuiet,
} from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  parseItemDraft,
  type ItemDraft,
  type ItemFieldError,
  type Look,
} from "@/lib/bill";
import type { Item, Person } from "@/lib/calc";
import { formatAmount } from "@/lib/money";
import { FaceToggles } from "./FaceToggles";

const errorTexts: Record<ItemFieldError, string> = {
  name: en.items.errName,
  price: en.items.errPrice,
  quantity: en.items.errQuantity,
};

export type ItemFields = Pick<
  Item,
  "name" | "unitPrice" | "quantity" | "assignedTo"
>;

/** Add or edit one item. Price opens the numeric keypad (NFR-3). */
export function ItemSheet({
  currency,
  people,
  look,
  start,
  onClose,
  onSave,
  onDelete,
}: {
  currency: string;
  people: Person[];
  look: (id: string) => Look;
  /** What the fields start with when editing; left out when adding. */
  start?: ItemDraft & { assignedTo: readonly string[] };
  onClose: () => void;
  /** `another` keeps the sheet open for the next item. */
  onSave: (fields: ItemFields, another: boolean) => void;
  onDelete?: () => void;
}) {
  const [name, setName] = useState(start?.name ?? "");
  const [price, setPrice] = useState(start?.price ?? "");
  const [quantity, setQuantity] = useState(start?.quantity ?? "1");
  const [assigned, setAssigned] = useState<string[]>(() => [
    ...(start?.assignedTo ?? []),
  ]);
  const [error, setError] = useState<ItemFieldError | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const ids = {
    name: useId(),
    price: useId(),
    qty: useId(),
    error: useId(),
    who: useId(),
  };
  const everyone = people.length > 0 && assigned.length === people.length;
  // The sum only needs a price and a number, not a name yet.
  const sum = parseItemDraft({ name: name || "?", price, quantity }, currency);
  const money = (n: number) => formatAmount(n, currency);

  function submit(another: boolean) {
    const r = parseItemDraft({ name, price, quantity }, currency);
    if (!r.ok) return setError(r.field);
    onSave({ ...r.item, assignedTo: assigned }, another);
    if (!another) return;
    setAdded(r.item.name);
    setName("");
    setPrice("");
    setQuantity("1");
    setAssigned([]);
    nameRef.current?.focus();
  }

  const changed =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setError(null);
      setAdded(null);
    };
  const describedBy = error ? ids.error : undefined;

  return (
    <Sheet
      open
      onClose={onClose}
      title={start ? en.items.edit : en.items.add}
      keepTyped
    >
      <form
        onSubmit={(e: FormEvent) => {
          e.preventDefault();
          submit(false);
        }}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-col gap-1.5">
          <label htmlFor={ids.name} className={labelText}>
            {en.items.name}
          </label>
          <input
            ref={nameRef}
            id={ids.name}
            value={name}
            autoFocus
            autoComplete="off"
            aria-invalid={error === "name" || undefined}
            aria-describedby={describedBy}
            onChange={(e) => changed(setName)(e.target.value)}
            className={field}
          />
        </div>
        <div className="flex gap-3">
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <label htmlFor={ids.price} className={labelText}>
              {fill(en.items.price, { currency })}
            </label>
            <input
              id={ids.price}
              value={price}
              inputMode="decimal"
              autoComplete="off"
              aria-invalid={error === "price" || undefined}
              aria-describedby={describedBy}
              onChange={(e) => changed(setPrice)(e.target.value)}
              className={field}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={ids.qty} className={labelText}>
              {en.items.quantity}
            </label>
            <Stepper
              id={ids.qty}
              value={quantity}
              onChange={changed(setQuantity)}
              less={en.items.less}
              more={en.items.more}
              invalid={error === "quantity"}
              describedBy={describedBy}
            />
          </div>
        </div>
        <p id={ids.error} role="alert" className={errorText}>
          {error && errorTexts[error]}
        </p>
        {people.length > 0 && (
          <div
            role="group"
            aria-labelledby={ids.who}
            className="flex flex-col gap-2"
          >
            <span id={ids.who} className={labelText}>
              {en.items.forWho}
            </span>
            <FaceToggles
              people={people}
              look={look}
              isOn={(id) => assigned.includes(id)}
              onToggle={(id) =>
                setAssigned((a) =>
                  a.includes(id) ? a.filter((x) => x !== id) : [...a, id],
                )
              }
              everyone={{
                on: everyone,
                label: en.items.all,
                onToggle: () =>
                  setAssigned(everyone ? [] : people.map((p) => p.id)),
              }}
            />
          </div>
        )}
        {sum.ok && sum.item.quantity > 1 && (
          <p className={detailText}>
            {fill(en.items.sum, {
              quantity: sum.item.quantity,
              price: money(sum.item.unitPrice),
              total: `${currency} ${money(sum.item.unitPrice * sum.item.quantity)}`,
            })}
          </p>
        )}
        <p role="status" className={`${detailText} empty:hidden`}>
          {added && fill(en.items.added, { name: added })}
        </p>
        <div className="flex gap-2">
          {start ? (
            <>
              {onDelete && (
                <button
                  type="button"
                  onClick={onDelete}
                  className={sheetDanger}
                >
                  {en.common.delete}
                </button>
              )}
              <button type="submit" className={sheetMain}>
                {en.common.save}
              </button>
            </>
          ) : (
            <>
              <button type="submit" className={sheetQuiet}>
                {en.common.save}
              </button>
              <button
                type="button"
                onClick={() => submit(true)}
                className={sheetMain}
              >
                {en.items.saveAndAdd}
              </button>
            </>
          )}
        </div>
      </form>
    </Sheet>
  );
}

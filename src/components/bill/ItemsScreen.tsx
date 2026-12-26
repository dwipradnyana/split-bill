"use client";

import { useEffect, useRef, useState } from "react";
import { StickyActionBar } from "@/components/StickyActionBar";
import { Empty, SaysTitle, Title, Toast } from "@/components/ui/Parts";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Screen } from "@/components/ui/Screen";
import { StepHeader } from "@/components/ui/StepHeader";
import { card, detailText } from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  addItem,
  itemsSubtotal,
  looksOf,
  removedItem,
  removeItem,
  restoreItem,
  toggleAssignment,
  toggleEveryone,
  unassignedItems,
  updateItem,
  type Look,
  type RemovedItem,
  type StoredBill,
} from "@/lib/bill";
import type { Item } from "@/lib/calc";
import { newId } from "@/lib/id";
import { formatAmount } from "@/lib/money";
import { useBill } from "./BillProvider";
import { inputText } from "./extrasText";
import { FaceToggles } from "./FaceToggles";
import { ItemSheet, type ItemFields } from "./ItemSheet";

/** Items (step 2, "What's on the bill?"): add items, tap who had them (FR-7 – FR-12). */
export function ItemsScreen() {
  const { bill, update, latest } = useBill();
  // null = closed, "new" = adding, otherwise the id being edited.
  const [editing, setEditing] = useState<string | null>(null);
  const [deleted, setDeleted] = useState<RemovedItem | null>(null);
  // Items that needed someone when they showed up stay on top, so a card
  // never jumps away while its people are being tapped.
  const [onTop, setOnTop] = useState<readonly string[]>(() =>
    unassignedItems(bill).map((i) => i.id),
  );
  // The screen stays in memory after leaving it. Undo is only for the item
  // just deleted, so that ends; what is on top is decided again.
  useEffect(
    () => () => {
      const now = latest();
      setDeleted(null);
      if (now) setOnTop(unassignedItems(now).map((i) => i.id));
    },
    [latest],
  );
  const listRef = useRef<HTMLUListElement>(null);
  const money = (n: number) => formatAmount(n, bill.currency);
  const look = looksOf(bill.people);
  const open = unassignedItems(bill);
  const editingItem = bill.items.find((i) => i.id === editing);
  const isEmpty = bill.items.length === 0;
  const items = [
    ...bill.items.filter((i) => onTop.includes(i.id)),
    ...bill.items.filter((i) => !onTop.includes(i.id)),
  ];

  function save(fields: ItemFields) {
    if (editingItem) {
      update((b) => updateItem(b, editingItem.id, fields));
    } else {
      const id = newId();
      update((b) => addItem(b, { id, ...fields }));
      if (fields.assignedTo.length === 0) setOnTop((ids) => [...ids, id]);
    }
    setDeleted(null);
  }

  /** The button counts what is left; tapping it goes there. */
  function showNext() {
    const target = listRef.current?.querySelector<HTMLElement>(
      `[data-item="${items.find((i) => i.assignedTo.length === 0)?.id}"]`,
    );
    target?.scrollIntoView({ block: "center" });
    target
      ?.querySelector<HTMLElement>("[aria-pressed]")
      ?.focus({ preventScroll: true });
  }

  return (
    <Screen color="items">
      <main className="flex flex-1 flex-col gap-3 px-4 pt-4">
        <StepHeader step={2} backHref="/bill/setup" />

        {isEmpty ? (
          <SaysTitle
            title={en.items.title}
            says={en.items.saysEmpty}
            pose="hungry"
          />
        ) : (
          <Title title={en.items.title} pose={open.length ? "think" : "happy"}>
            <p
              className="flex flex-wrap items-baseline gap-x-2"
              aria-live="polite"
            >
              <span className="font-display text-amount font-semibold">
                {bill.currency} {money(itemsSubtotal(bill))}
              </span>{" "}
              <span className="text-detail font-medium">
                {bill.items.length === 1
                  ? en.items.itemOne
                  : fill(en.items.itemOther, { n: bill.items.length })}
              </span>
            </p>
          </Title>
        )}
        <div className="workspace">
          {isEmpty ? (
            <Empty title={en.items.emptyTitle} body={en.items.emptyBody} />
          ) : (
            <ul ref={listRef} className="flex flex-col gap-2">
              {items.map((item) => (
                <li key={item.id} data-item={item.id}>
                  <ItemCard
                    bill={bill}
                    item={item}
                    look={look}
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
            <div role="status">
              {deleted && (
                <Toast
                  action={en.items.undo}
                  onAction={() => {
                    update((b) => restoreItem(b, deleted));
                    setDeleted(null);
                  }}
                >
                  {fill(en.items.deleted, { name: deleted.item.name })}
                </Toast>
              )}
            </div>
            {isEmpty ? (
              <PrimaryAction icon="plus" onClick={() => setEditing("new")}>
                {en.items.add}
              </PrimaryAction>
            ) : (
              <div className="flex gap-2">
                <PrimaryAction
                  second
                  icon="plus"
                  className="shrink-0"
                  onClick={() => setEditing("new")}
                >
                  {en.items.add}
                </PrimaryAction>
                {open.length > 0 ? (
                  <PrimaryAction
                    second
                    className="min-w-0 flex-1"
                    onClick={showNext}
                  >
                    {fill(en.items.waiting, { n: open.length })}
                  </PrimaryAction>
                ) : (
                  <PrimaryAction href="/bill/extras" className="min-w-0 flex-1">
                    {en.items.next}
                  </PrimaryAction>
                )}
              </div>
            )}
          </StickyActionBar>

          {editing && (
            <ItemSheet
              key={editing}
              currency={bill.currency}
              people={bill.people}
              look={look}
              start={
                editingItem && {
                  name: editingItem.name,
                  price: inputText(editingItem.unitPrice, bill.currency),
                  quantity: String(editingItem.quantity),
                  assignedTo: editingItem.assignedTo,
                }
              }
              onClose={() => setEditing(null)}
              onSave={(fields, another) => {
                save(fields);
                if (!another) setEditing(null);
              }}
              onDelete={
                editingItem
                  ? () => {
                      setDeleted(removedItem(bill, editingItem.id));
                      update((b) => removeItem(b, editingItem.id));
                      setEditing(null);
                    }
                  : undefined
              }
            />
          )}
        </div>
      </main>
    </Screen>
  );
}

function ItemCard({
  bill,
  item,
  look,
  money,
  onEdit,
  onToggle,
  onEveryone,
}: {
  bill: StoredBill;
  item: Item;
  look: (id: string) => Look;
  money: (n: number) => string;
  onEdit: () => void;
  onToggle: (personId: string) => void;
  onEveryone: () => void;
}) {
  const total = item.unitPrice * item.quantity;
  const assigned = item.assignedTo;
  const nobody = assigned.length === 0;
  const qty =
    item.quantity > 1 ? `${item.quantity} × ${money(item.unitPrice)}` : "";
  const who = nobody
    ? en.items.unassigned
    : assigned.length === 1
      ? bill.people.find((p) => p.id === assigned[0])?.name
      : fill(en.items.each, {
          amount: money(Math.round(total / assigned.length)),
        });
  return (
    <article
      className={`${card} gap-2 border-2 border-dashed px-3.5 py-2.5 ${
        nobody ? "border-warn-fg" : "border-transparent"
      }`}
    >
      <button
        type="button"
        onClick={onEdit}
        className="flex min-h-11 w-full items-start justify-between gap-2 text-left"
      >
        <span className="flex min-w-0 flex-col">
          <span className="sr-only">
            {fill(en.items.editNamed, { name: item.name })}.
          </span>
          <span aria-hidden="true" className="text-body truncate font-bold">
            {item.name}
          </span>
          <span
            className={
              nobody ? "text-warn-fg text-detail font-bold" : detailText
            }
          >
            {[qty, who].filter(Boolean).join(" · ")}
          </span>
        </span>{" "}
        <span className="font-display text-head shrink-0 font-semibold">
          {money(total)}
        </span>
      </button>
      <FaceToggles
        people={bill.people}
        look={look}
        isOn={(id) => assigned.includes(id)}
        onToggle={onToggle}
        labelFor={(name) => fill(en.items.assignTo, { name, item: item.name })}
        everyone={{
          on: bill.people.length > 0 && assigned.length === bill.people.length,
          label: fill(en.items.everyoneHad, { item: item.name }),
          onToggle: onEveryone,
        }}
      />
    </article>
  );
}

"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { StickyActionBar } from "@/components/StickyActionBar";
import { Critter } from "@/components/mascot/Critter";
import { Icon } from "@/components/ui/Icon";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { ConfirmSheet, Sheet } from "@/components/ui/Sheet";
import { StepHeader } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { fill, people as peopleLabel } from "@/i18n/fill";
import {
  addPerson,
  animalFor,
  assignmentCount,
  changeCurrency,
  displayTitle,
  formatBillDate,
  recordFriend,
  removePerson,
  renamePerson,
  suggestFriends,
  type Friend,
  type NameResult,
  type StoredBill,
} from "@/lib/bill";
import { newId } from "@/lib/id";
import { listFriends, setSetting } from "@/lib/storage/db";
import { saveFriend } from "@/lib/storage/pending";
import { useBill } from "./BillProvider";
import { CurrencySheet, currencyLabel } from "./CurrencySheet";

function nameError(
  r: Extract<NameResult, { ok: false }>,
  name: string,
): string {
  return r.reason === "empty"
    ? en.errors.nameEmpty
    : fill(en.errors.nameTaken, { name: name.trim() });
}

/** Setup (step 1): title, date, currency and people (FR-1 – FR-5). */
export function SetupScreen() {
  const { bill, update } = useBill();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const ids = { title: useId(), date: useId(), name: useId(), error: useId() };

  useEffect(() => {
    listFriends().then(setFriends, () => setFriends([]));
  }, []);

  /** Saves the name for quick reuse (FR-4). */
  async function remember(raw: string) {
    const friend = recordFriend(friends, raw, Date.now(), newId);
    if (!friend) return;
    setFriends((fs) => [...fs.filter((f) => f.id !== friend.id), friend]);
    await saveFriend(friend).catch(() => undefined);
  }

  function add(raw: string) {
    const r = addPerson(bill, raw, newId());
    if (!r.ok) {
      setError(nameError(r, raw));
      return false;
    }
    update(() => r.bill);
    setError(null);
    void remember(raw);
    return true;
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (add(name)) setName("");
  }

  const suggestions = suggestFriends(
    friends,
    bill.people.map((p) => p.name),
    name,
  ).slice(0, 8);
  const editingPerson = bill.people.find((p) => p.id === editing) ?? null;

  return (
    <main className="flex flex-1 flex-col px-4 pt-4">
      <StepHeader step={1} backHref="/" backLabel={en.common.backHome} />

      <div className="px-1 pt-[22px] pb-[18px]">
        <label
          htmlFor={ids.title}
          className="text-muted text-[13px] font-semibold"
        >
          {en.setup.titleLabel}
        </label>
        <input
          id={ids.title}
          value={bill.title}
          onChange={(e) => update((b) => ({ ...b, title: e.target.value }))}
          placeholder={displayTitle({ title: "", date: bill.date })}
          enterKeyHint="done"
          className="font-display placeholder:text-muted mt-1 block w-full bg-transparent text-[28px] font-extrabold tracking-[-0.03em] outline-none"
        />
        <div className="mt-3.5 flex flex-wrap gap-2">
          <label className="bg-card relative flex h-10 items-center rounded-full px-3.5 text-sm font-semibold">
            <span className="sr-only">{en.setup.date}</span>
            <span aria-hidden="true">{formatBillDate(bill.date)}</span>
            <input
              id={ids.date}
              type="date"
              value={bill.date}
              required
              onChange={(e) =>
                e.target.value &&
                update((b) => ({ ...b, date: e.target.value }))
              }
              className="absolute inset-0 opacity-0"
            />
          </label>
          <button
            type="button"
            onClick={() => setCurrencyOpen(true)}
            aria-label={`${en.setup.currency}: ${currencyLabel(bill.currency)}`}
            className="bg-card flex h-10 items-center gap-1 rounded-full px-3.5 text-sm font-semibold"
          >
            {currencyLabel(bill.currency)}
            <Icon name="chevronDown" size={16} />
          </button>
        </div>
      </div>

      <section className="bg-card flex flex-col gap-4 rounded-[28px] p-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-xl font-bold tracking-[-0.02em]">
            {en.setup.whoIsIn}
          </h2>
          <span className="text-muted text-[13px]">
            {peopleLabel(bill.people.length)}
          </span>
        </div>

        {bill.people.length === 0 ? (
          <p className="text-muted text-sm">{en.setup.noPeople}</p>
        ) : (
          <ul className="grid grid-cols-4 gap-2 text-center">
            {bill.people.map((p, i) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => setEditing(p.id)}
                  className="flex w-full flex-col items-center gap-1.5"
                >
                  <Critter kind={animalFor(p, i)} size={58} />
                  <span className="sr-only">
                    {fill(en.setup.editPerson, { name: p.name })}
                  </span>
                  <span
                    aria-hidden="true"
                    className="w-full truncate text-[13px] font-semibold"
                  >
                    {p.name}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={onSubmit} className="flex gap-2">
          <label htmlFor={ids.name} className="sr-only">
            {en.setup.addName}
          </label>
          <input
            id={ids.name}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setError(null);
            }}
            placeholder={en.setup.addName}
            autoComplete="off"
            enterKeyHint="enter"
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? ids.error : undefined}
            className="border-line placeholder:text-muted h-12 min-w-0 flex-1 rounded-full border-[1.5px] bg-transparent px-[18px] text-base outline-none focus:border-current"
          />
          <button
            type="submit"
            aria-label={en.setup.addPerson}
            className="bg-fg text-bg grid size-12 shrink-0 place-items-center rounded-full"
          >
            <Icon name="plus" strokeWidth={2.4} />
          </button>
        </form>
        <p
          id={ids.error}
          role="alert"
          className="text-warn -mt-2 min-h-0 text-[13px] font-semibold empty:hidden"
        >
          {error}
        </p>

        {suggestions.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="text-muted text-xs font-semibold tracking-[0.08em] uppercase">
              {en.setup.quickAdd}
            </span>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => add(f.name)}
                  aria-label={fill(en.setup.quickAddName, { name: f.name })}
                  className="bg-soft text-ink h-10 rounded-full px-4 text-sm font-bold"
                >
                  + {f.name}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <StickyActionBar>
        <PrimaryAction
          href="/bill/items"
          disabled={bill.people.length === 0}
          disabledReason={en.setup.needPeople}
        >
          {en.setup.next}
        </PrimaryAction>
      </StickyActionBar>

      <CurrencySheet
        open={currencyOpen}
        current={bill.currency}
        onClose={() => setCurrencyOpen(false)}
        onPick={(code) => {
          setCurrencyOpen(false);
          update((b) => changeCurrency(b, code));
          void setSetting("lastCurrency", code).catch(() => undefined);
        }}
      />

      {editingPerson && (
        <PersonSheet
          key={editingPerson.id}
          bill={bill}
          personId={editingPerson.id}
          onClose={() => setEditing(null)}
          onRename={(raw) => {
            const r = renamePerson(bill, editingPerson.id, raw);
            if (!r.ok) return nameError(r, raw);
            update(() => r.bill);
            void remember(raw);
            setEditing(null);
            return null;
          }}
          onRemove={() => {
            update((b) => removePerson(b, editingPerson.id));
            setEditing(null);
          }}
        />
      )}
    </main>
  );
}

/** Rename or remove one person (FR-3). Removing always asks first. */
function PersonSheet({
  bill,
  personId,
  onClose,
  onRename,
  onRemove,
}: {
  bill: StoredBill;
  personId: string;
  onClose: () => void;
  onRename: (name: string) => string | null;
  onRemove: () => void;
}) {
  const person = bill.people.find((p) => p.id === personId)!;
  const [name, setName] = useState(person.name);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const inputId = useId();
  const count = assignmentCount(bill, personId);

  if (confirming) {
    return (
      <ConfirmSheet
        open
        title={en.setup.removePerson}
        message={
          count > 0
            ? fill(en.setup.removeConfirmItems, { name: person.name, n: count })
            : fill(en.setup.removeConfirm, { name: person.name })
        }
        confirmLabel={en.common.remove}
        onConfirm={onRemove}
        onClose={onClose}
      />
    );
  }

  return (
    <Sheet
      open
      onClose={onClose}
      title={fill(en.setup.editPerson, { name: person.name })}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          setError(onRename(name));
        }}
        className="flex flex-col gap-3"
      >
        <label
          htmlFor={inputId}
          className="text-muted px-2 text-[13px] font-semibold"
        >
          {en.setup.personName}
        </label>
        <input
          id={inputId}
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setError(null);
          }}
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          className="bg-card h-12 rounded-full px-[18px] text-base outline-none"
        />
        {error && (
          <p role="alert" className="text-warn px-2 text-[13px] font-semibold">
            {error}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="bg-card text-warn h-12 rounded-full font-bold"
          >
            {en.setup.removePerson}
          </button>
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

"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { StickyActionBar } from "@/components/StickyActionBar";
import { AnimalPicker } from "@/components/mascot/AnimalPicker";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Critter } from "@/components/mascot/Critter";
import { Icon } from "@/components/ui/Icon";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Screen } from "@/components/ui/Screen";
import { ConfirmSheet, Sheet } from "@/components/ui/Sheet";
import { StepHeader } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  addPerson,
  nameKey,
  setPersonPayTo,
  animalFor,
  animalStyle,
  assignmentCount,
  changeCurrency,
  displayTitle,
  formatBillDate,
  friendAnimal,
  nextAnimal,
  recordFriend,
  removePerson,
  renamePerson,
  setPersonAnimal,
  suggestFriends,
  type AnimalKind,
  type Friend,
  type NameResult,
  type StoredBill,
} from "@/lib/bill";
import { newId } from "@/lib/id";
import { listFriends, setSetting } from "@/lib/storage/db";
import { saveFriend } from "@/lib/storage/pending";
import { receiptNotice } from "./receiptNotice";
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

const fieldBox =
  "border-line bg-field text-card-fg rounded-2xl border-2 text-left";
const smallLabel = "text-card-sub text-[11px] font-extrabold uppercase";

/** Setup (step 1, "Who was there?"): title, date, currency, people (FR-1 – FR-5, FR-3b). */
export function SetupScreen() {
  const { bill, update } = useBill();
  const notice = receiptNotice(bill);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [currencyOpen, setCurrencyOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  // null = the next free animal; set when the owner picks one.
  const [picked, setPicked] = useState<AnimalKind | null>(null);
  const ids = { title: useId(), date: useId(), name: useId(), error: useId() };
  const animal = picked ?? nextAnimal(bill.people.map((p) => p.animal));

  useEffect(() => {
    listFriends().then(setFriends, () => setFriends([]));
  }, []);

  /** Saves the name and its animal for quick reuse (FR-4, FR-3b). */
  async function remember(raw: string, kind?: AnimalKind) {
    const friend = recordFriend(friends, raw, Date.now(), newId, kind);
    if (!friend) return;
    setFriends((fs) => [...fs.filter((f) => f.id !== friend.id), friend]);
    await saveFriend(friend).catch(() => undefined);
  }

  function add(raw: string, kind: AnimalKind) {
    const personId = newId();
    const r = addPerson(bill, raw, personId, kind);
    if (!r.ok) {
      setError(nameError(r, raw));
      return false;
    }
    // Saved payment details come along (payment-info design).
    const saved = friends.find((f) => nameKey(f.name) === nameKey(raw))?.payTo;
    update(() => (saved ? setPersonPayTo(r.bill, personId, saved) : r.bill));
    setError(null);
    setPicked(null);
    void remember(raw, kind);
    return true;
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    // A typed name that matches a saved friend brings their animal,
    // unless the owner picked a different one (FR-3b).
    const kind = picked ?? friendAnimal(friends, name) ?? animal;
    if (add(name, kind)) setName("");
  }

  const suggestions = suggestFriends(
    friends,
    bill.people.map((p) => p.name),
    name,
  ).slice(0, 8);
  const editingPerson = bill.people.find((p) => p.id === editing) ?? null;

  return (
    <Screen color="setup">
      <main className="flex flex-1 flex-col gap-3 px-4 pt-[18px]">
        <StepHeader step={1} backHref="/new" />

        <div className="flex items-end justify-between gap-1">
          <h1 className="font-display mb-3 ml-1 text-[36px] leading-[1.02] font-bold">
            {en.setup.titleTop}
            <br />
            {en.setup.titleBottom}
          </h1>
          <BillToucan pose="think" size={112} />
        </div>

        {notice && bill.people.length === 0 && (
          <p
            role="status"
            className="bg-card text-card-fg shadow-chunk rounded-[22px] px-4 py-3 text-sm font-bold"
          >
            {notice}
          </p>
        )}

        <section className="bg-card text-card-fg shadow-chunk flex flex-col gap-2.5 rounded-[26px] p-3.5">
          <label
            htmlFor={ids.title}
            className="text-card-sub text-[13px] font-extrabold"
          >
            {en.setup.titleLabel}
          </label>
          <input
            id={ids.title}
            value={bill.title}
            onChange={(e) => update((b) => ({ ...b, title: e.target.value }))}
            placeholder={displayTitle({ title: "", date: bill.date })}
            enterKeyHint="done"
            className={`${fieldBox} font-display placeholder:text-card-sub h-[50px] px-4 text-[19px] font-semibold outline-none focus:border-current`}
          />
          <div className="grid grid-cols-2 gap-2">
            <label
              className={`${fieldBox} relative flex h-14 flex-col justify-center px-3.5`}
            >
              <span className={smallLabel}>{en.setup.date}</span>
              <span className="text-[15px] font-extrabold" aria-hidden="true">
                {formatBillDate(bill.date)}
              </span>
              <input
                id={ids.date}
                type="date"
                value={bill.date}
                required
                aria-label={en.setup.date}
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
              className={`${fieldBox} flex h-14 items-center justify-between pr-3 pl-3.5`}
            >
              <span className="flex min-w-0 flex-col">
                <span className={smallLabel}>{en.setup.currency}</span>{" "}
                <span className="truncate text-[15px] font-extrabold">
                  {currencyLabel(bill.currency)}
                </span>
              </span>
              <Icon name="chevronDown" size={18} />
            </button>
          </div>
          <span className="text-card-sub text-xs font-bold">
            {en.setup.currencyNote}
          </span>
        </section>

        {bill.people.length > 0 && (
          <ul className="grid grid-cols-2 gap-2.5">
            {bill.people.map((p, i) => {
              const kind = animalFor(p, i);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => setEditing(p.id)}
                    style={{ background: animalStyle(kind).card }}
                    className="flex w-full items-center gap-2.5 rounded-[22px] py-2.5 pr-3 pl-2.5 text-left text-[#1C1530] shadow-[0_5px_0_rgba(28,21,48,0.22)]"
                  >
                    <Critter kind={kind} size={48} bg="#FFF6E9" />
                    <span className="flex min-w-0 flex-col">
                      <span className="sr-only">
                        {fill(en.setup.editPerson, { name: p.name })}
                      </span>
                      <span
                        aria-hidden="true"
                        className="font-display truncate text-lg font-semibold"
                      >
                        {p.name}
                      </span>
                      {i === 0 && (
                        <span className="text-[11px] font-extrabold">
                          {en.setup.paysByDefault}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <section className="bg-card text-card-fg shadow-chunk flex flex-col gap-2.5 rounded-[26px] p-3.5">
          {bill.people.length === 0 && (
            <p className="text-card-sub text-sm font-bold">
              {en.setup.noPeople}
            </p>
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
              className="border-line bg-field placeholder:text-card-sub h-[50px] min-w-0 flex-1 rounded-full border-2 px-[18px] text-base font-bold outline-none focus:border-current"
            />
            <button
              type="submit"
              aria-label={en.setup.addPerson}
              className="bg-card-fg text-card grid size-[50px] shrink-0 place-items-center rounded-full"
            >
              <Icon name="plus" strokeWidth={2.6} />
            </button>
          </form>
          <p
            id={ids.error}
            role="alert"
            className="text-bad-fg -mt-1 text-[13px] font-extrabold empty:hidden"
          >
            {error}
          </p>
          <span className="text-card-sub text-xs font-extrabold">
            {en.setup.animalHint}
          </span>
          <AnimalPicker
            label={en.setup.animalGroup}
            value={animal}
            onChange={setPicked}
          />

          {suggestions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-card-sub text-[13px] font-extrabold">
                {en.setup.quickAdd}
              </span>
              {suggestions.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => add(f.name, f.animal ?? animal)}
                  aria-label={fill(en.setup.quickAddName, { name: f.name })}
                  className="border-line bg-field flex h-10 items-center gap-1.5 rounded-full border-2 pr-3.5 pl-1.5 text-sm font-extrabold"
                >
                  <Critter kind={f.animal ?? animal} size={28} bg="#FFF6E9" />
                  {f.name}
                </button>
              ))}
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
            onSave={(raw, kind) => {
              const r = renamePerson(bill, editingPerson.id, raw);
              if (!r.ok) return nameError(r, raw);
              update(() => setPersonAnimal(r.bill, editingPerson.id, kind));
              void remember(raw, kind);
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
    </Screen>
  );
}

/** Rename, change the animal of, or remove one person (FR-3, FR-3b). */
function PersonSheet({
  bill,
  personId,
  onClose,
  onSave,
  onRemove,
}: {
  bill: StoredBill;
  personId: string;
  onClose: () => void;
  onSave: (name: string, animal: AnimalKind) => string | null;
  onRemove: () => void;
}) {
  const index = bill.people.findIndex((p) => p.id === personId);
  const person = bill.people[index];
  const [name, setName] = useState(person.name);
  const [animal, setAnimal] = useState<AnimalKind>(animalFor(person, index));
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
          setError(onSave(name, animal));
        }}
        className="flex flex-col gap-3"
      >
        <label
          htmlFor={inputId}
          className="text-card-sub px-2 text-[13px] font-extrabold"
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
          className="border-line bg-field h-12 rounded-full border-2 px-[18px] text-base font-bold outline-none focus:border-current"
        />
        {error && (
          <p
            role="alert"
            className="text-bad-fg px-2 text-[13px] font-extrabold"
          >
            {error}
          </p>
        )}
        <AnimalPicker
          label={fill(en.setup.animalFor, { name: person.name })}
          value={animal}
          onChange={setAnimal}
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setConfirming(true)}
            className="bg-field text-bad-fg font-display h-12 rounded-full text-[17px] font-semibold"
          >
            {en.setup.removePerson}
          </button>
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

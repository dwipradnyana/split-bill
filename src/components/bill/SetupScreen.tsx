"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { StickyActionBar } from "@/components/StickyActionBar";
import { Critter, Sitter } from "@/components/mascot/Critter";
import { Icon } from "@/components/ui/Icon";
import { SaysTitle, ScreenNote, SettingRow } from "@/components/ui/Parts";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Screen } from "@/components/ui/Screen";
import { ConfirmSheet } from "@/components/ui/Sheet";
import { StepHeader } from "@/components/ui/StepHeader";
import { card, detailText, errorText, field } from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  addPerson,
  assignmentCount,
  changeCurrency,
  findFriend,
  formatBillDate,
  lookFor,
  looksOf,
  nextAnimal,
  normalizeName,
  removePerson,
  renamePerson,
  setPersonLook,
  setPersonPayTo,
  suggestFriends,
  type Look,
  type NameResult,
} from "@/lib/bill";
import { newId } from "@/lib/id";
import { setSetting } from "@/lib/storage/db";
import { useBill } from "./BillProvider";
import { DetailsSheet } from "./DetailsSheet";
import { PersonSheet } from "./PersonSheet";
import { receiptNotice } from "./receiptNotice";
import { useFriends } from "./useFriends";

/** Seats in one row at the table. */
const ROW = 4;
const FULL_HOUSE = 8;

function nameError(
  r: Extract<NameResult, { ok: false }>,
  name: string,
): string {
  return r.reason === "empty"
    ? en.errors.nameEmpty
    : fill(en.errors.nameTaken, { name: name.trim() });
}

function saysFor(n: number): string {
  if (n === 0) return en.setup.saysEmpty;
  if (n === 1) return en.setup.saysOne;
  return fill(n === FULL_HOUSE ? en.setup.saysFull : en.setup.saysSome, { n });
}

/** Setup (step 1, "Who was there?"): people, then the bill's details (FR-1 – FR-5, FR-3b). */
export function SetupScreen() {
  const { bill, update } = useBill();
  const { friends, remember, savePayTo } = useFriends();
  const notice = receiptNotice(bill);
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const ids = { name: useId(), error: useId() };
  const nameRef = useRef<HTMLInputElement>(null);
  const [arriving, setArriving] = useState<string | null>(null);
  const count = bill.people.length;
  const next = nextAnimal(bill.people.map((p) => p.animal));
  const look = looksOf(bill.people);

  /** A saved friend brings their look and payment details along. */
  function add(raw: string) {
    const personId = newId();
    const friend = findFriend(friends, raw);
    const looks: Look = {
      kind: friend?.animal ?? next,
      ...(friend?.wear ? { wear: friend.wear } : {}),
    };
    const r = addPerson(bill, raw, personId, looks.kind, looks.wear);
    if (!r.ok) {
      setError(nameError(r, raw));
      return false;
    }
    const payTo = friend?.payTo;
    update(() => (payTo ? setPersonPayTo(r.bill, personId, payTo) : r.bill));
    setError(null);
    setArriving(personId);
    remember(raw, looks);
    return true;
  }

  /** Adds the name in the field. False when it can't be added. */
  function addTyped(): boolean {
    if (!add(name)) return false;
    setName("");
    return true;
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    addTyped();
  }

  /** A name typed but not added yet comes along instead of being lost. */
  function onNext(e: { preventDefault: () => void }) {
    if (!normalizeName(name) || addTyped()) return;
    e.preventDefault();
    nameRef.current?.focus();
  }

  const suggestions = suggestFriends(
    friends,
    bill.people.map((p) => p.name),
    name,
  ).slice(0, 8);
  const person = (id: string | null) => bill.people.find((p) => p.id === id);
  const editingPerson = person(editing);
  const removingPerson = person(removing);
  const removeCount = removingPerson
    ? assignmentCount(bill, removingPerson.id)
    : 0;
  const compact = count > ROW;
  const rows = Array.from({ length: Math.max(1, Math.ceil(count / ROW)) });

  return (
    <Screen color="setup">
      <main className="flex flex-1 flex-col gap-3 px-4 pt-4">
        <StepHeader step={1} backHref="/" />

        <SaysTitle
          title={en.setup.title}
          says={saysFor(count)}
          pose={count === 0 ? "wave" : count === FULL_HOUSE ? "party" : "think"}
        />
        <div className="workspace">
          {notice && count === 0 && <ScreenNote kind="ok">{notice}</ScreenNote>}

          <section className="flex flex-col gap-3">
            {rows.map((_, r) => {
              const seated = bill.people.slice(r * ROW, (r + 1) * ROW);
              return (
                <div key={r} className="relative flex flex-col">
                  {/* The table top starts where the chairs end. */}
                  <div
                    className={`bg-card shadow-card rounded-card absolute inset-x-0 bottom-0 ${compact || !count ? "top-0" : "top-[96px]"}`}
                  />
                  {count > 0 && (
                    <ul
                      className={`relative grid ${compact ? "pt-3" : ""}`}
                      style={{
                        gridTemplateColumns: `repeat(${seated.length}, minmax(0, 1fr))`,
                      }}
                    >
                      {seated.map((p) => (
                        <li
                          key={p.id}
                          data-arriving={p.id === arriving || undefined}
                          onAnimationEnd={(e) => {
                            if (e.animationName === "welcome-friend")
                              setArriving((id) => (id === p.id ? null : id));
                          }}
                          className="min-w-0"
                        >
                          <button
                            type="button"
                            onClick={() => setEditing(p.id)}
                            className="flex w-full flex-col items-center"
                          >
                            {compact ? (
                              <Critter {...look(p.id)} size={40} />
                            ) : (
                              <Sitter {...look(p.id)} size={72} />
                            )}
                            <span className="text-card-fg flex min-h-9 w-full flex-col items-center px-1 pt-1.5 pb-2">
                              <span className="sr-only">
                                {fill(en.setup.editPerson, {
                                  name: p.name,
                                })}{" "}
                              </span>
                              <span
                                aria-hidden="true"
                                className="text-detail max-w-full truncate font-bold"
                              >
                                {p.name}
                              </span>
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  {r === rows.length - 1 && (
                    <div
                      className={`text-card-fg relative flex flex-col gap-3 px-4 pb-4 ${count ? "pt-1" : "pt-4"}`}
                    >
                      <form
                        onSubmit={onSubmit}
                        className="flex flex-col gap-1.5"
                      >
                        <div className="flex gap-2">
                          <label htmlFor={ids.name} className="sr-only">
                            {en.setup.addName}
                          </label>
                          <input
                            ref={nameRef}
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
                            className={field}
                          />
                          <button
                            type="submit"
                            aria-label={en.setup.addPerson}
                            className="bg-card-fg text-card grid size-12 shrink-0 place-items-center rounded-full"
                          >
                            <Icon name="plus" size={22} strokeWidth={2.6} />
                          </button>
                        </div>
                        <p
                          id={ids.error}
                          role="alert"
                          className={`${errorText} pl-1`}
                        >
                          {error}
                        </p>
                      </form>
                      {suggestions.length > 0 && (
                        <div className="flex flex-col gap-2">
                          <span className={detailText}>
                            {en.setup.quickAdd}
                          </span>
                          <div className="flex flex-wrap gap-2">
                            {suggestions.map((f) => (
                              <button
                                key={f.id}
                                type="button"
                                onClick={() => {
                                  // Typing only narrowed the list down to this.
                                  if (add(f.name)) setName("");
                                }}
                                aria-label={fill(en.setup.quickAddName, {
                                  name: f.name,
                                })}
                                className="border-line bg-field text-detail flex h-11 max-w-full items-center gap-2 rounded-full border-2 pr-3 pl-1 font-semibold"
                              >
                                <Critter
                                  kind={f.animal ?? next}
                                  wear={f.wear}
                                  size={34}
                                />
                                <span className="truncate">{f.name}</span>
                                <Icon name="plus" size={16} strokeWidth={2.6} />
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </section>

          <section className={`${card} px-4 py-1`}>
            <SettingRow
              prefix={en.setup.details}
              title={bill.title.trim() || en.setup.newBill}
              sub={`${formatBillDate(bill.date)} · ${bill.currency}`}
              value={en.setup.detailsEdit}
              onClick={() => setDetailsOpen(true)}
            />
          </section>

          <StickyActionBar>
            <PrimaryAction
              href="/bill/items"
              onNavigate={onNext}
              disabled={count === 0 && !normalizeName(name)}
              disabledReason={en.setup.needPeople}
            >
              {en.setup.next}
            </PrimaryAction>
          </StickyActionBar>

          {detailsOpen && (
            <DetailsSheet
              details={bill}
              onClose={() => setDetailsOpen(false)}
              onSave={({ title, date, currency }) => {
                if (currency !== bill.currency)
                  void setSetting("lastCurrency", currency).catch(
                    () => undefined,
                  );
                update((b) => ({
                  ...changeCurrency(b, currency),
                  title,
                  date,
                }));
                setDetailsOpen(false);
              }}
            />
          )}

          {editingPerson && (
            <PersonSheet
              key={editingPerson.id}
              name={editingPerson.name}
              look={lookFor(editingPerson, bill.people.indexOf(editingPerson))}
              payTo={bill.payTo?.[editingPerson.id] ?? []}
              removeLabel={en.common.remove}
              onClose={() => setEditing(null)}
              onSave={(raw, newLook) => {
                const r = renamePerson(bill, editingPerson.id, raw);
                if (!r.ok) return nameError(r, raw);
                update(() => setPersonLook(r.bill, editingPerson.id, newLook));
                remember(raw, newLook);
                setEditing(null);
                return null;
              }}
              onSavePay={(methods) =>
                savePayTo(editingPerson.id, editingPerson.name, methods)
              }
              onRemove={() => {
                setRemoving(editingPerson.id);
                setEditing(null);
              }}
            />
          )}

          {removingPerson && (
            <ConfirmSheet
              open
              title={fill(en.setup.removeTitle, { name: removingPerson.name })}
              message={
                removeCount === 0
                  ? en.setup.removeBody
                  : removeCount === 1
                    ? en.setup.removeItemOne
                    : fill(en.setup.removeItemOther, { n: removeCount })
              }
              picture={
                <Sitter {...look(removingPerson.id)} size={72} chair={false} />
              }
              keepLabel={fill(en.setup.keepPerson, {
                name: removingPerson.name,
              })}
              confirmLabel={en.common.remove}
              onClose={() => setRemoving(null)}
              onConfirm={() => {
                update((b) => removePerson(b, removingPerson.id));
                setRemoving(null);
              }}
            />
          )}
        </div>
      </main>
    </Screen>
  );
}

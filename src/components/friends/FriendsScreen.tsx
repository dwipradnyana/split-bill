"use client";

import { useEffect, useId, useState } from "react";
import { AnimalPicker } from "@/components/mascot/AnimalPicker";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Critter } from "@/components/mascot/Critter";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { ConfirmSheet, Sheet } from "@/components/ui/Sheet";
import { BackLink } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  animalFor,
  animalStyle,
  nameKey,
  renameFriend,
  sortFriends,
  type AnimalKind,
  type Friend,
  type PaymentMethod,
} from "@/lib/bill";
import { PaymentMethodsEditor } from "@/components/bill/PaymentMethodsEditor";
import { listFriends } from "@/lib/storage/db";
import { flushPending, removeFriend, saveFriend } from "@/lib/storage/pending";

/** Saved friends: search, rename, change the animal, or delete (FR-6, FR-3b). */
export function FriendsScreen() {
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState<Friend | null>(null);
  const [deleting, setDeleting] = useState<Friend | null>(null);
  const searchId = useId();

  useEffect(() => {
    flushPending()
      .catch(() => undefined)
      .then(listFriends)
      .then(
        (f) => setFriends(sortFriends(f)),
        () => setError(true),
      );
  }, []);

  async function save(friend: Friend) {
    try {
      await saveFriend(friend);
      setFriends((fs) =>
        sortFriends((fs ?? []).map((f) => (f.id === friend.id ? friend : f))),
      );
    } catch {
      setError(true);
    }
  }

  async function remove(friend: Friend) {
    setDeleting(null);
    try {
      await removeFriend(friend.id);
      setFriends((fs) => (fs ?? []).filter((f) => f.id !== friend.id));
    } catch {
      setError(true);
    }
  }

  const all = friends ?? [];
  // Keep each friend's position for the fallback animal, even when filtered.
  const shown = all
    .map((f, i) => ({ f, kind: animalFor(f, i) }))
    .filter(({ f }) => nameKey(f.name).includes(nameKey(query)));

  return (
    <Screen color="friends">
      <main className="flex flex-1 flex-col gap-3 px-4 pt-[18px] pb-6">
        <header className="flex items-center justify-between">
          <BackLink href="/" label={en.common.backHome} />
        </header>

        <div className="flex items-end justify-between">
          <div className="pb-2.5 pl-1">
            <h1 className="font-display text-[34px] leading-[1.02] font-bold">
              {en.friends.titleTop}
              <br />
              {en.friends.titleBottom}
            </h1>
            <p className="text-sub mt-1 text-sm font-bold">
              {all.length === 1
                ? en.friends.countOne
                : fill(en.friends.countOther, { n: all.length })}
            </p>
          </div>
          <BillToucan pose="wave" size={110} />
        </div>

        {error && (
          <p
            role="alert"
            className="bg-bad-bg text-bad-fg rounded-2xl px-4 py-3 text-sm font-bold"
          >
            {en.errors.storage}
          </p>
        )}

        {all.length > 0 && (
          <div className="bg-card text-card-fg flex h-[52px] items-center gap-2 rounded-full px-[18px]">
            <Icon name="search" size={20} className="text-card-sub" />
            <label htmlFor={searchId} className="sr-only">
              {en.friends.searchLabel}
            </label>
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={en.friends.search}
              autoComplete="off"
              className="placeholder:text-card-sub h-12 min-w-0 flex-1 bg-transparent text-base font-bold outline-none"
            />
          </div>
        )}

        {friends?.length === 0 && (
          <p className="bg-card text-card-sub shadow-chunk rounded-3xl p-4 font-bold">
            {en.friends.empty}
          </p>
        )}
        {all.length > 0 && shown.length === 0 && (
          <p className="bg-card text-card-sub rounded-3xl p-4 font-bold">
            {fill(en.friends.noMatch, { q: query.trim() })}
          </p>
        )}

        <ul className="flex flex-col gap-2">
          {shown.map(({ f, kind }) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => setEditing(f)}
                className="bg-card text-card-fg flex w-full items-center gap-2.5 rounded-[22px] py-2 pr-4 pl-2 text-left shadow-[0_4px_0_rgba(28,21,48,0.16)]"
              >
                <Critter kind={kind} size={44} bg={animalStyle(kind).tint} />
                <span className="sr-only">
                  {fill(en.friends.edit, { name: f.name })}.
                </span>
                <span className="min-w-0 flex-1">
                  <span
                    aria-hidden="true"
                    className="font-display block truncate text-[17px] font-semibold"
                  >
                    {f.name}
                  </span>
                  <span className="text-card-sub text-xs font-bold">
                    {f.uses === 1
                      ? en.friends.usedOne
                      : fill(en.friends.used, { n: f.uses })}
                  </span>
                </span>
                <Icon name="chevronRight" className="text-card-sub" />
              </button>
            </li>
          ))}
        </ul>

        {all.length > 0 && (
          <p className="text-sub mx-1 mt-auto text-[13px] leading-[1.45] font-bold">
            {en.friends.footer}
          </p>
        )}

        {editing && friends && (
          <EditFriendSheet
            key={editing.id}
            friend={editing}
            friends={friends}
            animal={animalFor(editing, friends.indexOf(editing))}
            onClose={() => setEditing(null)}
            onSave={(f) => {
              setEditing(null);
              void save(f);
            }}
            onDelete={() => {
              setDeleting(editing);
              setEditing(null);
            }}
          />
        )}

        <ConfirmSheet
          open={deleting !== null}
          title={en.common.delete}
          message={
            deleting
              ? fill(en.friends.deleteConfirm, { name: deleting.name })
              : ""
          }
          confirmLabel={en.common.delete}
          onConfirm={() => deleting && remove(deleting)}
          onClose={() => setDeleting(null)}
        />
      </main>
    </Screen>
  );
}

function EditFriendSheet({
  friend,
  friends,
  animal: startAnimal,
  onClose,
  onSave,
  onDelete,
}: {
  friend: Friend;
  friends: Friend[];
  animal: AnimalKind;
  onClose: () => void;
  onSave: (f: Friend) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(friend.name);
  const [animal, setAnimal] = useState<AnimalKind>(startAnimal);
  const [payTo, setPayTo] = useState<PaymentMethod[]>(friend.payTo ?? []);
  const [error, setError] = useState<string | null>(null);
  const inputId = useId();

  return (
    <Sheet
      open
      onClose={onClose}
      title={fill(en.friends.edit, { name: friend.name })}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const r = renameFriend(friends, friend.id, name);
          if (r.ok) {
            const saved: Friend = { ...r.friend, animal, payTo };
            if (payTo.length === 0) delete saved.payTo;
            onSave(saved);
          } else
            setError(
              r.reason === "empty"
                ? en.errors.nameEmpty
                : fill(en.errors.friendTaken, { name: name.trim() }),
            );
        }}
        className="flex flex-col gap-3"
      >
        <label
          htmlFor={inputId}
          className="text-card-sub px-2 text-[13px] font-extrabold"
        >
          {en.friends.rename}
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
        <p className="text-card-sub px-2 text-[13px] font-bold">
          {en.friends.renameNote}
        </p>
        {error && (
          <p
            role="alert"
            className="text-bad-fg px-2 text-[13px] font-extrabold"
          >
            {error}
          </p>
        )}
        <AnimalPicker
          label={fill(en.setup.animalFor, { name: friend.name })}
          value={animal}
          onChange={setAnimal}
        />
        <PaymentMethodsEditor
          label={fill(en.pay.details, { name: friend.name })}
          value={payTo}
          onChange={setPayTo}
        />
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onDelete}
            className="bg-field text-bad-fg font-display h-12 rounded-full text-[17px] font-semibold"
          >
            {en.common.delete}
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

"use client";

import { useEffect, useId, useState } from "react";
import { payToText } from "@/components/bill/PaySheet";
import { PersonSheet } from "@/components/bill/PersonSheet";
import { StickyActionBar } from "@/components/StickyActionBar";
import { Sitter } from "@/components/mascot/Critter";
import { Icon } from "@/components/ui/Icon";
import { Empty, SaysTitle, ScreenNote } from "@/components/ui/Parts";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Screen } from "@/components/ui/Screen";
import { ConfirmSheet } from "@/components/ui/Sheet";
import { BackLink } from "@/components/ui/StepHeader";
import { card } from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import {
  lookFor,
  nameKey,
  renameFriend,
  sortFriends,
  withLook,
  type Friend,
} from "@/lib/bill";
import { listFriends } from "@/lib/storage/db";
import { flushPending, removeFriend, saveFriend } from "@/lib/storage/pending";

function saysFor(n: number): string {
  if (n === 0) return en.friends.saysNone;
  return n === 1 ? en.friends.saysOne : fill(en.friends.saysOther, { n });
}

/** Saved friends: search, rename, change the look, or delete (FR-6, FR-3b). */
export function FriendsScreen() {
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [error, setError] = useState(false);
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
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
  const looks = new Map(all.map((f, i) => [f.id, lookFor(f, i)]));
  const shown = all.filter((f) => nameKey(f.name).includes(nameKey(query)));
  const editing = all.find((f) => f.id === editingId);
  const isEmpty = friends?.length === 0;

  return (
    <Screen color="friends">
      <main className="flex flex-1 flex-col gap-3 px-4 pt-4">
        <header className="flex items-center justify-between">
          <BackLink href="/" label={en.common.backHome} />
        </header>

        <SaysTitle
          title={en.friends.title}
          says={friends ? saysFor(all.length) : en.common.loading}
          pose={isEmpty ? "sleep" : "wave"}
        />
        <div className="workspace">
          {error && (
            <ScreenNote kind="bad" role="alert">
              {en.errors.storage}
            </ScreenNote>
          )}

          {isEmpty && (
            <>
              <Empty
                chairs
                title={en.friends.emptyTitle}
                body={en.friends.emptyBody}
              />
              <StickyActionBar>
                <PrimaryAction href="/">{en.friends.startBill}</PrimaryAction>
              </StickyActionBar>
            </>
          )}

          {all.length > 0 && (
            <>
              <div className="bg-card text-card-fg focus-within:outline-fg flex h-12 items-center gap-2 rounded-full px-4 focus-within:outline-2 focus-within:outline-offset-2">
                <Icon
                  name="search"
                  size={20}
                  className="text-card-sub shrink-0"
                />
                <label htmlFor={searchId} className="sr-only">
                  {en.friends.search}
                </label>
                <input
                  id={searchId}
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={en.friends.search}
                  autoComplete="off"
                  className="placeholder:text-card-sub text-body h-11 min-w-0 flex-1 bg-transparent font-medium outline-none"
                />
              </div>

              {shown.length === 0 && (
                <p role="status" className="text-detail pl-1 font-medium">
                  {fill(en.friends.noMatch, { q: query.trim() })}
                </p>
              )}

              <ul className="grid grid-cols-2 gap-2">
                {shown.map((f) => (
                  <li key={f.id} className="min-w-0">
                    <button
                      type="button"
                      onClick={() => setEditingId(f.id)}
                      className={`${card} w-full items-center pt-1`}
                    >
                      <Sitter {...looks.get(f.id)!} size={78} chair={false} />
                      <span className="border-line flex w-full flex-col items-center border-t-2 px-2 py-2">
                        <span className="sr-only">
                          {fill(en.friends.edit, { name: f.name })}.
                        </span>
                        <span
                          aria-hidden="true"
                          className="text-body max-w-full truncate font-bold"
                        >
                          {f.name}
                        </span>
                        <span className="text-card-sub text-cap max-w-full truncate font-medium">
                          {f.payTo?.length
                            ? payToText(f.payTo)
                            : en.friends.noAccount}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>

              <p className="text-cap mt-auto pt-1 pb-4 text-center font-medium">
                {en.friends.footer}
              </p>
            </>
          )}

          {editing && (
            <PersonSheet
              key={editing.id}
              name={editing.name}
              look={looks.get(editing.id)!}
              payTo={editing.payTo ?? []}
              note={en.friends.note}
              removeLabel={en.common.delete}
              onClose={() => setEditingId(null)}
              onSave={(name, look) => {
                const r = renameFriend(all, editing.id, name);
                if (!r.ok)
                  return r.reason === "empty"
                    ? en.errors.nameEmpty
                    : fill(en.errors.friendTaken, { name: name.trim() });
                setEditingId(null);
                void save(withLook(r.friend, look));
                return null;
              }}
              onSavePay={(payTo) => {
                const next: Friend = { ...editing, payTo };
                if (payTo.length === 0) delete next.payTo;
                void save(next);
              }}
              onRemove={() => {
                setDeleting(editing);
                setEditingId(null);
              }}
            />
          )}

          {deleting && (
            <ConfirmSheet
              open
              title={fill(en.friends.deleteTitle, { name: deleting.name })}
              message={en.friends.deleteBody}
              picture={
                <Sitter {...looks.get(deleting.id)!} size={72} chair={false} />
              }
              keepLabel={fill(en.friends.keep, { name: deleting.name })}
              confirmLabel={en.common.delete}
              onConfirm={() => remove(deleting)}
              onClose={() => setDeleting(null)}
            />
          )}
        </div>
      </main>
    </Screen>
  );
}

"use client";

import { useEffect, useId, useState } from "react";
import { Critter } from "@/components/mascot/Critter";
import { animalFor } from "@/lib/bill";
import { Icon } from "@/components/ui/Icon";
import { ConfirmSheet, Sheet } from "@/components/ui/Sheet";
import { BackLink } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { renameFriend, sortFriends, type Friend } from "@/lib/bill";
import { listFriends } from "@/lib/storage/db";
import { flushPending, removeFriend, saveFriend } from "@/lib/storage/pending";

/** Friends (screen 8): rename or delete saved names (FR-6). */
export function FriendsScreen() {
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [error, setError] = useState(false);
  const [editing, setEditing] = useState<Friend | null>(null);
  const [deleting, setDeleting] = useState<Friend | null>(null);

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

  return (
    <main className="flex flex-1 flex-col gap-3 px-4 pt-4 pb-6">
      <header className="flex items-center justify-between">
        <BackLink href="/" label={en.common.backHome} />
      </header>
      <h1 className="font-display mx-1 mt-2.5 text-3xl leading-tight font-extrabold tracking-[-0.03em]">
        {en.friends.title}
      </h1>
      <p className="text-muted mx-1 text-sm">{en.friends.intro}</p>

      {error && (
        <p role="alert" className="text-warn mx-1 text-sm font-semibold">
          {en.errors.storage}
        </p>
      )}
      {friends?.length === 0 && (
        <p className="bg-card text-muted rounded-3xl p-4">{en.friends.empty}</p>
      )}

      <ul className="flex flex-col gap-2">
        {friends?.map((f, i) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => setEditing(f)}
              className="bg-card flex w-full items-center gap-3 rounded-3xl p-3 pr-4 text-left"
            >
              <Critter kind={animalFor(f, i)} size={44} />
              <span className="sr-only">
                {fill(en.friends.edit, { name: f.name })}.
              </span>
              <span className="min-w-0 flex-1">
                <span aria-hidden="true" className="block truncate font-bold">
                  {f.name}
                </span>
                <span className="text-muted text-[13px]">
                  {fill(en.friends.used, { n: f.uses })}
                </span>
              </span>
              <Icon name="more" className="text-muted" />
            </button>
          </li>
        ))}
      </ul>

      {editing && friends && (
        <EditFriendSheet
          key={editing.id}
          friend={editing}
          friends={friends}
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
  );
}

function EditFriendSheet({
  friend,
  friends,
  onClose,
  onSave,
  onDelete,
}: {
  friend: Friend;
  friends: Friend[];
  onClose: () => void;
  onSave: (f: Friend) => void;
  onDelete: () => void;
}) {
  const [name, setName] = useState(friend.name);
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
          if (r.ok) onSave(r.friend);
          else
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
          className="text-muted px-2 text-[13px] font-semibold"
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
          className="bg-card h-12 rounded-full px-[18px] text-base outline-none"
        />
        <p className="text-muted px-2 text-[13px]">{en.friends.renameNote}</p>
        {error && (
          <p role="alert" className="text-warn px-2 text-[13px] font-semibold">
            {error}
          </p>
        )}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onDelete}
            className="bg-card text-warn h-12 rounded-full font-bold"
          >
            {en.common.delete}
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

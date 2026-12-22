import type { AnimalKind, Look, Wear } from "./animals";
import { nameKey, normalizeName } from "./names";
import type { PaymentMethod } from "./payment";

/** A name saved on this device for quick reuse (FR-4 – FR-6). */
export interface Friend {
  id: string;
  name: string;
  /** How many times this name was added to a bill. */
  uses: number;
  lastUsed: number;
  /** The animal this friend gets on new bills (FR-3b). */
  animal?: AnimalKind;
  /** What that animal wears, if anything. */
  wear?: Wear;
  /** Saved payment details, copied into new bills (payment-info design). */
  payTo?: PaymentMethod[];
}

/** Most-used first, then most recent, then by name (FR-5). */
export function sortFriends(friends: readonly Friend[]): Friend[] {
  return [...friends].sort(
    (a, b) =>
      b.uses - a.uses ||
      b.lastUsed - a.lastUsed ||
      a.name.localeCompare(b.name),
  );
}

/**
 * Quick-add suggestions: saved friends not already on the bill, filtered by
 * what is typed (FR-5).
 */
export function suggestFriends(
  friends: readonly Friend[],
  onBill: readonly string[],
  query: string,
): Friend[] {
  const taken = new Set(onBill.map(nameKey));
  const q = nameKey(query);
  return sortFriends(friends).filter(
    (f) => !taken.has(nameKey(f.name)) && nameKey(f.name).includes(q),
  );
}

/**
 * Records that `rawName` was added to a bill (FR-4): bumps an existing friend
 * with the same name, or returns a new one. Returns null for an empty name.
 */
export function recordFriend(
  friends: readonly Friend[],
  rawName: string,
  now: number,
  newId: () => string,
  look?: Look,
): Friend | null {
  const name = normalizeName(rawName);
  if (!name) return null;
  const existing = friends.find((f) => nameKey(f.name) === nameKey(name));
  const friend: Friend = existing
    ? { ...existing, uses: existing.uses + 1, lastUsed: now }
    : { id: newId(), name, uses: 1, lastUsed: now };
  return look ? withLook(friend, look) : friend;
}

/** The friend with this look; no `wear` key when they wear nothing. */
export function withLook(friend: Friend, look: Look): Friend {
  const next: Friend = { ...friend, animal: look.kind, wear: look.wear };
  if (!look.wear) delete next.wear;
  return next;
}

/** The saved friend with this name, if any: they bring their look (FR-3b). */
export function findFriend(
  friends: readonly Friend[],
  rawName: string,
): Friend | undefined {
  const key = nameKey(rawName);
  return friends.find((f) => nameKey(f.name) === key);
}

/** Renames a saved friend; past bills keep the old name (FR-6). */
export function renameFriend(
  friends: readonly Friend[],
  id: string,
  rawName: string,
): { ok: true; friend: Friend } | { ok: false; reason: "empty" | "duplicate" } {
  const name = normalizeName(rawName);
  if (!name) return { ok: false, reason: "empty" };
  if (friends.some((f) => f.id !== id && nameKey(f.name) === nameKey(name))) {
    return { ok: false, reason: "duplicate" };
  }
  const friend = friends.find((f) => f.id === id);
  if (!friend) throw new RangeError(`Unknown friend id: ${id}`);
  return { ok: true, friend: { ...friend, name } };
}

import type { BillStore } from "./store";
import { hashToken, newOwnerToken, newSlug, tokenMatches } from "./tokens";
import { TTL_MS, type BillRecord, type Snapshot } from "./types";

export interface PublishResult {
  slug: string;
  publishedAt: number;
  updatedAt: number;
  expiresAt: number;
}

export type Outcome<T> =
  | { ok: true; value: T }
  | { ok: false; reason: "not_found" | "forbidden" | "busy" };

/** Publishes a new bill and returns its link id and the owner's secret (FR-26, FR-38). */
export async function publishBill(
  store: BillStore,
  snapshot: Snapshot,
  now: number = Date.now(),
): Promise<Outcome<PublishResult & { token: string }>> {
  const token = newOwnerToken();
  const record: BillRecord = {
    snapshot,
    tokenHash: hashToken(token),
    publishedAt: now,
    updatedAt: now,
    expiresAt: now + TTL_MS,
  };
  // A clash on a 59-bit slug is practically impossible; retry a few times anyway.
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = newSlug();
    if (await store.create(slug, record)) {
      return {
        ok: true,
        value: {
          slug,
          token,
          publishedAt: now,
          updatedAt: now,
          expiresAt: record.expiresAt,
        },
      };
    }
  }
  return { ok: false, reason: "busy" };
}

/** Replaces the snapshot and resets the 90-day timer (FR-29, FR-31). */
export async function updateBill(
  store: BillStore,
  slug: string,
  token: string,
  snapshot: Snapshot,
  now: number = Date.now(),
): Promise<Outcome<PublishResult>> {
  const current = await store.get(slug);
  if (!current) return { ok: false, reason: "not_found" };
  if (!tokenMatches(token, current.tokenHash)) {
    return { ok: false, reason: "forbidden" };
  }
  const next: BillRecord = {
    ...current,
    snapshot,
    updatedAt: now,
    expiresAt: now + TTL_MS,
  };
  await store.put(slug, next);
  return {
    ok: true,
    value: {
      slug,
      publishedAt: next.publishedAt,
      updatedAt: next.updatedAt,
      expiresAt: next.expiresAt,
    },
  };
}

/** Removes a published bill; its link then shows "no longer available" (FR-30). */
export async function unpublishBill(
  store: BillStore,
  slug: string,
  token: string,
): Promise<Outcome<null>> {
  const current = await store.get(slug);
  if (!current) return { ok: false, reason: "not_found" };
  if (!tokenMatches(token, current.tokenHash)) {
    return { ok: false, reason: "forbidden" };
  }
  await store.delete(slug);
  return { ok: true, value: null };
}

/** Public read: everything except the token hash. Null once expired or removed. */
export async function readPublished(
  store: BillStore,
  slug: string,
  now: number = Date.now(),
): Promise<Omit<BillRecord, "tokenHash"> | null> {
  const record = await store.get(slug);
  if (!record || record.expiresAt <= now) return null;
  return {
    snapshot: record.snapshot,
    publishedAt: record.publishedAt,
    updatedAt: record.updatedAt,
    expiresAt: record.expiresAt,
  };
}

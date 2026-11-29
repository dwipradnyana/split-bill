import { isCurrencyCode } from "../money";
import type { ScanDraft } from "./draft";

/** What went wrong, as the owner sees it (FR-51). */
export type ScanFailure =
  "unreadable" | "nothing" | "offline" | "busy" | "limit" | "down";

export type ScanOutcome =
  | { ok: true; draft: ScanDraft }
  | { ok: false; error: ScanFailure | "cancelled" };

/** A light check that the server sent a draft, not something else. */
function isDraft(v: unknown): v is ScanDraft {
  const d = v as ScanDraft | null;
  return (
    typeof d === "object" &&
    d !== null &&
    typeof d.place === "string" &&
    typeof d.currency === "string" &&
    isCurrencyCode(d.currency) &&
    Array.isArray(d.items) &&
    d.items.length > 0 &&
    d.items.every(
      (i) =>
        typeof i?.name === "string" &&
        Number.isSafeInteger(i.quantity) &&
        Number.isSafeInteger(i.unitPrice),
    ) &&
    Array.isArray(d.discounts)
  );
}

/** Sends a prepared photo to POST /api/scan (FR-43). */
export async function scanReceipt(
  photo: Blob,
  fallbackCurrency: string,
  signal?: AbortSignal,
  f: typeof fetch = fetch,
): Promise<ScanOutcome> {
  const bytes = await photo.arrayBuffer();
  // Cancelled while the photo was being read: don't send it at all.
  if (signal?.aborted) return { ok: false, error: "cancelled" };
  let res: Response;
  try {
    res = await f("/api/scan", {
      method: "POST",
      headers: {
        "Content-Type": photo.type || "image/jpeg",
        "X-Fallback-Currency": fallbackCurrency,
      },
      // Bytes rather than the Blob: every engine sends and reports them the same way.
      body: bytes,
      signal,
    });
  } catch {
    return signal?.aborted
      ? { ok: false, error: "cancelled" }
      : { ok: false, error: "offline" };
  }

  let body: { draft?: unknown; error?: string } = {};
  try {
    body = await res.json();
  } catch {
    if (signal?.aborted) return { ok: false, error: "cancelled" };
  }
  if (signal?.aborted) return { ok: false, error: "cancelled" };

  if (res.ok) {
    return isDraft(body.draft)
      ? { ok: true, draft: body.draft }
      : { ok: false, error: "down" };
  }
  if (res.status === 429) {
    return {
      ok: false,
      error: body.error === "rate_limited" ? "busy" : "limit",
    };
  }
  if (res.status === 422 && body.error === "no_items") {
    return { ok: false, error: "nothing" };
  }
  if (res.status === 422 || res.status === 413 || res.status === 415) {
    return { ok: false, error: "unreadable" };
  }
  return { ok: false, error: "down" };
}

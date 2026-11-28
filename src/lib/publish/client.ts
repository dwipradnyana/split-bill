import { EXPIRY_WARNING_MS, type PublishedInfo, type Snapshot } from "./types";

export type PublishError =
  | "offline"
  | "rate_limited"
  | "invalid"
  | "gone"
  | "forbidden"
  | "unavailable"
  | "down"
  | "failed";

export type ClientResult<T> =
  { ok: true; value: T } | { ok: false; error: PublishError };

type Times = Pick<PublishedInfo, "publishedAt" | "updatedAt" | "expiresAt">;

/** 503 means either "no store set up" or "store not working right now". */
async function serviceError(res: Response): Promise<PublishError> {
  try {
    const body = (await res.json()) as { error?: unknown };
    return body.error === "storage_unavailable" ? "unavailable" : "down";
  } catch {
    return "down";
  }
}

async function call<T>(
  method: "POST" | "PUT" | "DELETE",
  url: string,
  token: string | null,
  body?: Snapshot,
): Promise<ClientResult<T>> {
  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers: {
        ...(body ? { "Content-Type": "application/json" } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
  } catch {
    return { ok: false, error: "offline" };
  }
  if (res.ok) return { ok: true, value: (await res.json()) as T };
  const error: PublishError =
    res.status === 429
      ? "rate_limited"
      : res.status === 404
        ? "gone"
        : res.status === 403 || res.status === 401
          ? "forbidden"
          : res.status === 503
            ? await serviceError(res)
            : res.status === 400 || res.status === 413
              ? "invalid"
              : "failed";
  return { ok: false, error };
}

/** Short stable hash of a snapshot, to tell whether the bill changed (cyrb53). */
export function contentHash(snapshot: Snapshot): string {
  const str = JSON.stringify(snapshot);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 =
    Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^
    Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 =
    Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^
    Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

export async function publishOnServer(
  snapshot: Snapshot,
): Promise<ClientResult<PublishedInfo>> {
  const r = await call<Times & { slug: string; token: string }>(
    "POST",
    "/api/bills",
    null,
    snapshot,
  );
  if (!r.ok) return r;
  const { slug, token, publishedAt, updatedAt, expiresAt } = r.value;
  return {
    ok: true,
    value: {
      slug,
      token,
      publishedAt,
      updatedAt,
      expiresAt,
      contentHash: contentHash(snapshot),
    },
  };
}

export async function updateOnServer(
  info: PublishedInfo,
  snapshot: Snapshot,
): Promise<ClientResult<PublishedInfo>> {
  const r = await call<Times>(
    "PUT",
    `/api/bills/${info.slug}`,
    info.token,
    snapshot,
  );
  if (!r.ok) return r;
  return {
    ok: true,
    value: { ...info, ...r.value, contentHash: contentHash(snapshot) },
  };
}

export async function unpublishOnServer(
  info: PublishedInfo,
): Promise<ClientResult<null>> {
  const r = await call<{ ok: true }>(
    "DELETE",
    `/api/bills/${info.slug}`,
    info.token,
  );
  return r.ok ? { ok: true, value: null } : r;
}

export function viewLink(origin: string, slug: string): string {
  return `${origin}/b/${slug}`;
}

/** True in the last 7 days before expiry, not after it (FR-31a, FR-31b). */
export function expiresSoon(info: PublishedInfo, now: number): boolean {
  const left = info.expiresAt - now;
  return left > 0 && left <= EXPIRY_WARNING_MS;
}

import type { Limiter } from "./ratelimit";
import { callerId } from "./ratelimit";
import { publishBill, unpublishBill, updateBill } from "./service";
import { LIMITS, parseSnapshot } from "./snapshot";
import type { BillStore } from "./store";
import { SLUG_PATTERN } from "./tokens";
import type { Snapshot } from "./types";

/**
 * Request handling for the three endpoints, kept free of Next.js so it can be
 * tested with plain Request objects. The route files only wire these up.
 */

const noStore = { "Cache-Control": "no-store" };

function json(
  body: unknown,
  status = 200,
  headers: HeadersInit = {},
): Response {
  return Response.json(body, { status, headers: { ...noStore, ...headers } });
}

const error = (status: number, code: string, headers?: HeadersInit) =>
  json({ error: code }, status, headers);

/** Reads and checks the JSON body: size limit first, then the bill itself. */
async function readSnapshot(request: Request): Promise<Snapshot | Response> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > LIMITS.bodyChars) return error(413, "too_large");
  const text = await request.text();
  if (text.length > LIMITS.bodyChars) return error(413, "too_large");
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return error(400, "invalid");
  }
  const snapshot = parseSnapshot(data);
  return snapshot ?? error(400, "invalid");
}

function bearer(request: Request): string | null {
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer ([A-Za-z0-9_-]{20,128})$/.exec(header);
  return match ? match[1] : null;
}

const noStoreConfigured = () => error(503, "storage_unavailable");

async function rateLimited(
  limiter: Limiter,
  request: Request,
): Promise<Response | null> {
  return (await limiter(callerId(request)))
    ? null
    : error(429, "rate_limited", { "Retry-After": "60" });
}

/** POST /api/bills: publish a new bill (FR-26). */
export async function handlePublish(
  request: Request,
  store: BillStore | null,
  limiter: Limiter,
): Promise<Response> {
  if (!store) return noStoreConfigured();
  const limited = await rateLimited(limiter, request);
  if (limited) return limited;
  const snapshot = await readSnapshot(request);
  if (snapshot instanceof Response) return snapshot;
  const result = await publishBill(store, snapshot);
  return result.ok ? json(result.value, 201) : error(503, "busy");
}

const failure = (reason: "not_found" | "forbidden" | "busy") =>
  reason === "not_found"
    ? error(404, "not_found")
    : reason === "forbidden"
      ? error(403, "forbidden")
      : error(503, "busy");

/** PUT /api/bills/:slug: update a published bill and reset its expiry (FR-29, FR-31). */
export async function handleUpdate(
  request: Request,
  slug: string,
  store: BillStore | null,
  limiter: Limiter,
): Promise<Response> {
  if (!store) return noStoreConfigured();
  if (!SLUG_PATTERN.test(slug)) return error(404, "not_found");
  const token = bearer(request);
  if (!token) return error(401, "unauthorized");
  const limited = await rateLimited(limiter, request);
  if (limited) return limited;
  const snapshot = await readSnapshot(request);
  if (snapshot instanceof Response) return snapshot;
  const result = await updateBill(store, slug, token, snapshot);
  return result.ok ? json(result.value) : failure(result.reason);
}

/** DELETE /api/bills/:slug: unpublish (FR-30). */
export async function handleUnpublish(
  request: Request,
  slug: string,
  store: BillStore | null,
  limiter: Limiter,
): Promise<Response> {
  if (!store) return noStoreConfigured();
  if (!SLUG_PATTERN.test(slug)) return error(404, "not_found");
  const token = bearer(request);
  if (!token) return error(401, "unauthorized");
  const limited = await rateLimited(limiter, request);
  if (limited) return limited;
  const result = await unpublishBill(store, slug, token);
  return result.ok ? json({ ok: true }) : failure(result.reason);
}

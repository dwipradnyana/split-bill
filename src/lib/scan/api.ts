import { isCurrencyCode } from "../money";
import { callerId, type Limiter } from "../publish/ratelimit";
import { parseScanReply } from "./draft";
import type { ReceiptReader } from "./gemini";

/**
 * POST /api/scan, kept free of Next.js so it can be tested with plain
 * Request objects (FR-43). The body is the raw image; nothing from it, or
 * from the model's reply, is stored or logged (FR-50).
 */

export const SCAN_MAX_BYTES = 4 * 1024 * 1024;

export const SCAN_TYPES: readonly string[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
];

export type ScanErrorCode =
  | "too_large"
  | "bad_type"
  | "rate_limited"
  | "daily_limit"
  | "unreadable"
  | "no_items"
  | "scan_unavailable"
  | "scan_error";

const noStore = { "Cache-Control": "no-store" };

function error(
  status: number,
  code: ScanErrorCode,
  headers: HeadersInit = {},
): Response {
  return Response.json(
    { error: code },
    { status, headers: { ...noStore, ...headers } },
  );
}

/** The body's bytes, or null as soon as it passes the limit. */
async function readLimitedBytes(request: Request): Promise<Uint8Array | null> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > SCAN_MAX_BYTES) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > SCAN_MAX_BYTES) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    all.set(c, at);
    at += c.byteLength;
  }
  return all;
}

export async function handleScan(
  request: Request,
  deps: { reader: ReceiptReader | null; perCaller: Limiter; daily: Limiter },
): Promise<Response> {
  if (!deps.reader) return error(503, "scan_unavailable");

  const type = (request.headers.get("content-type") ?? "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (!SCAN_TYPES.includes(type)) return error(415, "bad_type");

  try {
    const body = await readLimitedBytes(request);
    if (body === null) return error(413, "too_large");
    if (body.byteLength === 0) return error(422, "unreadable");

    if (!(await deps.perCaller(callerId(request)))) {
      return error(429, "rate_limited", { "Retry-After": "3600" });
    }
    if (!(await deps.daily("all"))) return error(429, "daily_limit");

    const result = await deps.reader({
      base64: Buffer.from(body).toString("base64"),
      mimeType: type,
    });
    if (!result.ok) {
      return result.error === "quota"
        ? error(429, "daily_limit")
        : result.error === "busy"
          ? error(429, "rate_limited", { "Retry-After": "60" })
          : result.error === "unreadable"
            ? error(422, "unreadable")
            : error(503, "scan_error");
    }

    const fallback = (request.headers.get("x-fallback-currency") ?? "")
      .trim()
      .toUpperCase();
    const draft = parseScanReply(
      result.reply,
      isCurrencyCode(fallback) ? fallback : "IDR",
    );
    if (!draft) return error(422, "no_items");
    return Response.json({ draft }, { headers: noStore });
  } catch (e) {
    // Only the error's name: never its message, which could quote the reply.
    console.error(
      `[api/scan] failed: ${e instanceof Error ? e.name : "unknown"}`,
    );
    return error(503, "scan_error");
  }
}

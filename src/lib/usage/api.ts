import { callerId, type Limiter } from "../publish/ratelimit";
import type { UsageCounter } from "./counter";

/** POST /api/bill-started: adds one to today's total. The body is ignored. */
export async function handleBillStarted(
  request: Request,
  limiter: Limiter,
  count: UsageCounter,
): Promise<Response> {
  // Always the same quiet answer: the app doesn't act on it.
  const allowed = await limiter(callerId(request)).catch(() => false);
  if (allowed) await count("bills");
  return new Response(null, {
    status: 204,
    headers: { "Cache-Control": "no-store" },
  });
}

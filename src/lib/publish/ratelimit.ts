import { Ratelimit } from "@upstash/ratelimit";
import { hasRedisConfig, redisFromEnv } from "./store";

/** Returns true if this caller may go ahead. */
export type Limiter = (id: string) => Promise<boolean>;

/** Sliding window kept in memory (local dev and tests; per server process). */
export function createMemoryLimiter(
  max: number,
  windowMs: number,
  now: () => number = Date.now,
): Limiter {
  const hits = new Map<string, number[]>();
  return async (id) => {
    const t = now();
    const recent = (hits.get(id) ?? []).filter((x) => x > t - windowMs);
    if (recent.length >= max) {
      hits.set(id, recent);
      return false;
    }
    recent.push(t);
    hits.set(id, recent);
    return true;
  };
}

const globalLimiters = globalThis as {
  __splitBillLimiters?: Record<string, Limiter>;
};

/**
 * Rate limiter for an endpoint (NFR-12). Upstash when configured, so limits
 * hold across serverless instances; in memory otherwise.
 */
export function getLimiter(
  name: string,
  max: number,
  windowSec: number,
): Limiter {
  globalLimiters.__splitBillLimiters ??= {};
  const cache = globalLimiters.__splitBillLimiters;
  cache[name] ??= hasRedisConfig()
    ? (() => {
        const rl = new Ratelimit({
          redis: redisFromEnv(),
          limiter: Ratelimit.slidingWindow(max, `${windowSec} s`),
          prefix: `rl:${name}`,
        });
        return async (id: string) => (await rl.limit(id)).success;
      })()
    : createMemoryLimiter(max, windowSec * 1000);
  return cache[name];
}

/** Best-effort caller id: the first address in X-Forwarded-For (set by Vercel). */
export function callerId(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  return (
    fwd?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown"
  );
}

import type { Redis } from "@upstash/redis";
import { hasRedisConfig, redisFromEnv } from "../publish/store";

/**
 * Anonymous daily totals (NFR-12c): how many bills were started, receipts
 * read and links created. Only a number per day is kept, never who, what or
 * from where.
 */
export type UsageEvent = "bills" | "scans" | "links";
export type UsageCounter = (event: UsageEvent) => Promise<void>;

/** The owner reads the totals by their own calendar day. */
const TIME_ZONE = "Asia/Makassar";
/** Totals older than about 13 months delete themselves. */
const KEEP_SECONDS = 400 * 24 * 60 * 60;

/** The calendar day as YYYY-MM-DD. */
export function usageDay(now: number): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}

/** One hash per month, `usage:2026-12`, with fields like `2026-12-23 bills`. */
export function createUsageCounter(
  redis: Pick<Redis, "hincrby" | "expire">,
  now: () => number = Date.now,
): UsageCounter {
  return async (event) => {
    const day = usageDay(now());
    const key = `usage:${day.slice(0, 7)}`;
    try {
      await redis.hincrby(key, `${day} ${event}`, 1);
      await redis.expire(key, KEEP_SECONDS);
    } catch (e) {
      // A missed count must never get in the way of someone's bill.
      console.error(
        `[usage] not counted: ${e instanceof Error ? e.message : String(e)}`,
      );
    }
  };
}

/** Counts on the live site only, so tests, previews and local work don't add up. */
export const countUsage: UsageCounter = async (event) => {
  if (process.env.VERCEL_ENV !== "production" || !hasRedisConfig()) return;
  await createUsageCounter(redisFromEnv())(event);
};

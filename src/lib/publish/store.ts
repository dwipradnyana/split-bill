import { Redis } from "@upstash/redis";
import { TTL_MS, type BillRecord } from "./types";

/** Where published bills live. One record per slug (decision 6). */
export interface BillStore {
  get(slug: string): Promise<BillRecord | null>;
  /** Stores a new bill. False if the slug is already taken. */
  create(slug: string, record: BillRecord): Promise<boolean>;
  /** Overwrites an existing bill and restarts its 90-day timer. */
  put(slug: string, record: BillRecord): Promise<void>;
  delete(slug: string): Promise<void>;
}

const key = (slug: string) => `bill:${slug}`;

/** Redis keeps each bill with a 90-day TTL, so expired bills delete themselves. */
export function createRedisStore(redis: Redis): BillStore {
  const ex = Math.ceil(TTL_MS / 1000);
  return {
    async get(slug) {
      return (await redis.get<BillRecord>(key(slug))) ?? null;
    },
    async create(slug, record) {
      const res = await redis.set(key(slug), record, { nx: true, ex });
      return res === "OK";
    },
    async put(slug, record) {
      await redis.set(key(slug), record, { ex });
    },
    async delete(slug) {
      await redis.del(key(slug));
    },
  };
}

/** In-memory store for local development and tests. Lost on restart. */
export function createMemoryStore(now: () => number = Date.now): BillStore {
  const map = new Map<string, BillRecord>();
  return {
    async get(slug) {
      const rec = map.get(slug);
      if (!rec) return null;
      if (rec.expiresAt <= now()) {
        map.delete(slug);
        return null;
      }
      return structuredClone(rec);
    },
    async create(slug, record) {
      if (map.has(slug)) return false;
      map.set(slug, structuredClone(record));
      return true;
    },
    async put(slug, record) {
      map.set(slug, structuredClone(record));
    },
    async delete(slug) {
      map.delete(slug);
    },
  };
}

export function hasRedisConfig(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN,
  );
}

export function redisFromEnv(): Redis {
  return new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });
}

const globalStore = globalThis as { __splitBillMemoryStore?: BillStore };

/**
 * Upstash when configured. Without it, an in-memory store is used for local
 * development, or when ALLOW_MEMORY_STORE=1 (browser tests). In production
 * without Upstash there is no store, and publishing says so instead of
 * silently losing bills.
 */
export function getStore(): BillStore | null {
  if (hasRedisConfig()) return createRedisStore(redisFromEnv());
  if (
    process.env.NODE_ENV !== "production" ||
    process.env.ALLOW_MEMORY_STORE === "1"
  ) {
    // Shared across route bundles in one server process.
    globalStore.__splitBillMemoryStore ??= createMemoryStore();
    return globalStore.__splitBillMemoryStore;
  }
  return null;
}

import { afterEach, describe, expect, it, vi } from "vitest";
import { handleBillStarted } from "./api";
import { countUsage, createUsageCounter, usageDay } from "./counter";
import { cleanVisit, isPrivatePath } from "./visits";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("daily totals (NFR-12c)", () => {
  it("uses the owner's calendar day", () => {
    expect(usageDay(Date.UTC(2026, 11, 23, 15, 59))).toBe("2026-12-23");
    expect(usageDay(Date.UTC(2026, 11, 23, 16, 0))).toBe("2026-12-24");
  });

  it("stores only a number per day and lets it expire", async () => {
    const hincrby = vi.fn(async () => 1);
    const expire = vi.fn(async () => 1 as const);
    const now = () => Date.UTC(2026, 11, 23, 3);
    await createUsageCounter({ hincrby, expire }, now)("scans");
    expect(hincrby.mock.calls).toEqual([
      ["usage:2026-12", "2026-12-23 scans", 1],
    ]);
    expect(expire.mock.calls).toEqual([["usage:2026-12", 34560000]]);
  });

  it("never throws when the store is down", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const hincrby = vi.fn(async () => {
      throw new Error("down");
    });
    const count = createUsageCounter({ hincrby, expire: vi.fn() });
    await expect(count("links")).resolves.toBeUndefined();
    expect(log).toHaveBeenCalledOnce();
  });

  it("doesn't count outside the live site", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "https://example.test");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "test");
    vi.stubEnv("VERCEL_ENV", "preview");
    await countUsage("bills");
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe("POST /api/bill-started", () => {
  const request = () =>
    new Request("http://localhost/api/bill-started", { method: "POST" });

  it("counts one bill", async () => {
    const count = vi.fn(async () => undefined);
    const res = await handleBillStarted(request(), async () => true, count);
    expect(res.status).toBe(204);
    expect(count.mock.calls).toEqual([["bills"]]);
  });

  it("doesn't count past the limit, or when the limiter fails", async () => {
    const count = vi.fn(async () => undefined);
    await handleBillStarted(request(), async () => false, count);
    const res = await handleBillStarted(
      request(),
      async () => Promise.reject(new Error("down")),
      count,
    );
    expect(res.status).toBe(204);
    expect(count).not.toHaveBeenCalled();
  });
});

describe("visits", () => {
  it("never sends a bill link", () => {
    expect(isPrivatePath("/b/k3x9Qm2p7Z")).toBe(true);
    expect(isPrivatePath("/bill/setup")).toBe(false);
    const url = "https://example.test/b/k3x9Qm2p7Z";
    expect(cleanVisit({ type: "pageview", url })).toBeNull();
    expect(cleanVisit({ type: "pageview", url: "not a url" })).toBeNull();
  });

  it("sends the page address without query or hash", () => {
    const url = "https://example.test/bill/items?a=1#x";
    expect(cleanVisit({ type: "pageview", url })).toEqual({
      type: "pageview",
      url: "https://example.test/bill/items",
    });
  });
});

import { describe, expect, it } from "vitest";
import { createBill, type StoredBill } from "../bill";
import type { ClientResult } from "./client";
import { applyPublished, createLinkSync } from "./linkSync";
import type { PublishedInfo, Snapshot } from "./types";

const info = (slug: string, contentHash = "h0"): PublishedInfo => ({
  slug,
  token: "t".repeat(32),
  publishedAt: 1,
  updatedAt: 1,
  expiresAt: 2,
  contentHash,
});

function bill(title: string, published?: PublishedInfo): StoredBill {
  return {
    ...createBill({ id: "x", now: 1, date: "2026-12-07", currency: "IDR" }),
    title,
    people: [{ id: "a", name: "Ayu" }],
    ...(published ? { published } : {}),
  };
}

/** A send whose answers the test releases one at a time. */
function controlledSend() {
  const sent: string[] = [];
  const waiting: ((r: ClientResult<PublishedInfo>) => void)[] = [];
  const send = (p: PublishedInfo, s: Snapshot) => {
    sent.push(s.title);
    return new Promise<ClientResult<PublishedInfo>>((resolve) =>
      waiting.push(resolve),
    );
  };
  const answer = async (r: ClientResult<PublishedInfo>) => {
    waiting.shift()!(r);
    await new Promise((r) => setTimeout(r, 0));
  };
  return { sent, send, answer };
}

describe("applyPublished", () => {
  it("stores the new link info on a bill that still has that link", () => {
    const b = bill("A", info("s1"));
    expect(applyPublished(b, info("s1", "h1")).published?.contentHash).toBe(
      "h1",
    );
  });

  it("does not bring back a link that was removed meanwhile", () => {
    const b = bill("A");
    expect(applyPublished(b, info("s1"))).toBe(b);
  });

  it("does not overwrite a different, newer link", () => {
    const b = bill("A", info("s2"));
    expect(applyPublished(b, info("s1"))).toBe(b);
  });
});

describe("createLinkSync", () => {
  it("sends one update at a time and then the latest bill", async () => {
    let current = bill("A", info("s1"));
    const { sent, send, answer } = controlledSend();
    const results: ClientResult<PublishedInfo>[] = [];
    const sync = createLinkSync({
      latest: () => current,
      send,
      onResult: (r) => results.push(r),
    });

    sync.request();
    current = bill("B", info("s1"));
    sync.request();
    current = bill("C", info("s1"));
    sync.request();
    expect(sent).toEqual(["A"]);

    await answer({ ok: true, value: info("s1", "hA") });
    expect(sent).toEqual(["A", "C"]);
    await answer({ ok: true, value: info("s1", "hC") });
    expect(sent).toEqual(["A", "C"]);
    expect(results.map((r) => r.ok && r.value.contentHash)).toEqual([
      "hA",
      "hC",
    ]);
  });

  it("sends nothing once the bill has no link", async () => {
    const { sent, send } = controlledSend();
    const sync = createLinkSync({
      latest: () => bill("A"),
      send,
      onResult: () => undefined,
    });
    sync.request();
    await new Promise((r) => setTimeout(r, 0));
    expect(sent).toEqual([]);
  });

  it("keeps going after a failed update", async () => {
    let current = bill("A", info("s1"));
    const { sent, send, answer } = controlledSend();
    const results: ClientResult<PublishedInfo>[] = [];
    const sync = createLinkSync({
      latest: () => current,
      send,
      onResult: (r) => results.push(r),
    });
    sync.request();
    await answer({ ok: false, error: "offline" });
    current = bill("B", info("s1"));
    sync.request();
    expect(sent).toEqual(["A", "B"]);
    await answer({ ok: true, value: info("s1", "hB") });
    expect(results.map((r) => r.ok)).toEqual([false, true]);
  });
});

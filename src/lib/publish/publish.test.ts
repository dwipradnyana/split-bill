import { afterEach, describe, expect, it, vi } from "vitest";
import { createBill, type StoredBill } from "../bill";
import { handlePublish, handleUnpublish, handleUpdate } from "./api";
import { publishOnServer } from "./client";
import { createMemoryLimiter } from "./ratelimit";
import {
  publishBill,
  readPublished,
  unpublishBill,
  updateBill,
} from "./service";
import { LIMITS, parseSnapshot, snapshotToBill, toSnapshot } from "./snapshot";
import { createMemoryStore, type BillStore } from "./store";
import {
  hashToken,
  newOwnerToken,
  newSlug,
  SLUG_PATTERN,
  tokenMatches,
} from "./tokens";
import { TTL_MS } from "./types";
import { calculateBill } from "../calc";

function bill(): StoredBill {
  return {
    ...createBill({ id: "x", now: 1, date: "2026-11-22", currency: "IDR" }),
    title: "Dinner",
    people: [
      { id: "a", name: "Ayu" },
      { id: "b", name: "Budi" },
    ],
    items: [
      {
        id: "i1",
        name: "Nasi",
        unitPrice: 40000,
        quantity: 1,
        assignedTo: ["a"],
      },
      {
        id: "i2",
        name: "Teh",
        unitPrice: 10000,
        quantity: 1,
        assignedTo: ["b"],
      },
    ],
    charges: [
      { id: "c1", type: "tax", value: { kind: "percent", basisPoints: 1000 } },
    ],
  };
}

describe("tokens", () => {
  it("makes 10-char base62 slugs that differ", () => {
    const slugs = new Set(Array.from({ length: 200 }, newSlug));
    expect(slugs.size).toBe(200);
    for (const s of slugs) expect(s).toMatch(SLUG_PATTERN);
  });
  it("matches only the right token", () => {
    const token = newOwnerToken();
    expect(token.length).toBeGreaterThanOrEqual(43);
    const hash = hashToken(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(tokenMatches(token, hash)).toBe(true);
    expect(tokenMatches(newOwnerToken(), hash)).toBe(false);
    expect(tokenMatches("x", "zz")).toBe(false);
  });
});

describe("snapshot", () => {
  it("turns a single payer into one payer for the full total", () => {
    const s = toSnapshot(bill());
    expect(s.payers).toEqual([{ personId: "a", amount: 55000 }]);
    expect(calculateBill(snapshotToBill(s, "s")).total).toBe(55000);
  });
  it("keeps split payers as they are", () => {
    const b: StoredBill = {
      ...bill(),
      payment: {
        kind: "split",
        payers: [
          { personId: "a", amount: 30000 },
          { personId: "b", amount: 25000 },
        ],
      },
    };
    expect(toSnapshot(b).payers).toHaveLength(2);
  });
  it("publishes a valid animal and drops an unknown one (FR-3b)", () => {
    const b = bill();
    b.people = [
      { id: "a", name: "Ayu", animal: "cat" },
      { id: "b", name: "Budi" },
    ];
    const s = toSnapshot(b);
    expect(s.people[0].animal).toBe("cat");
    expect(parseSnapshot(s)?.people[0].animal).toBe("cat");
    for (const bad of ["dragon", 3]) {
      const dirty = {
        ...s,
        people: [{ ...s.people[0], animal: bad }, s.people[1]],
      } as unknown;
      const parsed = parseSnapshot(dirty);
      expect(parsed).not.toBeNull();
      expect(parsed?.people[0]).not.toHaveProperty("animal");
    }
  });
  it("publishes what an animal wears and drops anything unknown (FR-3b)", () => {
    const b = bill();
    b.people = [
      { id: "a", name: "Ayu", animal: "axolotl", wear: "phones" },
      { id: "b", name: "Budi" },
    ];
    const s = toSnapshot(b);
    expect(parseSnapshot(s)?.people).toEqual(b.people);
    for (const bad of ["crown", "sword", 3]) {
      const dirty = {
        ...s,
        people: [{ ...s.people[0], wear: bad }, s.people[1]],
      } as unknown;
      const person = parseSnapshot(dirty)?.people[0];
      expect(person?.animal).toBe("axolotl");
      expect(person).not.toHaveProperty("wear");
    }
  });
  it("accepts its own output and drops extra fields", () => {
    const s = toSnapshot(bill());
    const dirty = { ...s, owner: "me", bank: "123" } as unknown;
    const parsed = parseSnapshot(dirty);
    expect(parsed).toEqual(s);
    expect(parsed).not.toHaveProperty("bank");
  });
  it("rejects malformed input", () => {
    const s = toSnapshot(bill());
    const bad: unknown[] = [
      null,
      "x",
      { ...s, currency: "ZZZ" },
      { ...s, date: "22/11/2026" },
      { ...s, title: "x".repeat(LIMITS.text + 1) },
      { ...s, taxOnSubtotalOnly: "yes" },
      {
        ...s,
        people: [
          { id: "a", name: "A" },
          { id: "a", name: "B" },
        ],
      },
      { ...s, items: [{ ...s.items[0], assignedTo: ["ghost"] }] },
      { ...s, items: [{ ...s.items[0], unitPrice: 1.5 }] },
      { ...s, items: [{ ...s.items[0], quantity: 0 }] },
      {
        ...s,
        charges: [
          { id: "c", type: "tip", value: { kind: "fixed", amount: 1 } },
        ],
      },
      {
        ...s,
        charges: [
          {
            id: "c",
            type: "tax",
            value: { kind: "percent", basisPoints: 20000 },
          },
        ],
      },
      { ...s, payers: [{ personId: "ghost", amount: 5 }] },
      {
        ...s,
        items: Array.from({ length: LIMITS.items + 1 }, (_, i) => ({
          ...s.items[0],
          id: `i${i}`,
        })),
      },
    ];
    for (const b of bad) expect(parseSnapshot(b)).toBeNull();
  });
});

describe("service", () => {
  it("publishes, reads, updates and unpublishes", async () => {
    const store = createMemoryStore();
    const T0 = Date.now();
    const snap = toSnapshot(bill());
    const pub = await publishBill(store, snap, T0);
    if (!pub.ok) throw new Error("publish failed");
    const { slug, token } = pub.value;
    expect(pub.value.expiresAt).toBe(T0 + TTL_MS);

    const read = await readPublished(store, slug, T0 + 2000);
    expect(read?.snapshot.title).toBe("Dinner");
    expect(read).not.toHaveProperty("tokenHash");

    const changed = { ...snap, title: "Lunch" };
    const upd = await updateBill(store, slug, token, changed, T0 + 5000);
    expect(upd).toMatchObject({
      ok: true,
      value: { updatedAt: T0 + 5000, expiresAt: T0 + 5000 + TTL_MS },
    });
    expect((await readPublished(store, slug, T0 + 6000))?.snapshot.title).toBe(
      "Lunch",
    );

    const gone = await unpublishBill(store, slug, token);
    expect(gone.ok).toBe(true);
    expect(await readPublished(store, slug, T0 + 6000)).toBeNull();
  });
  it("refuses a wrong token and keeps the bill", async () => {
    const store = createMemoryStore();
    const T0 = Date.now();
    const pub = await publishBill(store, toSnapshot(bill()), T0);
    if (!pub.ok) throw new Error("publish failed");
    const bad = newOwnerToken();
    expect(
      await updateBill(store, pub.value.slug, bad, toSnapshot(bill())),
    ).toEqual({ ok: false, reason: "forbidden" });
    expect(await unpublishBill(store, pub.value.slug, bad)).toEqual({
      ok: false,
      reason: "forbidden",
    });
    expect(
      await readPublished(store, pub.value.slug, T0 + 2000),
    ).not.toBeNull();
  });
  it("treats expired bills as gone", async () => {
    let now = 1000;
    const store = createMemoryStore(() => now);
    const pub = await publishBill(store, toSnapshot(bill()), now);
    if (!pub.ok) throw new Error("publish failed");
    now = 1000 + TTL_MS + 1;
    expect(await readPublished(store, pub.value.slug, now)).toBeNull();
    expect(
      await updateBill(
        store,
        pub.value.slug,
        pub.value.token,
        toSnapshot(bill()),
        now,
      ),
    ).toEqual({ ok: false, reason: "not_found" });
  });
});

describe("rate limiter", () => {
  it("allows up to max per window, then recovers", async () => {
    let now = 0;
    const limit = createMemoryLimiter(2, 1000, () => now);
    expect(await limit("ip")).toBe(true);
    expect(await limit("ip")).toBe(true);
    expect(await limit("ip")).toBe(false);
    expect(await limit("other")).toBe(true);
    now = 1500;
    expect(await limit("ip")).toBe(true);
  });
});

describe("api handlers", () => {
  const allow = async () => true;
  const post = (body: unknown, headers: HeadersInit = {}) =>
    new Request("http://t/api/bills", {
      method: "POST",
      body: typeof body === "string" ? body : JSON.stringify(body),
      headers,
    });
  const authed = (method: string, token: string, body?: unknown) =>
    new Request("http://t/api/bills/x", {
      method,
      headers: { authorization: `Bearer ${token}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  it("publishes, updates and unpublishes end to end", async () => {
    const store = createMemoryStore();
    const snap = toSnapshot(bill());
    const res = await handlePublish(post(snap), store, allow);
    expect(res.status).toBe(201);
    expect(res.headers.get("cache-control")).toBe("no-store");
    const { slug, token } = await res.json();
    expect(slug).toMatch(SLUG_PATTERN);

    const put = await handleUpdate(
      authed("PUT", token, { ...snap, title: "New" }),
      slug,
      store,
      allow,
    );
    expect(put.status).toBe(200);
    expect((await readPublished(store, slug))?.snapshot.title).toBe("New");

    const del = await handleUnpublish(
      authed("DELETE", token),
      slug,
      store,
      allow,
    );
    expect(del.status).toBe(200);
    const again = await handleUnpublish(
      authed("DELETE", token),
      slug,
      store,
      allow,
    );
    expect(again.status).toBe(404);
  });
  it("rejects bad input with the right status", async () => {
    const store = createMemoryStore();
    expect((await handlePublish(post("not json"), store, allow)).status).toBe(
      400,
    );
    expect(
      (await handlePublish(post({ title: "x" }), store, allow)).status,
    ).toBe(400);
    expect(
      (
        await handlePublish(
          post("x".repeat(LIMITS.bodyBytes + 1)),
          store,
          allow,
        )
      ).status,
    ).toBe(413);
    expect(
      (
        await handlePublish(
          post("{}", { "content-length": String(LIMITS.bodyBytes + 1) }),
          store,
          allow,
        )
      ).status,
    ).toBe(413);
  });
  it("stops reading a streamed body that grows past the limit", async () => {
    const chunk = new TextEncoder().encode("x".repeat(40_000));
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent++ < 10) controller.enqueue(chunk);
        else controller.close();
      },
    });
    const req = new Request("http://t/api/bills", {
      method: "POST",
      body,
      // Node needs this to send a streamed body.
      duplex: "half",
    } as RequestInit);
    const res = await handlePublish(req, createMemoryStore(), allow);
    expect(res.status).toBe(413);
    expect(sent).toBeLessThan(10);
  });
  it("checks the token and the slug", async () => {
    const store = createMemoryStore();
    const snap = toSnapshot(bill());
    const { slug, token } = await (
      await handlePublish(post(snap), store, allow)
    ).json();
    const noAuth = new Request("http://t/x", {
      method: "PUT",
      body: JSON.stringify(snap),
    });
    expect((await handleUpdate(noAuth, slug, store, allow)).status).toBe(401);
    expect(
      (
        await handleUpdate(
          authed("PUT", newOwnerToken(), snap),
          slug,
          store,
          allow,
        )
      ).status,
    ).toBe(403);
    expect(
      (await handleUpdate(authed("PUT", token, snap), "bad", store, allow))
        .status,
    ).toBe(404);
    expect(
      (
        await handleUpdate(
          authed("PUT", token, snap),
          "AAAAAAAAAA",
          store,
          allow,
        )
      ).status,
    ).toBe(404);
  });
  it("limits callers and reports a missing store", async () => {
    const store = createMemoryStore();
    const deny = async () => false;
    const limited = await handlePublish(post(toSnapshot(bill())), store, deny);
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBe("60");
    expect((await handlePublish(post({}), null, allow)).status).toBe(503);
  });

  it("answers 503 storage_error when the store or limiter throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const boom = async (): Promise<never> => {
      throw new Error("WRONGPASS invalid token");
    };
    const broken: BillStore = {
      get: boom,
      create: boom,
      put: boom,
      delete: boom,
    };
    const token = "t".repeat(43);
    const snap = toSnapshot(bill());
    const responses = [
      await handlePublish(post(snap), broken, allow),
      await handlePublish(post(snap), createMemoryStore(), boom),
      await handleUpdate(
        authed("PUT", token, snap),
        "AAAAAAAAAA",
        broken,
        allow,
      ),
      await handleUnpublish(
        authed("DELETE", token),
        "AAAAAAAAAA",
        broken,
        allow,
      ),
    ];
    for (const res of responses) {
      expect(res.status).toBe(503);
      expect(await res.json()).toEqual({ error: "storage_error" });
      expect(res.headers.get("cache-control")).toBe("no-store");
    }
    vi.restoreAllMocks();
  });
});

describe("client errors", () => {
  afterEach(() => vi.unstubAllGlobals());
  const reply = (status: number, body: unknown) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(body, { status })),
    );

  it("tells a missing store apart from a store that is down", async () => {
    const snap = toSnapshot(bill());
    reply(503, { error: "storage_unavailable" });
    expect(await publishOnServer(snap)).toEqual({
      ok: false,
      error: "unavailable",
    });
    reply(503, { error: "storage_error" });
    expect(await publishOnServer(snap)).toEqual({ ok: false, error: "down" });
    reply(503, "not json");
    expect(await publishOnServer(snap)).toEqual({ ok: false, error: "down" });
    reply(500, {});
    expect(await publishOnServer(snap)).toEqual({ ok: false, error: "failed" });
  });
});

describe("expiresSoon (FR-31a, FR-31b)", () => {
  it("warns in the last 7 days, but not once the link has expired", async () => {
    const { expiresSoon } = await import("./client");
    const now = 1_000_000_000_000;
    const day = 86_400_000;
    const info = (expiresAt: number) => ({
      slug: "s",
      token: "t",
      publishedAt: 0,
      updatedAt: 0,
      expiresAt,
      contentHash: "h",
    });
    expect(expiresSoon(info(now + 3 * day), now)).toBe(true);
    expect(expiresSoon(info(now + 30 * day), now)).toBe(false);
    expect(expiresSoon(info(now - day), now)).toBe(false);
  });
});

describe("snapshot payment details and paid marks (payment-info design)", () => {
  const bca = { provider: "BCA", number: "1234567890", holder: "Ayu P" };
  // bill(): Ayu (first person) paid 55.000; Budi owes Ayu 11.000.
  const owed = { from: "b", to: "a", amount: 11000 };

  it("toSnapshot includes payTo only for receivers", () => {
    const s = toSnapshot({ ...bill(), payTo: { a: [bca], b: [bca] } });
    expect(s.payTo).toEqual([{ personId: "a", methods: [bca] }]);
  });

  it("toSnapshot leaves payTo and paid out when there are none", () => {
    const s = toSnapshot(bill());
    expect("payTo" in s).toBe(false);
    expect("paid" in s).toBe(false);
  });

  it("toSnapshot keeps only paid marks that match the settlement", () => {
    const s = toSnapshot({
      ...bill(),
      paid: [owed, { from: "b", to: "a", amount: 1 }],
    });
    expect(s.paid).toEqual([owed]);
  });

  it("parseSnapshot accepts a snapshot without payTo and paid", () => {
    const s = toSnapshot(bill());
    expect(parseSnapshot(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it("parseSnapshot keeps valid payTo and paid", () => {
    const s = toSnapshot({ ...bill(), payTo: { a: [bca] }, paid: [owed] });
    expect(parseSnapshot(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });

  it("parseSnapshot rejects payTo for an unknown person, more than 3 methods, or a bad number", () => {
    const s = toSnapshot(bill());
    const bad = (payTo: unknown) => parseSnapshot({ ...s, payTo });
    expect(bad([{ personId: "zz", methods: [bca] }])).toBeNull();
    expect(bad([{ personId: "a", methods: [bca, bca, bca, bca] }])).toBeNull();
    expect(
      bad([{ personId: "a", methods: [{ ...bca, number: "12ab" }] }]),
    ).toBeNull();
    expect(bad("a")).toBeNull();
  });

  it("parseSnapshot rejects paid with a non-integer amount or unknown person ids", () => {
    const s = toSnapshot(bill());
    const bad = (paid: unknown) => parseSnapshot({ ...s, paid });
    expect(bad([{ ...owed, amount: 1.5 }])).toBeNull();
    expect(bad([{ ...owed, from: "zz" }])).toBeNull();
    expect(bad([{ ...owed, to: "zz" }])).toBeNull();
  });

  it("parseSnapshot rejects two payTo entries for the same person", () => {
    const s = toSnapshot(bill());
    const entry = { personId: "a", methods: [bca] };
    expect(parseSnapshot({ ...s, payTo: [entry, entry] })).toBeNull();
  });

  it("toSnapshot sends the receipt total so the link knows it doesn't match", () => {
    const off = toSnapshot({ ...bill(), receiptTotal: 55001 });
    expect(off.receiptTotal).toBe(55001);
    const parsed = parseSnapshot(JSON.parse(JSON.stringify(off)));
    expect(parsed).toEqual(off);
    const result = calculateBill(snapshotToBill(parsed!, "s"));
    expect(result.issues.some((i) => i.type === "receiptMismatch")).toBe(true);
  });

  it("toSnapshot leaves the receipt total out when none was typed", () => {
    expect("receiptTotal" in toSnapshot(bill())).toBe(false);
  });

  it("parseSnapshot rejects a receipt total that isn't whole minor units", () => {
    const s = toSnapshot(bill());
    expect(parseSnapshot({ ...s, receiptTotal: 1.5 })).toBeNull();
    expect(parseSnapshot({ ...s, receiptTotal: -1 })).toBeNull();
  });

  it("parseSnapshot drops extra fields inside a method", () => {
    const s = toSnapshot({ ...bill(), payTo: { a: [bca] } });
    const raw = JSON.parse(JSON.stringify(s));
    raw.payTo[0].methods[0].evil = "x";
    raw.payTo[0].evil = "x";
    raw.paid = [{ ...owed, evil: "x" }];
    expect(parseSnapshot(raw)).toEqual({ ...s, paid: [owed] });
  });
});

import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createBill, type StoredBill } from "../bill";
import {
  getBill,
  listFriends,
  putBill,
  putFriend,
  resetConnectionForTests,
} from "./db";
import {
  clearPending,
  flushPending,
  readPending,
  removeFriend,
  saveFriend,
  savePending,
} from "./pending";

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
}

const bill = (updatedAt: number, title = ""): StoredBill => ({
  ...createBill({ id: "b", now: 0, date: "2026-11-20", currency: "IDR" }),
  title,
  updatedAt,
});

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetConnectionForTests();
  vi.stubGlobal("localStorage", memoryStorage());
});
afterEach(() => vi.unstubAllGlobals());

describe("pending bill (FR-35 safety net)", () => {
  it("finishes a write that never reached IndexedDB", async () => {
    await putBill(bill(1, "old"));
    savePending(bill(2, "new"));
    await flushPending();
    expect((await getBill("b"))?.title).toBe("new");
    expect(readPending()).toBeNull();
  });

  it("never overwrites a newer stored copy", async () => {
    await putBill(bill(5, "newer"));
    savePending(bill(2, "older"));
    await flushPending();
    expect((await getBill("b"))?.title).toBe("newer");
    expect(readPending()).toBeNull();
  });

  it("restores a bill that was never stored", async () => {
    savePending(bill(1, "only here"));
    await flushPending();
    expect((await getBill("b"))?.title).toBe("only here");
  });

  it("does nothing without a pending copy", async () => {
    await expect(flushPending()).resolves.toBeUndefined();
  });

  it("clears only the exact version that was saved", () => {
    savePending(bill(2));
    clearPending(bill(1));
    expect(readPending()?.updatedAt).toBe(2);
    clearPending(bill(2));
    expect(readPending()).toBeNull();
  });

  it("survives broken or blocked storage", async () => {
    localStorage.setItem("splitbill:pendingBill", "{not json");
    expect(readPending()).toBeNull();

    const throwing = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    };
    vi.stubGlobal("localStorage", throwing);
    expect(() => savePending(bill(1))).not.toThrow();
    expect(readPending()).toBeNull();
  });

  it("ignores a failing remove", () => {
    const store = memoryStorage();
    vi.stubGlobal("localStorage", {
      ...store,
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    savePending(bill(1));
    expect(() => clearPending(bill(1))).not.toThrow();
  });
});

describe("pending friends (FR-4 safety net)", () => {
  const ayu = { id: "f1", name: "Ayu", uses: 1, lastUsed: 1 };

  it("saves a friend and leaves nothing pending", async () => {
    await saveFriend(ayu);
    expect(await listFriends()).toEqual([ayu]);
    expect(localStorage.getItem("splitbill:pendingFriends")).toBeNull();
  });

  it("finishes a friend write that was dropped", async () => {
    localStorage.setItem(
      "splitbill:pendingFriends",
      JSON.stringify({ f1: ayu }),
    );
    await flushPending();
    expect(await listFriends()).toEqual([ayu]);
    expect(localStorage.getItem("splitbill:pendingFriends")).toBeNull();
  });

  it("keeps a newer pending version written meanwhile", async () => {
    const newer = { ...ayu, uses: 2 };
    const save = saveFriend(ayu);
    localStorage.setItem(
      "splitbill:pendingFriends",
      JSON.stringify({ f1: newer }),
    );
    await save;
    expect(
      JSON.parse(localStorage.getItem("splitbill:pendingFriends")!),
    ).toEqual({
      f1: newer,
    });
  });

  it("doesn't resurrect a deleted friend", async () => {
    await putFriend(ayu);
    localStorage.setItem(
      "splitbill:pendingFriends",
      JSON.stringify({ f1: ayu }),
    );
    await removeFriend("f1");
    await flushPending();
    expect(await listFriends()).toEqual([]);
  });

  it("treats unreadable pending friends as none", async () => {
    localStorage.setItem("splitbill:pendingFriends", "{oops");
    await expect(flushPending()).resolves.toBeUndefined();
    expect(await listFriends()).toEqual([]);
  });

  it("still saves when localStorage is blocked", async () => {
    vi.stubGlobal("localStorage", {
      getItem: () => null,
      setItem: () => {
        throw new Error("blocked");
      },
      removeItem: () => {
        throw new Error("blocked");
      },
    });
    await saveFriend(ayu);
    expect(await listFriends()).toEqual([ayu]);
  });
});

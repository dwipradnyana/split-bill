import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { createBill } from "../bill";
import {
  clearSetting,
  deleteBill,
  deleteFriend,
  getBill,
  getSetting,
  listBills,
  listFriends,
  putBill,
  putFriend,
  resetConnectionForTests,
  setSetting,
} from "./db";

beforeEach(() => {
  globalThis.indexedDB = new IDBFactory();
  resetConnectionForTests();
});

const bill = (id: string, updatedAt: number) => ({
  ...createBill({ id, now: 0, date: "2026-11-20", currency: "IDR" }),
  updatedAt,
});

describe("storage", () => {
  it("saves, lists newest first, and deletes bills", async () => {
    await putBill(bill("a", 1));
    await putBill(bill("b", 3));
    await putBill(bill("c", 2));
    expect((await listBills()).map((b) => b.id)).toEqual(["b", "c", "a"]);
    expect((await getBill("a"))?.id).toBe("a");
    await deleteBill("a");
    expect(await getBill("a")).toBeUndefined();
  });

  it("overwrites a bill on save (autosave)", async () => {
    await putBill(bill("a", 1));
    await putBill({ ...bill("a", 2), title: "Dinner" });
    expect(await listBills()).toHaveLength(1);
    expect((await getBill("a"))?.title).toBe("Dinner");
  });

  it("stores friends", async () => {
    await putFriend({ id: "f", name: "Budi", uses: 1, lastUsed: 1 });
    expect(await listFriends()).toEqual([
      { id: "f", name: "Budi", uses: 1, lastUsed: 1 },
    ]);
    await deleteFriend("f");
    expect(await listFriends()).toEqual([]);
  });

  it("stores settings", async () => {
    expect(await getSetting("lastCurrency")).toBeUndefined();
    await setSetting("lastCurrency", "USD");
    expect(await getSetting("lastCurrency")).toBe("USD");
    await clearSetting("lastCurrency");
    expect(await getSetting("lastCurrency")).toBeUndefined();
  });

  it("reports a failed open and can retry", async () => {
    const broken = {
      open() {
        const req: Partial<IDBOpenDBRequest> = {
          error: new DOMException("blocked"),
        };
        queueMicrotask(() =>
          req.onerror?.call(req as IDBOpenDBRequest, new Event("error")),
        );
        return req;
      },
    };
    globalThis.indexedDB = broken as unknown as IDBFactory;
    await expect(listBills()).rejects.toThrow("blocked");
    globalThis.indexedDB = new IDBFactory();
    await expect(listBills()).resolves.toEqual([]);
  });
});

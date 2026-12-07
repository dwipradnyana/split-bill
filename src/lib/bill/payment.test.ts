import { describe, expect, it } from "vitest";
import { createBill, removePerson, type StoredBill } from "./model";
import {
  cleanMethods,
  MAX_METHODS,
  methodsFromRows,
  parseMethod,
  rowProblem,
  setPersonPayTo,
  type PaymentMethod,
} from "./payment";

const bca: PaymentMethod = {
  provider: "BCA",
  number: "1234 5678-90",
  holder: "Ayu P",
};

function bill(): StoredBill {
  return {
    ...createBill({ id: "x", now: 1, date: "2026-12-01", currency: "IDR" }),
    people: [
      { id: "a", name: "Ayu" },
      { id: "b", name: "Budi" },
    ],
  };
}

describe("parseMethod", () => {
  it("accepts a bank account with spaces and dashes", () => {
    expect(parseMethod(bca)).toEqual(bca);
  });
  it("trims and drops an empty holder", () => {
    expect(
      parseMethod({ provider: " GoPay ", number: " 0812 ", holder: "  " }),
    ).toEqual({ provider: "GoPay", number: "0812" });
  });
  it("accepts a leading +", () => {
    expect(parseMethod({ provider: "OVO", number: "+62 812" })?.number).toBe(
      "+62 812",
    );
  });
  it("rejects bad input", () => {
    expect(parseMethod({ provider: "", number: "123" })).toBeNull();
    expect(parseMethod({ provider: "BCA", number: "12a4" })).toBeNull();
    expect(parseMethod({ provider: "BCA", number: "- -" })).toBeNull();
    expect(parseMethod({ provider: "BCA", number: "1".repeat(35) })).toBeNull();
    expect(parseMethod({ provider: "x".repeat(31), number: "123" })).toBeNull();
    expect(
      parseMethod({ provider: "BCA", number: "123", holder: "h".repeat(101) }),
    ).toBeNull();
    expect(parseMethod("BCA 123")).toBeNull();
  });
  it("copies only known fields", () => {
    expect(parseMethod({ ...bca, evil: "<script>" })).toEqual(bca);
  });
});

describe("cleanMethods", () => {
  it("keeps valid methods, at most 3", () => {
    const list = [bca, { provider: "" }, bca, bca, bca];
    expect(cleanMethods(list)).toHaveLength(MAX_METHODS);
    expect(MAX_METHODS).toBe(3);
  });
});

describe("payTo on a bill", () => {
  it("setPersonPayTo sets and, with [], removes the person's key", () => {
    const b = setPersonPayTo(bill(), "a", [bca]);
    expect(b.payTo).toEqual({ a: [bca] });
    expect(setPersonPayTo(b, "a", []).payTo).toBeUndefined();
  });
  it("removePerson also drops that person's payTo and paid marks", () => {
    const b: StoredBill = {
      ...setPersonPayTo(setPersonPayTo(bill(), "a", [bca]), "b", [bca]),
      paid: [
        { from: "b", to: "a", amount: 100 },
        { from: "a", to: "b", amount: 50 },
      ],
    };
    const r = removePerson(b, "b");
    expect(r.payTo).toEqual({ a: [bca] });
    expect(r.paid).toBeUndefined();
  });
});

describe("methodsFromRows (editor)", () => {
  const row = (provider: string, number: string, holder = "") => ({
    provider,
    number,
    holder,
  });
  it("gives the valid methods and skips blank rows", () => {
    const r = methodsFromRows([row("BCA", "123"), row("", "")]);
    expect(r.methods).toEqual([{ provider: "BCA", number: "123" }]);
    expect(r.invalid).toEqual([false, false]);
  });
  it("gives no methods while any row is invalid, so nothing saved is lost", () => {
    const r = methodsFromRows([row("BCA", "123"), row("OVO", "12ab")]);
    expect(r.methods).toBeNull();
    expect(r.invalid).toEqual([false, true]);
  });
});

describe("rowProblem (editor)", () => {
  const row = (provider: string, number: string, holder = "") => ({
    provider,
    number,
    holder,
  });
  it("names the bank or e-wallet field when only it is empty", () => {
    expect(rowProblem(row("", "123"))).toBe("provider");
  });
  it("names the number field when the number is empty or not digits", () => {
    expect(rowProblem(row("BCA", ""))).toBe("number");
    expect(rowProblem(row("BCA", "12ab"))).toBe("number");
  });
  it("is null for a valid row and for a blank row", () => {
    expect(rowProblem(row("BCA", "123"))).toBeNull();
    expect(rowProblem(row("", ""))).toBeNull();
  });
});

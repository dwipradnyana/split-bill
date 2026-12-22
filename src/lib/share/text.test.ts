import { describe, expect, it } from "vitest";
import { computeBill, createBill, type StoredBill } from "../bill";
import {
  buildShareMessage,
  buildShareText,
  imageFileName,
  whatsappUrl,
} from "./text";

function bill(): StoredBill {
  return {
    ...createBill({ id: "x", now: 1, date: "2026-11-22", currency: "IDR" }),
    title: "Dinner at Warung X",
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
    payment: { kind: "single", personId: "a" },
  };
}

describe("buildShareText", () => {
  it("lists people, total and settlement with WhatsApp bold", () => {
    const b = bill();
    const text = buildShareText(b, computeBill(b), { locale: "en-US" });
    expect(text).toBe(
      [
        "*Dinner at Warung X*",
        "22 Nov 2026",
        "",
        "*Ayu*: IDR 40,000",
        "*Budi*: IDR 10,000",
        "",
        "Total: *IDR 50,000*",
        "",
        "*Who pays whom*",
        "Budi → Ayu: IDR 10,000",
      ].join("\n"),
    );
  });
  it("appends the link when given", () => {
    const b = bill();
    const text = buildShareText(b, computeBill(b), {
      link: "https://x.test/b/abc",
      locale: "en-US",
    });
    expect(text.endsWith("\n\nhttps://x.test/b/abc")).toBe(true);
  });
});

describe("share helpers", () => {
  it("builds the short message", () => {
    expect(buildShareMessage(bill())).toBe("Bill: Dinner at Warung X.");
    expect(buildShareMessage(bill(), "https://x.test/b/a")).toBe(
      "Bill: Dinner at Warung X. Details: https://x.test/b/a",
    );
  });
  it("encodes the wa.me url", () => {
    expect(whatsappUrl("a b\n*c*")).toBe("https://wa.me/?text=a%20b%0A*c*");
  });
  it("makes a safe file name", () => {
    expect(imageFileName(bill())).toBe("Dinner-at-Warung-X.png");
    expect(imageFileName({ ...bill(), title: "///" })).toBe("bill.png");
    expect(imageFileName({ ...bill(), title: "" })).toBe(
      "Bill-22-Nov-2026.png",
    );
  });
});

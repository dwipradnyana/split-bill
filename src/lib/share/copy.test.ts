import { describe, expect, it } from "vitest";
import { amountText, copyText } from "./copy";

describe("copyText", () => {
  it("copyText strips spaces and dashes", () => {
    expect(copyText("1234 5678-90")).toBe("1234567890");
    expect(copyText("+62 812-3456")).toBe("+628123456");
  });
});

describe("amountText", () => {
  it("amountText gives plain digits", () => {
    expect(amountText(40425, "IDR")).toBe("40425");
    expect(amountText(1250, "USD")).toBe("12.50");
    expect(amountText(5, "USD")).toBe("0.05");
  });
});

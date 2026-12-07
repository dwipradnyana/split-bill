import { describe, expect, it } from "vitest";
import { paidNotSentText } from "./publishErrors";

describe("paidNotSentText", () => {
  it("says the mark is saved and why the link wasn't updated", () => {
    const offline = paidNotSentText("offline");
    expect(offline).toMatch(/^Saved here, but the link wasn't updated\./);
    expect(offline).toMatch(/online/);
  });

  it("gives different advice for different failures", () => {
    const texts = new Set(
      (["offline", "rate_limited", "gone", "forbidden", "down"] as const).map(
        paidNotSentText,
      ),
    );
    expect(texts.size).toBe(5);
  });

  it("tells the owner to make a new link when the old one is gone", () => {
    expect(paidNotSentText("gone")).toMatch(/new one/);
  });
});

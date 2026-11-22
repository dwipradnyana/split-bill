import { describe, expect, it } from "vitest";
import { fill, people } from "./fill";

describe("fill", () => {
  it("replaces known placeholders and leaves others", () => {
    expect(fill("{name} owes {n}", { name: "Citra", n: 3 })).toBe(
      "Citra owes 3",
    );
    expect(fill("Hi {who}", {})).toBe("Hi {who}");
  });

  it("pluralizes people", () => {
    expect(people(1)).toBe("1 person");
    expect(people(4)).toBe("4 people");
  });
});

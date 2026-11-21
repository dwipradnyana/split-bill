import { describe, expect, it } from "vitest";
import {
  allocateEqualCapped,
  allocateEven,
  allocateOrZero,
  allocateProportional,
  percentOf,
} from "./allocate";

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

describe("allocateProportional", () => {
  it("splits exactly when it divides evenly", () => {
    expect(allocateProportional(7000, [30000, 30000, 35000, 45000])).toEqual([
      1500, 1500, 1750, 2250,
    ]);
  });

  it("gives leftover units to the largest remainders (FR-40)", () => {
    // 100 by 1:1:1 → 33.33 each; one unit left, ties → first index.
    expect(allocateProportional(100, [1, 1, 1])).toEqual([34, 33, 33]);
    // 10 by 1:2:3 → 1.67, 3.33, 5 → the .67 wins.
    expect(allocateProportional(10, [1, 2, 3])).toEqual([2, 3, 5]);
  });

  it("gives nothing to zero weights", () => {
    expect(allocateProportional(5, [0, 1, 0, 1])).toEqual([0, 3, 0, 2]);
  });

  it("handles zero amounts and zero weights", () => {
    expect(allocateProportional(0, [0, 0])).toEqual([0, 0]);
    expect(allocateProportional(0, [])).toEqual([]);
    expect(() => allocateProportional(1, [0, 0])).toThrow(RangeError);
    expect(() => allocateProportional(1, [])).toThrow(RangeError);
  });

  it("stays exact for huge amounts × weights", () => {
    const big = Number.MAX_SAFE_INTEGER;
    const parts = allocateProportional(big, [big, 1, big]);
    expect(sum(parts)).toBe(big);
    expect(parts[0] - parts[2]).toBeLessThanOrEqual(1);
  });

  it("rejects invalid input", () => {
    expect(() => allocateProportional(-1, [1])).toThrow(RangeError);
    expect(() => allocateProportional(1.5, [1])).toThrow(RangeError);
    expect(() => allocateProportional(1, [-1, 2])).toThrow(RangeError);
  });
});

describe("allocateEven", () => {
  it("splits as evenly as possible", () => {
    expect(allocateEven(50000, 2)).toEqual([25000, 25000]);
    expect(allocateEven(10000, 3)).toEqual([3334, 3333, 3333]);
    expect(allocateEven(2, 3)).toEqual([1, 1, 0]);
  });
});

describe("allocateOrZero", () => {
  it("returns zeros when there is nowhere to put the amount", () => {
    expect(allocateOrZero(100, [0, 0])).toEqual([0, 0]);
    expect(allocateOrZero(100, [-5, 0])).toEqual([0, 0]);
  });

  it("treats negative weights as zero", () => {
    expect(allocateOrZero(100, [-5, 1, 1])).toEqual([0, 50, 50]);
  });
});

describe("allocateEqualCapped (decision 13)", () => {
  it("splits equally among people with items only", () => {
    const r = allocateEqualCapped(30000, [50000, 0, 40000], [50000, 0, 40000]);
    expect(r).toEqual({ parts: [15000, 0, 15000], unplaced: 0 });
  });

  it("caps at each person's room and spreads the excess by subtotal", () => {
    // Equal share 10000 each; A only has 4000 → excess 6000 to B:C at 2:1.
    const r = allocateEqualCapped(
      30000,
      [4000, 60000, 30000],
      [4000, 60000, 30000],
    );
    expect(r).toEqual({ parts: [4000, 14000, 12000], unplaced: 0 });
  });

  it("re-caps when the excess overflows someone else", () => {
    // Share 3000 each; A has room 1000 → excess 2000 to B:C by 3100:20000
    // (268 / 1732). B only has 100 room left → its other 168 goes to C.
    const r = allocateEqualCapped(
      9000,
      [1000, 3100, 20000],
      [1000, 3100, 20000],
    );
    expect(r.parts).toEqual([1000, 3100, 4900]);
    expect(sum(r.parts)).toBe(9000);
  });

  it("reports what can't be placed", () => {
    expect(allocateEqualCapped(500, [0, 0], [0, 0])).toEqual({
      parts: [0, 0],
      unplaced: 500,
    });
    expect(allocateEqualCapped(500, [100, 200], [100, 200])).toEqual({
      parts: [100, 200],
      unplaced: 200,
    });
  });

  it("skips people with no room left", () => {
    const r = allocateEqualCapped(1000, [5000, 5000], [0, 5000]);
    expect(r).toEqual({ parts: [0, 1000], unplaced: 0 });
  });
});

describe("percentOf", () => {
  it("rounds half up to a whole minor unit", () => {
    expect(percentOf(140000, 500)).toBe(7000);
    expect(percentOf(147000, 1000)).toBe(14700);
    expect(percentOf(5, 1000)).toBe(1); // 0.5 → 1
    expect(percentOf(4, 1000)).toBe(0); // 0.4 → 0
    expect(percentOf(1999, 1100)).toBe(220); // 219.89
    expect(percentOf(0, 1000)).toBe(0);
  });

  it("supports fractional percentages via basis points", () => {
    expect(percentOf(100000, 750)).toBe(7500); // 7.5%
  });

  it("rejects invalid input", () => {
    expect(() => percentOf(100, 1.5)).toThrow(RangeError);
    expect(() => percentOf(-100, 10)).toThrow(RangeError);
  });
});

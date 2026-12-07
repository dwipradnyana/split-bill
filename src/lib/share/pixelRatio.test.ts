import { describe, expect, it } from "vitest";
import { MAX_IMAGE_PIXELS, sharePixelRatio } from "./pixelRatio";

describe("sharePixelRatio", () => {
  it("returns 2 for a normal card", () => {
    expect(sharePixelRatio(1080, 2400)).toBe(2);
  });

  it("caps the ratio so the canvas stays under 16M pixels", () => {
    const r = sharePixelRatio(1080, 12000);
    expect(r).toBeLessThan(2);
    expect(1080 * r * 12000 * r).toBeLessThanOrEqual(MAX_IMAGE_PIXELS);
  });

  it("goes below 1 for a card too tall even at 1x, so the image isn't blank", () => {
    const r = sharePixelRatio(1080, 40000);
    expect(r).toBeLessThan(1);
    expect(1080 * r * 40000 * r).toBeLessThanOrEqual(MAX_IMAGE_PIXELS);
  });

  it("never goes below a quarter, where text would be unreadable", () => {
    expect(sharePixelRatio(1080, 10_000_000)).toBe(0.25);
  });
});

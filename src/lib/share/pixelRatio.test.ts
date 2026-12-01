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

  it("never goes below 1", () => {
    expect(sharePixelRatio(1080, 40000)).toBe(1);
  });
});

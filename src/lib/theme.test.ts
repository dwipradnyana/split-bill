import { describe, expect, it } from "vitest";
import {
  ACCENTS,
  GROUND,
  contrast,
  cssVars,
  isAccent,
  isAppearance,
  themeColors,
} from "./theme";

/** Composites an rgba() color over a solid hex background. */
function over(rgba: string, bg: string): string {
  const [r, g, b, a] = rgba.match(/[\d.]+/g)!.map(Number);
  const base = [1, 3, 5].map((i) => parseInt(bg.slice(i, i + 2), 16));
  return (
    "#" +
    [r, g, b]
      .map((c, i) =>
        Math.round(base[i] + (c - base[i]) * a)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

describe("theme contrast (NFR-14)", () => {
  for (const dark of [true, false]) {
    for (const { name, hex } of ACCENTS) {
      it(`${name} in ${dark ? "dark" : "light"} mode reads at AA`, () => {
        const t = themeColors(hex, dark);
        expect(contrast(t.onAccent, t.accent)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(t.ink, over(t.soft, t.card))).toBeGreaterThanOrEqual(
          4.5,
        );
      });
    }
  }

  it("keeps the ground text pairs at AA", () => {
    for (const g of [GROUND.dark, GROUND.light]) {
      for (const surface of [g.bg, g.card, g.card2]) {
        expect(contrast(g.fg, surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(g.muted, surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(g.warn, surface)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

describe("theme helpers", () => {
  it("validates stored values", () => {
    expect(isAccent("#C6F432")).toBe(true);
    expect(isAccent("#123456")).toBe(false);
    expect(isAppearance("system")).toBe(true);
    expect(isAppearance("sepia")).toBe(false);
  });

  it("maps colors to CSS variables", () => {
    const vars = cssVars(themeColors("#2F5BFF", false));
    expect(vars["--accent"]).toBe("#2F5BFF");
    expect(vars["--on-accent"]).toBe("#FFFFFF");
    expect(Object.keys(vars)).toHaveLength(11);
  });
});

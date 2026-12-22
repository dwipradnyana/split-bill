import { describe, expect, it } from "vitest";
import {
  HUES,
  SCREEN_HUES,
  contrast,
  cssVars,
  screenCss,
  themeColors,
  type HueName,
} from "./theme";

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/** Composites an rgba() color over a solid hex background. */
function over(color: string, bg: string): string {
  if (!color.startsWith("rgba")) return color;
  const [r, g, b, a] = color.match(/[\d.]+/g)!.map(Number);
  const base = rgb(bg);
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

const hues = Object.keys(HUES) as HueName[];
const modes = hues.flatMap((h) => [[h, false] as const, [h, true] as const]);

describe("screen colors (NFR-5, NFR-14)", () => {
  it.each(modes)("%s (dark: %s): text on the screen passes AA", (hue, dark) => {
    const c = themeColors(hue, dark);
    for (const [fg, bg] of [
      [c.fg, c.bg],
      [c.sub, c.bg],
      [c.fg, over(c.glass, c.bg)],
      [c.btnFg, c.btnBg],
    ]) {
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(modes)("%s (dark: %s): text on cards passes AA", (hue, dark) => {
    const c = themeColors(hue, dark);
    for (const bg of [c.card, c.field]) {
      expect(contrast(c.cardFg, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(c.cardSub, bg)).toBeGreaterThanOrEqual(4.5);
    }
    for (const [fg, bg] of [
      [c.warnFg, c.warnBg],
      [c.okFg, c.okBg],
      [c.badFg, c.badBg],
    ]) {
      expect(contrast(fg, over(bg, c.card))).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(c.badFg, c.card)).toBeGreaterThanOrEqual(4.5);
    // The main button stands out from the screen (WCAG 1.4.11).
    expect(contrast(c.btnBg, c.bg)).toBeGreaterThanOrEqual(3);
  });

  it("no screen is green: blue always outweighs green", () => {
    for (const hue of Object.values(SCREEN_HUES)) {
      for (const hex of [HUES[hue].light, HUES[hue].dark.bg]) {
        const [, g, b] = rgb(hex);
        expect(b).toBeGreaterThan(g);
      }
    }
  });

  it("cards look the same on every screen in light mode", () => {
    const cards = hues.map((h) => {
      const c = themeColors(h, false);
      return [c.card, c.cardFg, c.cardSub, c.line, c.field].join();
    });
    expect(new Set(cards).size).toBe(1);
  });
});

describe("css output", () => {
  it("maps colors to kebab-case CSS variables", () => {
    const vars = cssVars(themeColors("violet", false));
    expect(vars["--bg"]).toBe("#6848A7");
    expect(vars["--card-fg"]).toBe("#1C1530");
    expect(Object.keys(vars)).toHaveLength(17);
  });

  it("writes light and dark rules for one screen", () => {
    const css = screenCss("items");
    expect(css).toContain(':root:has([data-screen="items"]:not(');
    expect(css).toContain("@media (prefers-color-scheme: dark)");
    expect(css).toContain("--bg:#4D52AF");
    expect(css).toContain("--bg:#21243B");
  });
});

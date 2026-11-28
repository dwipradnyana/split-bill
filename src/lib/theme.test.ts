import { describe, expect, it } from "vitest";
import {
  SCREEN_COLORS,
  contrast,
  cssVars,
  screenCss,
  themeColors,
} from "./theme";

/** Composites an rgba() color over a solid hex background. */
function over(color: string, bg: string): string {
  if (!color.startsWith("rgba")) return color;
  const [r, g, b, a] = color.match(/[\d.]+/g)!.map(Number);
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

const colors = [...new Set(Object.values(SCREEN_COLORS))];

describe("screen colors (NFR-5, NFR-14)", () => {
  it.each(colors)("light %s: text, sub text and button pass AA", (hex) => {
    const c = themeColors(hex, false);
    expect(contrast(c.fg, c.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.sub, c.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.btnFg, c.btnBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.fg, over(c.glass, c.bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each(colors)("dark %s: text, sub text and button pass AA", (hex) => {
    const c = themeColors(hex, true);
    expect(contrast(c.fg, c.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.sub, c.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.btnFg, c.btnBg)).toBeGreaterThanOrEqual(4.5);
  });

  it.each([false, true])("card pairs pass AA (dark: %s)", (dark) => {
    const c = themeColors("#138A55", dark);
    expect(contrast(c.cardFg, c.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.cardSub, c.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.cardFg, c.field)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(c.cardSub, c.field)).toBeGreaterThanOrEqual(4.5);
    for (const [fg, bg] of [
      [c.warnFg, c.warnBg],
      [c.okFg, c.okBg],
      [c.badFg, c.badBg],
    ]) {
      expect(contrast(fg, over(bg, c.card))).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(c.badFg, c.card)).toBeGreaterThanOrEqual(4.5);
  });

  it("keeps the designed background when it already passes", () => {
    expect(themeColors("#6A3DF0", false).bg).toBe("#6A3DF0");
    expect(themeColors("#6A3DF0", false).fg).toBe("#FFFFFF");
    expect(themeColors("#FFB020", false).fg).toBe("#1C1530");
  });

  it("darkens a background that is too light for its text", () => {
    const leaf = themeColors("#138A55", false);
    expect(leaf.bg).not.toBe("#138A55");
    expect(leaf.accent).toBe("#138A55");
  });

  it("uses the dark ground in dark mode", () => {
    const c = themeColors("#E0473B", true);
    expect(c.bg).toBe("#17121F");
    expect(c.card).toBe("#251E33");
  });
});

describe("css output", () => {
  it("maps colors to kebab-case CSS variables", () => {
    const vars = cssVars(themeColors("#2F6FED", false));
    expect(vars["--accent"]).toBe("#2F6FED");
    expect(vars["--card-fg"]).toBe("#1C1530");
    expect(Object.keys(vars)).toHaveLength(19);
  });

  it("writes light and dark rules for one screen", () => {
    const css = screenCss("items");
    expect(css).toContain(':root:has([data-screen="items"])');
    expect(css).toContain("@media (prefers-color-scheme: dark)");
    expect(css).toContain("--bg:#17121F");
  });
});

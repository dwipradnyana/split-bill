/**
 * Version 2 "Bento" theme: a neutral ground plus one accent the owner picks.
 * Colors that sit on or next to the accent are derived so text always meets
 * WCAG AA 4.5:1 (NFR-14), whatever the accent and mode.
 */

export const ACCENTS = [
  { name: "Lime", hex: "#C6F432" },
  { name: "Violet", hex: "#8B5CF6" },
  { name: "Coral", hex: "#FF6B4A" },
  { name: "Sky", hex: "#38BDF8" },
  { name: "Mint", hex: "#34D399" },
  { name: "Pink", hex: "#F472B6" },
  { name: "Amber", hex: "#FBBF24" },
  { name: "Cobalt", hex: "#2F5BFF" },
] as const;

export type AccentHex = (typeof ACCENTS)[number]["hex"];
export type Appearance = "system" | "light" | "dark";

export const DEFAULT_ACCENT: AccentHex = "#C6F432";
export const DEFAULT_APPEARANCE: Appearance = "system";

export const GROUND = {
  dark: {
    bg: "#0B0B0F",
    card: "#18181E",
    card2: "#26262E",
    fg: "#F5F5F7",
    muted: "#A3A3AE",
    line: "#33333D",
    warn: "#FFB547",
  },
  light: {
    bg: "#F2F1EC",
    card: "#FFFFFF",
    card2: "#E7E6E0",
    fg: "#111114",
    muted: "#5C5C66",
    line: "#D9D8D1",
    warn: "#8A5300",
  },
} as const;

type Rgb = [number, number, number];

const toRgb = (hex: string): Rgb => {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as Rgb;
};
const toHex = (rgb: Rgb) =>
  "#" +
  rgb
    .map((c) => Math.round(c).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

/** Mixes `color` toward `target` by `weight` (0 = color, 1 = target). */
const mix = (color: Rgb, target: Rgb, weight: number): Rgb =>
  color.map((c, i) => c + (target[i] - c) * weight) as Rgb;

function luminance(hex: string): number {
  const lin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = toRgb(hex).map(lin);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio between two colors. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const SOFT_ALPHA = { dark: 0.18, light: 0.22 };
const BLACK = "#0B0B0F";
const WHITE = "#FFFFFF";

export interface ThemeColors {
  bg: string;
  card: string;
  card2: string;
  fg: string;
  muted: string;
  line: string;
  warn: string;
  accent: string;
  /** Text and icons on an accent fill. */
  onAccent: string;
  /** Translucent accent for chips and badges. */
  soft: string;
  /** Text on `soft`. */
  ink: string;
}

export function themeColors(accent: string, dark: boolean): ThemeColors {
  const ground = dark ? GROUND.dark : GROUND.light;
  const rgb = toRgb(accent);
  const alpha = dark ? SOFT_ALPHA.dark : SOFT_ALPHA.light;
  // `soft` as it actually renders over a card, for the contrast check.
  const softOnCard = toHex(mix(toRgb(ground.card), rgb, alpha));

  // Ink starts at the accent and moves toward white (dark) or black (light)
  // until it reads on the soft chip.
  const target = toRgb(dark ? WHITE : BLACK);
  let ink = accent.toUpperCase();
  for (let w = 0.05; contrast(ink, softOnCard) < 4.5 && w <= 1; w += 0.05) {
    ink = toHex(mix(rgb, target, w));
  }

  return {
    ...ground,
    accent: accent.toUpperCase(),
    onAccent:
      contrast(BLACK, accent) >= contrast(WHITE, accent) ? BLACK : WHITE,
    soft: `rgba(${rgb.join(", ")}, ${alpha})`,
    ink,
  };
}

export function isAccent(value: unknown): value is AccentHex {
  return ACCENTS.some((a) => a.hex === value);
}

export function isAppearance(value: unknown): value is Appearance {
  return value === "system" || value === "light" || value === "dark";
}

/** CSS custom properties for a theme, as set on <html>. */
export function cssVars(c: ThemeColors): Record<string, string> {
  return {
    "--bg": c.bg,
    "--card": c.card,
    "--card2": c.card2,
    "--fg": c.fg,
    "--muted": c.muted,
    "--line": c.line,
    "--warn": c.warn,
    "--accent": c.accent,
    "--on-accent": c.onAccent,
    "--soft": c.soft,
    "--ink": c.ink,
  };
}

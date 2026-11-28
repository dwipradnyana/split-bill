/**
 * Design Version 3 "Bill & friends" colors (NFR-5). There is no theme
 * picker: every screen has its own color from the jungle palette. In light
 * mode it fills the screen behind cream cards; in dark mode it colors the
 * buttons. Where a raw palette color is too light or dark for its text, the
 * background is nudged just enough to keep WCAG AA 4.5:1 (NFR-14).
 */

export const PALETTE = {
  leaf: "#138A55",
  grape: "#6A3DF0",
  mango: "#FFB020",
  lagoon: "#0A8CA3",
  chili: "#E0473B",
  berry: "#C2337A",
  cobalt: "#2F6FED",
  cocoa: "#8A5A3C",
} as const;

export const SCREEN_COLORS = {
  home: PALETTE.leaf,
  start: PALETTE.grape,
  setup: PALETTE.grape,
  items: PALETTE.mango,
  extras: PALETTE.cobalt,
  summary: PALETTE.chili,
  share: PALETTE.berry,
  view: PALETTE.leaf,
  friends: PALETTE.cocoa,
  scan: PALETTE.lagoon,
  fallback: PALETTE.leaf,
} as const;

export type ScreenKey = keyof typeof SCREEN_COLORS;

export const INK = "#1C1530";
export const CREAM = "#FFF6E9";
const WHITE = "#FFFFFF";
const BLACK = "#000000";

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
const mix = (color: string, target: string, weight: number): string => {
  const a = toRgb(color);
  const b = toRgb(target);
  return toHex(a.map((c, i) => c + (b[i] - c) * weight) as Rgb);
};

export function luminance(hex: string): number {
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

/** Ink on light colors, white on dark ones (the design's 0.25 cut). */
const textOn = (bg: string) => (luminance(bg) > 0.25 ? INK : WHITE);

/** Moves `bg` away from `text` in small steps until `text` reads at AA. */
function fit(bg: string, text: string): string {
  const away = text === WHITE ? BLACK : WHITE;
  let out = bg.toUpperCase();
  for (let w = 0.02; contrast(text, out) < 4.5 && w <= 1; w += 0.02) {
    out = mix(bg, away, w);
  }
  return out;
}

/** The softest mix of `fg` toward `bg` that still reads at AA. */
function softText(fg: string, bg: string, start: number): string {
  for (let w = start; w > 0; w -= 0.02) {
    const c = mix(fg, bg, w);
    if (contrast(c, bg) >= 4.5) return c;
  }
  return fg;
}

export interface ThemeColors {
  /** Screen background and the text on it. */
  bg: string;
  fg: string;
  sub: string;
  /** Translucent pills and icon buttons on the screen. */
  glass: string;
  /** Cards and the text on them. */
  card: string;
  cardFg: string;
  cardSub: string;
  line: string;
  /** Inputs and inset rows inside cards. */
  field: string;
  /** The main button. */
  btnBg: string;
  btnFg: string;
  /** The raw palette color, and text that reads on it. */
  accent: string;
  onAccent: string;
  warnBg: string;
  warnFg: string;
  okBg: string;
  okFg: string;
  badBg: string;
  badFg: string;
}

export function themeColors(color: string, dark: boolean): ThemeColors {
  const accent = color.toUpperCase();
  const onAccent = textOn(accent);
  if (dark) {
    const bg = "#17121F";
    const fg = CREAM;
    return {
      bg,
      fg,
      sub: softText(fg, bg, 0.22),
      glass: "rgba(255, 255, 255, 0.12)",
      card: "#251E33",
      cardFg: CREAM,
      cardSub: "#BDB4CF",
      line: "#3A3150",
      field: "#302842",
      btnBg: fit(accent, onAccent),
      btnFg: onAccent,
      accent,
      onAccent,
      warnBg: "rgba(255, 176, 32, 0.14)",
      warnFg: "#FFC965",
      okBg: "rgba(76, 196, 107, 0.16)",
      okFg: "#8BE3A2",
      badBg: "rgba(255, 90, 78, 0.16)",
      badFg: "#FF9A8F",
    };
  }
  const fg = onAccent;
  const bg = fit(accent, fg);
  const lightColor = fg === INK;
  return {
    bg,
    fg,
    sub: softText(fg, bg, 0.12),
    // The design used translucent white under white text; a dark tint keeps
    // that text at AA instead.
    glass: lightColor ? "rgba(28, 21, 48, 0.10)" : "rgba(28, 21, 48, 0.18)",
    card: CREAM,
    cardFg: INK,
    cardSub: "#5A5170",
    line: "#E5DCCB",
    field: WHITE,
    btnBg: lightColor ? INK : WHITE,
    btnFg: lightColor ? WHITE : INK,
    accent,
    onAccent,
    warnBg: "#FFF1D6",
    warnFg: "#7A4A00",
    okBg: "#D9F5DF",
    okFg: "#0B5A33",
    badBg: "#FFE1DD",
    badFg: "#9A1F14",
  };
}

const kebab = (key: string) =>
  key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase());

/** CSS custom properties for a theme (`cardFg` → `--card-fg`). */
export function cssVars(c: ThemeColors): Record<string, string> {
  return Object.fromEntries(
    Object.entries(c).map(([k, v]) => [`--${kebab(k)}`, v]),
  );
}

const declarations = (c: ThemeColors) =>
  Object.entries(cssVars(c))
    .map(([k, v]) => `${k}:${v}`)
    .join(";");

/**
 * The light and dark rules for one screen. They sit on `:root` while that
 * screen is shown, so the page behind the column and the bottom sheets take
 * the screen's color too, with no script and no flash on first paint.
 */
export function screenCss(screen: ScreenKey): string {
  const sel = `:root:has([data-screen="${screen}"])`;
  const color = SCREEN_COLORS[screen];
  return (
    `${sel}{${declarations(themeColors(color, false))}}` +
    `@media (prefers-color-scheme: dark){${sel}{${declarations(themeColors(color, true))}}}`
  );
}

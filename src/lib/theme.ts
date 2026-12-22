/**
 * Screen colors, design "Blue to berry" (NFR-5). There is no theme picker:
 * the color moves gently from blue to berry as a bill gets closer to done.
 * Every screen has the same depth and strength, so cards and buttons look
 * the same everywhere. Each color has one job: orange is the main action,
 * cream is a card, light blue is paid, yellow needs you, red removes.
 * All text pairs meet WCAG 2.1 AA (NFR-14, see theme.test.ts).
 */

interface Hue {
  /** Light mode: the screen. */
  light: string;
  /** Dark mode: the screen, cards and what sits in them, in the same hue. */
  dark: {
    bg: string;
    card: string;
    cardSub: string;
    line: string;
    field: string;
  };
}

export const HUES = {
  ocean: {
    light: "#016697",
    dark: {
      bg: "#112939",
      card: "#1E3A4D",
      cardSub: "#BACEDD",
      line: "#405F74",
      field: "#2B495D",
    },
  },
  cobalt: {
    light: "#285CAD",
    dark: {
      bg: "#1A273B",
      card: "#27374F",
      cardSub: "#BFCBDF",
      line: "#4A5C77",
      field: "#354660",
    },
  },
  indigo: {
    light: "#4D52AF",
    dark: {
      bg: "#21243B",
      card: "#30344F",
      cardSub: "#C5C9DF",
      line: "#535877",
      field: "#3E4360",
    },
  },
  violet: {
    light: "#6848A7",
    dark: {
      bg: "#282239",
      card: "#39314D",
      cardSub: "#CCC7DC",
      line: "#5D5574",
      field: "#47405D",
    },
  },
  plum: {
    light: "#823E91",
    dark: {
      bg: "#302033",
      card: "#422E46",
      cardSub: "#D4C5D7",
      line: "#68526C",
      field: "#513C56",
    },
  },
  berry: {
    light: "#98346A",
    dark: {
      bg: "#361E29",
      card: "#492C3A",
      cardSub: "#DBC3CD",
      line: "#714F5F",
      field: "#5A3A49",
    },
  },
} as const satisfies Record<string, Hue>;

export type HueName = keyof typeof HUES;

export const SCREEN_HUES = {
  home: "ocean",
  view: "ocean",
  scan: "ocean",
  fallback: "ocean",
  setup: "cobalt",
  friends: "cobalt",
  items: "indigo",
  extras: "violet",
  summary: "plum",
  share: "berry",
} as const satisfies Record<string, HueName>;

export type ScreenKey = keyof typeof SCREEN_HUES;

export const INK = "#1C1530";
export const CREAM = "#FFF8EC";
export const LINE = "#E8DDC9";
export const ORANGE = "#FFB938";
const WHITE = "#FFFFFF";

export function luminance(hex: string): number {
  const lin = (i: number) => {
    const s = parseInt(hex.slice(i, i + 2), 16) / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * lin(1) + 0.7152 * lin(3) + 0.0722 * lin(5);
}

/** WCAG contrast ratio between two colors. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

export interface ThemeColors {
  /** Screen background and the text on it. */
  bg: string;
  fg: string;
  sub: string;
  /** Translucent buttons and speech bubbles on the screen. */
  glass: string;
  /** Cards and the text on them. */
  card: string;
  cardFg: string;
  cardSub: string;
  line: string;
  /** Inputs and inset rows inside cards. */
  field: string;
  /** The main button: orange in every screen and mode. */
  btnBg: string;
  btnFg: string;
  warnBg: string;
  warnFg: string;
  okBg: string;
  okFg: string;
  badBg: string;
  badFg: string;
}

export function themeColors(hue: HueName, dark: boolean): ThemeColors {
  const h = HUES[hue];
  if (dark) {
    return {
      ...h.dark,
      fg: CREAM,
      sub: "#D6CFCB",
      glass: "rgba(255, 255, 255, 0.12)",
      cardFg: CREAM,
      btnBg: ORANGE,
      btnFg: INK,
      warnBg: "rgba(255, 185, 56, 0.16)",
      warnFg: "#FFC965",
      okBg: "rgba(125, 170, 255, 0.2)",
      okFg: "#B4CFFF",
      badBg: "rgba(255, 90, 78, 0.16)",
      badFg: "#FF9A8F",
    };
  }
  return {
    bg: h.light,
    fg: WHITE,
    sub: WHITE,
    glass: "rgba(255, 255, 255, 0.14)",
    card: CREAM,
    cardFg: INK,
    cardSub: "#5A5170",
    line: LINE,
    field: WHITE,
    btnBg: ORANGE,
    btnFg: INK,
    warnBg: "#FFEBC2",
    warnFg: "#7A4A00",
    okBg: "#DDE8FC",
    okFg: "#1D4380",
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
  // Next keeps the screens you came from in the page, hidden with an inline
  // `display: none`. Only the one being shown may set the color.
  const hidden = `[style*="display: none"]`;
  const sel = `:root:has([data-screen="${screen}"]:not(${hidden}, ${hidden} *))`;
  const hue = SCREEN_HUES[screen];
  return (
    `${sel}{${declarations(themeColors(hue, false))}}` +
    `@media (prefers-color-scheme: dark){${sel}{${declarations(themeColors(hue, true))}}}`
  );
}

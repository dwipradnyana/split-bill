"use client";

import { useSyncExternalStore } from "react";
import {
  DEFAULT_ACCENT,
  DEFAULT_APPEARANCE,
  cssVars,
  isAccent,
  isAppearance,
  themeColors,
  type AccentHex,
  type Appearance,
} from "@/lib/theme";

/**
 * Theme choice, kept in localStorage (not IndexedDB) so the inline script in
 * the layout can apply it before the first paint, with no flash.
 */
export const THEME_KEY = "splitbill:theme";

export interface ThemeChoice {
  accent: AccentHex;
  appearance: Appearance;
}

const DEFAULT: ThemeChoice = {
  accent: DEFAULT_ACCENT,
  appearance: DEFAULT_APPEARANCE,
};
const listeners = new Set<() => void>();
let cached: ThemeChoice | null = null;

function read(): ThemeChoice {
  if (cached) return cached;
  try {
    const raw = JSON.parse(localStorage.getItem(THEME_KEY) ?? "{}");
    cached = {
      accent: isAccent(raw.accent) ? raw.accent : DEFAULT.accent,
      appearance: isAppearance(raw.appearance)
        ? raw.appearance
        : DEFAULT.appearance,
    };
  } catch {
    cached = DEFAULT;
  }
  return cached;
}

const prefersDark = () =>
  window.matchMedia("(prefers-color-scheme: dark)").matches;

/** Writes the theme's CSS variables onto <html>. */
export function applyTheme(choice: ThemeChoice): void {
  const dark =
    choice.appearance === "dark" ||
    (choice.appearance === "system" && prefersDark());
  const root = document.documentElement;
  root.dataset.theme = dark ? "dark" : "light";
  root.style.colorScheme = dark ? "dark" : "light";
  for (const [k, v] of Object.entries(
    cssVars(themeColors(choice.accent, dark)),
  )) {
    root.style.setProperty(k, v);
  }
  document
    .querySelector('meta[name="theme-color"]:not([media])')
    ?.setAttribute("content", dark ? "#0B0B0F" : "#F2F1EC");
}

export function setTheme(patch: Partial<ThemeChoice>): void {
  cached = { ...read(), ...patch };
  try {
    localStorage.setItem(THEME_KEY, JSON.stringify(cached));
  } catch {
    // Private mode or blocked storage: the choice still applies this session.
  }
  applyTheme(cached);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  // Follow the system setting live while on "System".
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  const onChange = () => {
    if (read().appearance === "system") applyTheme(read());
  };
  media.addEventListener("change", onChange);
  return () => {
    listeners.delete(listener);
    media.removeEventListener("change", onChange);
  };
}

export function useTheme(): ThemeChoice {
  return useSyncExternalStore(subscribe, read, () => DEFAULT);
}

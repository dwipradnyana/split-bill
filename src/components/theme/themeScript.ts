import { ACCENTS, DEFAULT_ACCENT, cssVars, themeColors } from "@/lib/theme";

const THEME_KEY = "splitbill:theme";

/** Precomputed CSS variables for every accent in both modes. */
const table = Object.fromEntries(
  ACCENTS.map(({ hex }) => [
    hex,
    {
      dark: cssVars(themeColors(hex, true)),
      light: cssVars(themeColors(hex, false)),
    },
  ]),
);

/**
 * Runs in <head> before the page paints: applies the saved theme so there
 * is no flash of the wrong colors. Plain ES5, no imports.
 */
export const themeScript = `(function(){try{
var T=${JSON.stringify(table)};
var s={};try{s=JSON.parse(localStorage.getItem(${JSON.stringify(THEME_KEY)})||"{}")}catch(e){}
var a=T[s.accent]?s.accent:${JSON.stringify(DEFAULT_ACCENT)};
var m=s.appearance==="light"||s.appearance==="dark"?s.appearance:"system";
var d=m==="dark"||(m==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);
var v=T[a][d?"dark":"light"],r=document.documentElement;
r.dataset.theme=d?"dark":"light";r.style.colorScheme=d?"dark":"light";
for(var k in v)r.style.setProperty(k,v[k]);
}catch(e){}})();`;

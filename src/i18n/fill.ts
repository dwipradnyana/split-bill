import { en } from "./en";

/** Replaces {key} placeholders: fill("Hi {name}", { name: "Ayu" }) → "Hi Ayu". */
export function fill(
  template: string,
  values: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    key in values ? String(values[key]) : match,
  );
}

/** "1 person" / "4 people". */
export function people(n: number): string {
  return n === 1 ? en.common.personOne : fill(en.common.personOther, { n });
}

/**
 * Person names (decision 4): trimmed, inner spaces collapsed, compared
 * case-insensitively. The name is still shown as typed.
 */
export function normalizeName(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

/** Comparison key: "  Budi " and "budi" are the same person. */
export function nameKey(raw: string): string {
  return normalizeName(raw).toLowerCase();
}

/** First letter for an avatar circle. */
export function initial(name: string): string {
  return (normalizeName(name).at(0) ?? "?").toUpperCase();
}

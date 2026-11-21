/**
 * Random id for bills, people, items and friends. `crypto.randomUUID` only
 * exists in secure contexts, so testing on a phone over plain-http LAN falls
 * back to `getRandomValues`.
 */
export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

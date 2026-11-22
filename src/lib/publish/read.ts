import { readPublished } from "./service";
import { getStore } from "./store";
import { SLUG_PATTERN } from "./tokens";

/** Loads a published bill for the public page; null if missing, expired or malformed. */
export async function loadPublished(slug: string) {
  if (!SLUG_PATTERN.test(slug)) return null;
  const store = getStore();
  if (!store) return null;
  try {
    return await readPublished(store, slug);
  } catch {
    return null;
  }
}

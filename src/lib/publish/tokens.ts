import {
  createHash,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";

const BASE62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";

export const SLUG_LENGTH = 10;
export const SLUG_PATTERN = /^[0-9A-Za-z]{10}$/;

/** 10 random base62 characters, about 59 bits (decision 7, NFR-11). */
export function newSlug(): string {
  let slug = "";
  for (let i = 0; i < SLUG_LENGTH; i++)
    slug += BASE62[randomInt(BASE62.length)];
  return slug;
}

/** 32 random bytes, URL-safe. Shown to the owner's device once. */
export function newOwnerToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Constant-time check of a presented token against the stored hash. */
export function tokenMatches(token: string, tokenHash: string): boolean {
  const a = Buffer.from(hashToken(token), "hex");
  const b = Buffer.from(tokenHash, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

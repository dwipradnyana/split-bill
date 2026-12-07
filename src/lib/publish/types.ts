import type { Bill } from "../calc";
import type { PaidMark, PaymentMethod } from "../bill/payment";

/**
 * What the server keeps for a published bill (NFR-10): names, items and
 * amounts. No ids of the owner's device. Payment details only for people who
 * receive money, and only if the owner added them (FR-23, revised).
 */
export type Snapshot = SnapshotBill & {
  /** Where to pay each receiver. Left out when empty. */
  payTo?: { personId: string; methods: PaymentMethod[] }[];
  /** Transfers the owner marked as paid. Left out when empty. */
  paid?: PaidMark[];
  /**
   * The total the owner typed from the receipt, so the link can say the
   * split isn't final while it doesn't match. Left out when not typed.
   */
  receiptTotal?: number;
};

type SnapshotBill = Pick<
  Bill,
  | "title"
  | "date"
  | "currency"
  | "people"
  | "items"
  | "charges"
  | "discounts"
  | "payers"
  | "taxOnSubtotalOnly"
>;

/** One key per bill: `bill:<slug>` (decision 6). Times are epoch ms. */
export interface BillRecord {
  snapshot: Snapshot;
  /** SHA-256 of the owner token; the token itself is never stored. */
  tokenHash: string;
  publishedAt: number;
  updatedAt: number;
  expiresAt: number;
}

/** What the owner's device remembers about its published copy (FR-38). */
export interface PublishedInfo {
  slug: string;
  /** Secret that proves the right to update or unpublish. Device only. */
  token: string;
  publishedAt: number;
  updatedAt: number;
  expiresAt: number;
  /** Hash of the snapshot last sent, to tell when the bill has changed. */
  contentHash: string;
}

/** Published bills expire this long after the last publish or update (FR-31). */
export const TTL_DAYS = 90;
export const TTL_MS = TTL_DAYS * 24 * 60 * 60 * 1000;
/** The app starts warning this long before expiry (FR-31a). */
export const EXPIRY_WARNING_MS = 7 * 24 * 60 * 60 * 1000;

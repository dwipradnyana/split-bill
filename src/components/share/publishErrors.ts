import { en } from "@/i18n/en";
import type { PublishError } from "@/lib/publish/client";

/** What the owner sees for each view-link failure (FR-31c). */
export const publishErrorText: Record<PublishError, string> = {
  offline: en.publish.offline,
  rate_limited: en.publish.rateLimited,
  invalid: en.publish.failed,
  gone: en.publish.gone,
  forbidden: en.publish.forbidden,
  unavailable: en.publish.unavailable,
  down: en.publish.down,
  failed: en.publish.failed,
};

/** Why a paid mark didn't reach the link, and what to do next. */
const paidNotSentReason: Record<PublishError, string> = {
  offline: en.summary.paidNotSentOffline,
  rate_limited: en.summary.paidNotSentRateLimited,
  gone: en.summary.paidNotSentGone,
  forbidden: en.publish.forbidden,
  down: en.summary.paidNotSentDown,
  unavailable: en.publish.unavailable,
  invalid: en.summary.paidNotSentRetry,
  failed: en.summary.paidNotSentRetry,
};

/** The Summary notice when a paid mark was saved but the link wasn't updated. */
export function paidNotSentText(error: PublishError): string {
  return `${en.summary.paidNotSent} ${paidNotSentReason[error]}`;
}

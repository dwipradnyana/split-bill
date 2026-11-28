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

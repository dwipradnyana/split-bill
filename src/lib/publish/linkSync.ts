import type { StoredBill } from "../bill/model";
import type { ClientResult } from "./client";
import { toSnapshot } from "./snapshot";
import type { PublishedInfo, Snapshot } from "./types";

/**
 * Stores what the server answered, but only on a bill that still has that
 * link: if it was removed (or replaced) while the update was in flight, the
 * answer is dropped instead of bringing the old link back.
 */
export function applyPublished(
  bill: StoredBill,
  info: PublishedInfo,
): StoredBill {
  if (bill.published?.slug !== info.slug) return bill;
  return { ...bill, published: info };
}

/**
 * Keeps a published link in step with quick edits (paid toggles). Updates go
 * out one at a time; a request made while one is in flight sends the latest
 * bill once that one is answered, so answers can't arrive out of order and
 * the link never ends up a step behind.
 */
export function createLinkSync(deps: {
  latest: () => StoredBill | null;
  send: (
    info: PublishedInfo,
    snapshot: Snapshot,
  ) => Promise<ClientResult<PublishedInfo>>;
  onResult: (result: ClientResult<PublishedInfo>) => void;
}): { request: () => void } {
  let running = false;
  let again = false;

  async function run() {
    running = true;
    try {
      do {
        again = false;
        const bill = deps.latest();
        if (!bill?.published) return;
        deps.onResult(await deps.send(bill.published, toSnapshot(bill)));
      } while (again);
    } finally {
      running = false;
    }
  }

  return {
    request() {
      if (running) again = true;
      else void run();
    },
  };
}

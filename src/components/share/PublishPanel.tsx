"use client";

import { useMemo, useState } from "react";
import { useBill } from "@/components/bill/BillProvider";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Note } from "@/components/ui/Parts";
import { ConfirmSheet } from "@/components/ui/Sheet";
import {
  card,
  detailText,
  smallButton,
  smallDanger,
  smallSolid,
} from "@/components/ui/styles";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { formatDay } from "@/lib/bill";
import {
  contentHash,
  expiresSoon,
  publishOnServer,
  unpublishOnServer,
  updateOnServer,
  type PublishError,
} from "@/lib/publish/client";
import { toSnapshot } from "@/lib/publish/snapshot";
import { publishErrorText } from "./publishErrors";

/**
 * Create, update, extend and remove the read-only bill link (FR-26 – FR-31a).
 * The owner token stays on this device inside the saved bill (FR-38).
 */
export function PublishPanel({
  link,
  onCopyLink,
  onDone,
}: {
  link: string | null;
  onCopyLink: () => void;
  /** Says what worked; problems stay in the panel until the next try. */
  onDone: (message: string) => void;
}) {
  const { bill, update } = useBill();
  const [busy, setBusy] = useState<"create" | "update" | "remove" | null>(null);
  const [error, setError] = useState<PublishError | null>(null);
  const [confirming, setConfirming] = useState(false);
  // Read once on load: the expiry warning is in days, not seconds.
  const [now] = useState(() => Date.now());
  const info = bill.published;
  const snapshot = useMemo(() => toSnapshot(bill), [bill]);
  const changed = info ? contentHash(snapshot) !== info.contentHash : false;
  const soon = info ? expiresSoon(info, now) : false;

  async function create() {
    setBusy("create");
    setError(null);
    const r = await publishOnServer(snapshot);
    setBusy(null);
    if (!r.ok) return setError(r.error);
    update((b) => ({ ...b, published: r.value }));
  }

  /** Sends the latest bill; that also keeps the link for 90 more days. */
  async function refresh() {
    if (!info) return;
    setBusy("update");
    setError(null);
    const r = await updateOnServer(info, snapshot);
    setBusy(null);
    if (!r.ok) return setError(r.error);
    update((b) => ({ ...b, published: r.value }));
    onDone(changed ? en.publish.updated : en.publish.extended);
  }

  async function remove() {
    if (!info) return;
    setConfirming(false);
    setBusy("remove");
    setError(null);
    const r = await unpublishOnServer(info);
    setBusy(null);
    // Already gone on the server counts as removed.
    if (!r.ok && r.error !== "gone") return setError(r.error);
    update((b) => ({ ...b, published: undefined }));
    onDone(en.publish.unpublished);
  }

  const h2 = "font-display text-head font-semibold";

  return (
    <section aria-labelledby="publish-h" className={`${card} gap-3 p-4`}>
      {!info || !link ? (
        <>
          <div className="flex flex-col gap-1">
            <h2 id="publish-h" className={h2}>
              <span className="sr-only">{en.publish.title}: </span>
              {en.publish.wantTitle}
            </h2>
            <p className={detailText}>{en.publish.intro}</p>
          </div>
          <button
            type="button"
            onClick={create}
            disabled={busy !== null}
            className={smallButton}
          >
            {busy === "create" ? en.publish.creating : en.publish.create}
          </button>
        </>
      ) : (
        <>
          <div className="flex flex-col">
            <h2 id="publish-h" className={h2}>
              {en.publish.title}
            </h2>
            <p className={detailText}>
              {fill(changed ? en.publish.metaChanged : en.publish.metaLive, {
                updated: formatDay(info.updatedAt),
                date: formatDay(info.expiresAt),
              })}
            </p>
          </div>
          {changed ? (
            <Note>{en.publish.changed}</Note>
          ) : (
            soon && (
              <Note>
                {fill(en.publish.expiresSoon, {
                  date: formatDay(info.expiresAt),
                })}
              </Note>
            )
          )}
          <div className="bg-field flex h-[52px] items-center gap-2 rounded-full pr-1 pl-4">
            <span className="text-detail min-w-0 flex-1 truncate font-semibold">
              {link.replace(/^https?:\/\//, "")}
            </span>
            <button
              type="button"
              aria-label={en.publish.copyLink}
              onClick={onCopyLink}
              className={`${smallSolid} shrink-0`}
            >
              {en.publish.copy}
            </button>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <button
              type="button"
              onClick={refresh}
              disabled={busy !== null}
              className={changed ? smallSolid : smallButton}
            >
              {busy === "update"
                ? en.publish.updating
                : changed
                  ? en.publish.update
                  : en.publish.extend}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={busy !== null}
              className={smallDanger}
            >
              {en.publish.unpublish}
            </button>
          </div>
        </>
      )}

      {error && (
        <Note kind="bad" role="alert">
          {publishErrorText[error]}
        </Note>
      )}

      {confirming && (
        <ConfirmSheet
          open
          title={en.publish.unpublishTitle}
          message={en.publish.unpublishConfirm}
          picture={<BillToucan pose="sleep" size={72} className="shrink-0" />}
          keepLabel={en.publish.keep}
          confirmLabel={en.publish.unpublishYes}
          onConfirm={remove}
          onClose={() => setConfirming(false)}
        />
      )}
    </section>
  );
}

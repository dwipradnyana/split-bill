"use client";

import { useMemo, useState } from "react";
import { useBill } from "@/components/bill/BillProvider";
import { ConfirmSheet } from "@/components/ui/Sheet";
import { en } from "@/i18n/en";
import { fill } from "@/i18n/fill";
import { formatBillDate, toIsoDate } from "@/lib/bill";
import {
  contentHash,
  expiresSoon,
  publishOnServer,
  unpublishOnServer,
  updateOnServer,
  type PublishError,
} from "@/lib/publish/client";
import { toSnapshot } from "@/lib/publish/snapshot";

const errorText: Record<PublishError, string> = {
  offline: en.publish.offline,
  rate_limited: en.publish.rateLimited,
  invalid: en.publish.failed,
  gone: en.publish.gone,
  forbidden: en.publish.forbidden,
  unavailable: en.publish.unavailable,
  down: en.publish.down,
  failed: en.publish.failed,
};

function formatDay(ms: number): string {
  const d = new Date(ms);
  return formatBillDate(
    toIsoDate(new Date(d.getFullYear(), d.getMonth(), d.getDate())),
  );
}

/**
 * Create, update, extend and remove the read-only view link (FR-26 – FR-31a).
 * The owner token stays on this device inside the saved bill (FR-38).
 */
export function PublishPanel({
  link,
  onCopyLink,
}: {
  link: string | null;
  onCopyLink: () => void;
}) {
  const { bill, update } = useBill();
  const [busy, setBusy] = useState<"create" | "update" | "remove" | null>(null);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(
    null,
  );
  const [confirming, setConfirming] = useState(false);
  // Read once on load: the expiry warning is in days, not seconds.
  const [now] = useState(() => Date.now());
  const info = bill.published;
  const snapshot = useMemo(() => toSnapshot(bill), [bill]);
  const changed = info ? contentHash(snapshot) !== info.contentHash : false;
  const soon = info ? expiresSoon(info, now) : false;

  const fail = (error: PublishError) =>
    setMessage({ text: errorText[error], bad: true });

  async function create() {
    setBusy("create");
    setMessage(null);
    const r = await publishOnServer(snapshot);
    setBusy(null);
    if (!r.ok) return fail(r.error);
    update((b) => ({ ...b, published: r.value }));
  }

  async function refresh() {
    if (!info) return;
    setBusy("update");
    setMessage(null);
    const r = await updateOnServer(info, snapshot);
    setBusy(null);
    if (!r.ok) return fail(r.error);
    update((b) => ({ ...b, published: r.value }));
    setMessage({ text: en.publish.updated, bad: false });
  }

  async function remove() {
    if (!info) return;
    setConfirming(false);
    setBusy("remove");
    setMessage(null);
    const r = await unpublishOnServer(info);
    setBusy(null);
    // Already gone on the server counts as removed.
    if (!r.ok && r.error !== "gone") return fail(r.error);
    update((b) => ({ ...b, published: undefined }));
    setMessage({ text: en.publish.unpublished, bad: false });
  }

  const btn =
    "flex h-12 w-full items-center justify-center rounded-full text-base font-bold disabled:opacity-60";

  return (
    <section
      aria-labelledby="publish-h"
      className="bg-card flex flex-col gap-3 rounded-3xl p-4"
    >
      <h2
        id="publish-h"
        className="font-display text-xl font-bold tracking-[-0.02em]"
      >
        {en.publish.title}
      </h2>

      {!info || !link ? (
        <>
          <p className="text-muted text-sm">{en.publish.intro}</p>
          <button
            type="button"
            onClick={create}
            disabled={busy !== null}
            className={`${btn} bg-accent text-on-accent`}
          >
            {busy === "create" ? en.publish.creating : en.publish.create}
          </button>
        </>
      ) : (
        <>
          <p className="text-muted text-[13px] font-semibold">
            {en.publish.linkLabel}
          </p>
          <p className="bg-soft rounded-2xl px-4 py-3 text-sm font-semibold [overflow-wrap:anywhere]">
            {link}
          </p>
          <button
            type="button"
            onClick={onCopyLink}
            className={`${btn} bg-fg text-bg`}
          >
            {en.publish.copyLink}
          </button>

          <p
            role="status"
            className={`text-[13px] font-semibold ${changed ? "text-warn" : "text-muted"}`}
          >
            {changed ? en.publish.changed : en.publish.upToDate}
          </p>
          {changed && (
            <button
              type="button"
              onClick={refresh}
              disabled={busy !== null}
              className={`${btn} bg-accent text-on-accent`}
            >
              {busy === "update" ? en.publish.updating : en.publish.update}
            </button>
          )}

          <p className="text-muted text-[13px]">
            {fill(en.publish.until, { date: formatDay(info.expiresAt) })}
          </p>
          {soon && (
            <>
              <p role="status" className="text-warn text-[13px] font-semibold">
                {fill(en.publish.expiresSoon, {
                  date: formatDay(info.expiresAt),
                })}
              </p>
              <button
                type="button"
                onClick={refresh}
                disabled={busy !== null}
                className={`${btn} bg-card2`}
              >
                {en.publish.extend}
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setConfirming(true)}
            disabled={busy !== null}
            className={`${btn} bg-card2 text-warn`}
          >
            {en.publish.unpublish}
          </button>
        </>
      )}

      <p
        role={message?.bad ? "alert" : "status"}
        className={`min-h-4 text-[13px] font-semibold empty:hidden ${message?.bad ? "text-warn" : "text-muted"}`}
      >
        {message?.text}
      </p>

      <ConfirmSheet
        open={confirming}
        title={en.publish.unpublish}
        message={en.publish.unpublishConfirm}
        confirmLabel={en.publish.unpublish}
        onConfirm={remove}
        onClose={() => setConfirming(false)}
      />
    </section>
  );
}

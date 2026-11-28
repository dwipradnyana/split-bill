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
import { publishErrorText as errorText } from "./publishErrors";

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
    "font-display flex h-[52px] w-full items-center justify-center rounded-full text-[17px] font-semibold disabled:opacity-60";
  const small =
    "h-11 rounded-full border-2 text-[13px] font-extrabold disabled:opacity-60";

  return (
    <section
      aria-labelledby="publish-h"
      className="bg-card text-card-fg shadow-chunk flex flex-col gap-2.5 rounded-[26px] p-4"
    >
      {!info || !link ? (
        <>
          <h2
            id="publish-h"
            className="font-display flex flex-wrap items-baseline gap-2 text-xl font-semibold"
          >
            <span className="sr-only">{en.publish.title}: </span>
            {en.publish.wantTitle}
            <span className="text-card-sub font-sans text-[13px] font-extrabold">
              {en.publish.optional}
            </span>
          </h2>
          <p className="text-card-sub text-[13px] leading-[1.45] font-bold">
            {en.publish.intro}
          </p>
          <button
            type="button"
            onClick={create}
            disabled={busy !== null}
            className={`${btn} border-card-fg border-2`}
          >
            {busy === "create" ? en.publish.creating : en.publish.create}
          </button>
        </>
      ) : (
        <>
          {changed && (
            <p
              role="status"
              className="bg-warn-bg text-warn-fg rounded-[14px] px-3 py-2.5 text-[13px] font-extrabold"
            >
              {en.publish.changed}
            </p>
          )}
          <h2 id="publish-h" className="font-display text-xl font-semibold">
            {en.publish.title}
          </h2>
          <div className="bg-field flex h-[52px] items-center gap-2 rounded-full pr-1.5 pl-4">
            <span className="min-w-0 flex-1 truncate text-[15px] font-extrabold">
              {link}
            </span>
            <button
              type="button"
              onClick={onCopyLink}
              className="bg-card-fg text-card font-display h-10 shrink-0 rounded-full px-3.5 text-[15px] font-semibold"
            >
              {en.publish.copyLink}
            </button>
          </div>
          <p className="text-card-sub text-[13px] font-bold">
            {changed
              ? fill(en.publish.metaChanged, {
                  updated: formatDay(info.updatedAt),
                  date: formatDay(info.expiresAt),
                })
              : fill(en.publish.metaLive, { date: formatDay(info.expiresAt) })}
          </p>
          {soon && (
            <p
              role="status"
              className="bg-warn-bg text-warn-fg rounded-[14px] px-3 py-2.5 text-[13px] font-extrabold"
            >
              {fill(en.publish.expiresSoon, {
                date: formatDay(info.expiresAt),
              })}
            </p>
          )}
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              onClick={refresh}
              disabled={busy !== null || !changed}
              className={`${small} ${
                changed
                  ? "border-card-fg bg-card-fg text-card"
                  : "border-line text-card-fg"
              }`}
            >
              {busy === "update" ? en.publish.updating : en.publish.update}
            </button>
            <button
              type="button"
              onClick={refresh}
              disabled={busy !== null}
              className={`${small} border-line text-card-fg`}
            >
              {en.publish.extend}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={busy !== null}
              className={`${small} border-line text-bad-fg`}
            >
              {en.publish.unpublish}
            </button>
          </div>
        </>
      )}

      <p
        role={message?.bad ? "alert" : "status"}
        className={`text-[13px] font-extrabold empty:hidden ${message?.bad ? "text-bad-fg" : "text-card-sub"}`}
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

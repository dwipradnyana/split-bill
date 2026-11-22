"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useBill } from "@/components/bill/BillProvider";
import { StickyActionBar } from "@/components/StickyActionBar";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { StepHeader } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { computeBill } from "@/lib/bill";
import {
  buildShareMessage,
  buildShareText,
  imageFileName,
  whatsappUrl,
} from "@/lib/share/text";
import { BillCard, CARD_WIDTH } from "./BillCard";
import { PublishPanel } from "./PublishPanel";
import { viewLink } from "@/lib/publish/client";

type Image =
  | { status: "working" }
  | { status: "error" }
  | { status: "ready"; blob: Blob; url: string };

/** Share (step 5): image preview and the ways to send it (FR-24, FR-32 – FR-34). */
export function ShareScreen() {
  const { bill } = useBill();
  const result = useMemo(() => computeBill(bill), [bill]);
  const blocked = result.issues.some((i) => i.type === "unassignedItems");
  const cardRef = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<Image>({ status: "working" });
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const link = bill.published
    ? viewLink(window.location.origin, bill.published.slug)
    : null;
  const text = buildShareText(bill, result, { link: link ?? undefined });
  const message = buildShareMessage(bill, link ?? undefined);
  const fileName = imageFileName(bill);

  useEffect(() => {
    if (blocked) return;
    let cancelled = false;
    let objectUrl: string | null = null;
    (async () => {
      setImage({ status: "working" });
      try {
        const { toBlob } = await import("html-to-image");
        await document.fonts?.ready;
        const node = cardRef.current;
        if (!node) throw new Error("no card");
        const options = { pixelRatio: 1, cacheBust: true, width: CARD_WIDTH };
        // Safari can return an empty first render; the second one is correct.
        await toBlob(node, options);
        const blob = await toBlob(node, options);
        if (!blob) throw new Error("empty image");
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImage({ status: "ready", blob, url: objectUrl });
      } catch {
        if (!cancelled) setImage({ status: "error" });
      }
    })();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [bill, result, blocked, attempt]);

  async function share() {
    if (image.status !== "ready") return;
    const file = new File([image.blob], fileName, { type: "image/png" });
    try {
      await navigator.share({ files: [file], text: message, title: message });
    } catch (e) {
      // Closing the share sheet is not an error (AbortError).
      if (!(e instanceof DOMException && e.name === "AbortError")) {
        setNotice(en.share.failed);
      }
    }
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(text);
      setNotice(en.share.copied);
    } catch {
      setNotice(en.share.copyFailed);
    }
  }

  async function copyLink() {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setNotice(en.publish.linkCopied);
    } catch {
      setNotice(en.share.copyFailed);
    }
  }

  const canShareFiles =
    image.status === "ready" &&
    typeof navigator !== "undefined" &&
    typeof navigator.canShare === "function" &&
    navigator.canShare({
      files: [new File([image.blob], fileName, { type: "image/png" })],
    });

  const btn =
    "flex h-14 w-full items-center justify-center rounded-full text-base font-bold";

  return (
    <main className="flex flex-1 flex-col gap-4 px-4 pt-4">
      <StepHeader step={5} backHref="/bill/summary" backLabel={en.share.back} />
      <h1 className="font-display mx-1 mt-[22px] text-[26px] leading-tight font-extrabold tracking-[-0.03em]">
        {en.share.title}
      </h1>

      {blocked ? (
        <p
          role="alert"
          className="bg-card text-warn flex items-center justify-between gap-3 rounded-2xl p-4 text-sm font-semibold"
        >
          {en.share.blocked}
          <Link href="/bill/items" className="shrink-0 underline">
            {en.share.fixItems}
          </Link>
        </p>
      ) : (
        <>
          {/* Off-screen copy that gets turned into the PNG. */}
          <div
            aria-hidden="true"
            style={{ position: "fixed", left: -99999, top: 0 }}
          >
            <div ref={cardRef}>
              <BillCard
                bill={bill}
                result={result}
                footer={link ?? undefined}
              />
            </div>
          </div>

          <div className="bg-card min-h-48 overflow-hidden rounded-3xl p-3">
            {image.status === "working" && (
              <p role="status" className="text-muted p-4 text-sm">
                {en.share.generating}
              </p>
            )}
            {image.status === "error" && (
              <div className="flex flex-col items-start gap-3 p-4">
                <p role="alert" className="text-warn text-sm font-semibold">
                  {en.share.failed}
                </p>
                <button
                  type="button"
                  onClick={() => setAttempt((n) => n + 1)}
                  className="bg-fg text-bg h-12 rounded-full px-6 font-bold"
                >
                  {en.share.retry}
                </button>
              </div>
            )}
            {image.status === "ready" && (
              // eslint-disable-next-line @next/next/no-img-element -- blob URL
              <img
                src={image.url}
                alt={en.share.previewAlt}
                className="w-full rounded-2xl"
              />
            )}
          </div>

          <PublishPanel link={link} onCopyLink={copyLink} />

          <div className="flex flex-col gap-2">
            {canShareFiles && (
              <button
                type="button"
                onClick={share}
                className={`${btn} bg-accent text-on-accent`}
              >
                {en.share.share}
              </button>
            )}
            {image.status === "ready" && (
              <a
                href={image.url}
                download={fileName}
                className={`${btn} ${canShareFiles ? "bg-card" : "bg-accent text-on-accent"}`}
              >
                {en.share.save}
              </a>
            )}
            <button
              type="button"
              onClick={copyText}
              className={`${btn} bg-card`}
            >
              {en.share.copyText}
            </button>
            <a
              href={whatsappUrl(text)}
              target="_blank"
              rel="noopener noreferrer"
              className={`${btn} bg-card`}
            >
              {en.share.whatsappText}
            </a>
            <p
              role="status"
              className="text-muted min-h-5 text-center text-[13px] font-semibold"
            >
              {notice ?? en.share.noPayment}
            </p>
          </div>
        </>
      )}

      <StickyActionBar>
        <PrimaryAction href="/">{en.share.done}</PrimaryAction>
      </StickyActionBar>
    </main>
  );
}

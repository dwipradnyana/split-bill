"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { useBill } from "@/components/bill/BillProvider";
import { rewardFor } from "@/components/bill/PersonCard";
import { Gang } from "@/components/mascot/Critter";
import { StickyActionBar } from "@/components/StickyActionBar";
import { Icon } from "@/components/ui/Icon";
import { BillNote, Title, Toast } from "@/components/ui/Parts";
import { PrimaryAction } from "@/components/ui/PrimaryAction";
import { Screen } from "@/components/ui/Screen";
import { Sheet } from "@/components/ui/Sheet";
import { StepHeader } from "@/components/ui/StepHeader";
import { card, detailText, smallSolid } from "@/components/ui/styles";
import { useToast } from "@/components/ui/useToast";
import { en } from "@/i18n/en";
import { computeBill, looksOf } from "@/lib/bill";
import {
  buildShareMessage,
  buildShareText,
  imageFileName,
  whatsappUrl,
} from "@/lib/share/text";
import { sharePixelRatio } from "@/lib/share/pixelRatio";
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
  const [notice, setNotice] = useToast();
  const [zoomed, setZoomed] = useState(false);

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
        const options = {
          pixelRatio: sharePixelRatio(CARD_WIDTH, node.offsetHeight),
          cacheBust: true,
          width: CARD_WIDTH,
        };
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
        setNotice(en.share.failedShare);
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

  const look = looksOf(bill.people);
  const gang = result.people.map((p) => ({
    ...look(p.personId),
    reward: rewardFor(p, result.settlement, bill.paid),
  }));
  const tile =
    "bg-field text-detail rounded-inner flex min-h-12 items-center gap-2 px-3 font-semibold disabled:opacity-60";

  return (
    <Screen color="share">
      <main className="flex flex-1 flex-col gap-3 px-4 pt-4">
        <StepHeader
          step={5}
          backHref="/bill/summary"
          backLabel={en.share.back}
        />
        <Title title={en.share.title} />
        <div className="workspace">
          {blocked ? (
            <BillNote
              action={
                <Link href="/bill/items" className={smallSolid}>
                  {en.share.fixItems}
                </Link>
              }
            >
              {en.share.blocked}
            </BillNote>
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

              <section className={`${card} flex-row gap-3 p-3`}>
                <div className="border-line rounded-inner h-[236px] w-[124px] shrink-0 overflow-hidden border-2 bg-[#FFF8EC] text-[#1C1530]">
                  {image.status === "working" && (
                    <p role="status" className="text-detail p-3 font-medium">
                      {en.share.generating}
                    </p>
                  )}
                  {image.status === "error" && (
                    <div className="flex flex-col gap-3 p-2">
                      <p role="alert" className="text-detail font-semibold">
                        {en.share.failed}
                      </p>
                      <button
                        type="button"
                        onClick={() => setAttempt((n) => n + 1)}
                        className="text-detail h-11 rounded-full bg-[#1C1530] font-semibold text-white"
                      >
                        {en.share.retry}
                      </button>
                    </div>
                  )}
                  {image.status === "ready" && (
                    <button
                      type="button"
                      aria-label={en.share.openImage}
                      onClick={() => setZoomed(true)}
                      className="block size-full"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- blob URL */}
                      <img
                        src={image.url}
                        alt={en.share.previewAlt}
                        className="receipt-reveal size-full object-cover object-top"
                      />
                    </button>
                  )}
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-2">
                  <div className="flex flex-col py-1">
                    <h2 className="text-body font-bold">
                      {en.share.imageTitle}
                    </h2>
                    <p className={detailText}>{en.share.imageHint}</p>
                  </div>
                  {image.status === "ready" ? (
                    <a
                      href={image.url}
                      download={fileName}
                      className={`${tile} secondary`}
                    >
                      <Icon name="download" size={20} />
                      {en.share.save}
                    </a>
                  ) : (
                    <button type="button" disabled className={tile}>
                      <Icon name="download" size={20} />
                      {en.share.save}
                    </button>
                  )}
                  <button type="button" onClick={copyText} className={tile}>
                    <Icon name="copy" size={20} />
                    {en.share.copyText}
                  </button>
                  <a
                    href={whatsappUrl(text)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={tile}
                  >
                    <Icon name="chat" size={20} />
                    {en.share.whatsappText}
                  </a>
                </div>
              </section>

              <PublishPanel
                link={link}
                onCopyLink={copyLink}
                onDone={setNotice}
              />

              <p className="text-detail text-center font-medium">
                {link ? en.share.paymentOnLink : en.share.noPayment}
              </p>

              {/* Everyone stands on the main button, so no space is left empty. */}
              <div className="-mb-7 flex flex-1 items-end justify-center">
                <Gang looks={gang} />
              </div>
            </>
          )}

          <StickyActionBar>
            <div role="status">{notice && <Toast>{notice}</Toast>}</div>
            {!blocked && canShareFiles ? (
              <PrimaryAction onClick={share}>{en.share.share}</PrimaryAction>
            ) : (
              <PrimaryAction href="/">{en.share.done}</PrimaryAction>
            )}
          </StickyActionBar>

          {zoomed && image.status === "ready" && (
            <Sheet
              open
              onClose={() => setZoomed(false)}
              title={en.share.imageTitle}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- blob URL */}
              <img
                src={image.url}
                alt={en.share.fullAlt}
                className="border-line rounded-inner block w-full border-2"
              />
            </Sheet>
          )}
        </div>
      </main>
    </Screen>
  );
}

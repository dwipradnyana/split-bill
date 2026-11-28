"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { BackLink, HeaderPill } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";
import { createBill, toIsoDate } from "@/lib/bill";
import { newId } from "@/lib/id";
import { getSetting, putBill, setSetting } from "@/lib/storage/db";

/**
 * Start (FR-41, decision 28): scan the receipt or type it in. The scan card
 * is shown but disabled until the receipt scan ships in v1.1.
 */
export function StartScreen() {
  const router = useRouter();
  const [error, setError] = useState(false);

  async function typeItIn() {
    try {
      const currency = (await getSetting("lastCurrency")) ?? "IDR";
      const bill = createBill({
        id: newId(),
        now: Date.now(),
        date: toIsoDate(new Date()),
        currency,
      });
      await putBill(bill);
      await setSetting("currentBillId", bill.id);
      router.push("/bill/setup");
    } catch {
      setError(true);
    }
  }

  return (
    <Screen color="start">
      <main className="flex flex-1 flex-col gap-3.5 px-4 pt-[18px] pb-6">
        <header className="flex items-center justify-between">
          <BackLink href="/" label={en.common.backHome} />
          <HeaderPill>{en.start.pill}</HeaderPill>
          <span className="w-12" aria-hidden="true" />
        </header>

        <h1 className="font-display mx-1 mt-1.5 text-[36px] leading-[1.05] font-bold">
          {en.start.titleTop}
          <br />
          {en.start.titleBottom}
        </h1>

        {error && (
          <p
            role="alert"
            className="bg-bad-bg text-bad-fg rounded-2xl px-4 py-3 text-sm font-bold"
          >
            {en.errors.storage}
          </p>
        )}

        <button
          type="button"
          disabled
          className="relative mt-12 flex flex-col gap-2 rounded-[32px] bg-[#FFB020] px-5 pt-[22px] pb-5 text-left text-[#1C1530] opacity-70 shadow-[0_7px_0_rgba(28,21,48,0.22)]"
        >
          <span className="absolute -top-[66px] right-1.5">
            <BillToucan pose="receipt" size={140} />
          </span>
          <span className="self-start rounded-full bg-[rgba(28,21,48,0.12)] px-2.5 py-1 text-xs font-extrabold tracking-[0.08em]">
            {en.start.scanBadge}
          </span>
          <span className="font-display flex items-center gap-2.5 text-[28px] font-bold">
            <Icon name="camera" size={28} />
            {en.start.scanTitle}
          </span>
          <span className="text-sm leading-[1.45] font-bold">
            {en.start.scanBody}
          </span>
        </button>

        <button
          type="button"
          onClick={typeItIn}
          className="bg-card text-card-fg shadow-chunk flex items-center gap-3 rounded-[28px] py-[18px] pr-4 pl-5 text-left"
        >
          <span className="bg-field grid size-[52px] shrink-0 place-items-center rounded-full">
            <Icon name="pencil" size={24} />
          </span>
          <span className="flex-1">
            <span className="font-display block text-[22px] font-semibold">
              {en.start.typeTitle}
            </span>
            <span className="text-card-sub text-sm font-bold">
              {en.start.typeBody}
            </span>
          </span>
          <Icon name="chevronRight" strokeWidth={2.6} />
        </button>

        <p className="text-sub mx-2 mt-auto text-center text-[13px] font-bold">
          {en.start.footer}
        </p>
      </main>
    </Screen>
  );
}

"use client";

import Link from "next/link";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Screen } from "@/components/ui/Screen";
import { en } from "@/i18n/en";

/** Last-resort screen for an unexpected error, so people never see a blank page. */
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <Screen color="fallback">
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-10 text-center">
        <BillToucan pose="calm" size={160} />
        <h1 className="font-display text-[30px] leading-[1.1] font-bold">
          {en.fault.title}
        </h1>
        <p className="text-sub font-bold">{en.fault.body}</p>
        <div className="flex w-full flex-col gap-2">
          <button
            type="button"
            onClick={reset}
            className="bg-btn-bg text-btn-fg font-display shadow-chunk-lg h-[60px] rounded-full text-[19px] font-semibold"
          >
            {en.fault.retry}
          </button>
          <Link
            href="/"
            className="border-fg text-fg font-display grid h-14 place-items-center rounded-full border-2 text-lg font-semibold"
          >
            {en.fault.home}
          </Link>
        </div>
      </main>
    </Screen>
  );
}

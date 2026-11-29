import type { Metadata } from "next";
import Link from "next/link";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Screen } from "@/components/ui/Screen";
import { en } from "@/i18n/en";

export const metadata: Metadata = {
  title: en.offline.title,
  robots: { index: false },
};

/**
 * Shown by the service worker for a page that needs the network (a
 * published bill, an unknown address) while the phone is offline (NFR-4).
 */
export default function Offline() {
  return (
    <Screen color="fallback">
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-10 text-center">
        <BillToucan pose="calm" size={160} />
        <h1 className="font-display text-[30px] leading-[1.1] font-bold">
          {en.offline.title}
        </h1>
        <p className="text-sub font-bold">{en.offline.body}</p>
        <Link
          href="/"
          className="bg-btn-bg text-btn-fg font-display shadow-chunk-lg grid h-[60px] w-full place-items-center rounded-full text-[19px] font-semibold"
        >
          {en.offline.home}
        </Link>
      </main>
    </Screen>
  );
}

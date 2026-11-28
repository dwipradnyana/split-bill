import Link from "next/link";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Screen } from "@/components/ui/Screen";
import { en } from "@/i18n/en";

export default function NotFound() {
  return (
    <Screen color="fallback">
      <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-10 text-center">
        <BillToucan pose="think" size={160} />
        <h1 className="font-display text-[30px] leading-[1.1] font-bold">
          {en.fault.notFoundTitle}
        </h1>
        <p className="text-sub font-bold">{en.fault.notFoundBody}</p>
        <Link
          href="/"
          className="bg-btn-bg text-btn-fg font-display shadow-chunk-lg grid h-[60px] w-full place-items-center rounded-full text-[19px] font-semibold"
        >
          {en.fault.home}
        </Link>
      </main>
    </Screen>
  );
}

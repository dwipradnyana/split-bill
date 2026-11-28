import Link from "next/link";
import { BillToucan } from "@/components/mascot/BillToucan";
import { Screen } from "@/components/ui/Screen";
import { en } from "@/i18n/en";

/** Expired, unpublished or never-existing link (FR-31b). */
export default function NotFound() {
  return (
    <Screen color="view">
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-3 px-4 py-10 text-center">
        <BillToucan pose="sleep" size={200} />
        <h1 className="font-display text-[30px] leading-[1.1] font-bold">
          {en.view.unavailableTitle}
        </h1>
        <p className="text-sub max-w-[280px] text-[15px] leading-normal font-bold">
          {en.view.unavailableBody}
        </p>
        <Link
          href="/"
          className="bg-btn-bg text-btn-fg font-display mt-2 inline-flex h-[52px] items-center rounded-full px-6 text-[17px] font-semibold"
        >
          {en.view.splitYourOwn}
        </Link>
      </main>
    </Screen>
  );
}

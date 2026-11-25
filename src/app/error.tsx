"use client";

import Link from "next/link";
import { en } from "@/i18n/en";

/** Last-resort screen for an unexpected error, so people never see a blank page. */
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="flex flex-1 flex-col justify-center gap-4 px-4 py-10">
      <h1 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.03em]">
        {en.fault.title}
      </h1>
      <p className="text-muted">{en.fault.body}</p>
      <div className="flex flex-col gap-2">
        <button
          type="button"
          onClick={reset}
          className="bg-accent text-on-accent h-12 rounded-full font-bold"
        >
          {en.fault.retry}
        </button>
        <Link
          href="/"
          className="bg-card grid h-12 place-items-center rounded-full font-bold"
        >
          {en.fault.home}
        </Link>
      </div>
    </main>
  );
}

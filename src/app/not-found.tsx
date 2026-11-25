import Link from "next/link";
import { en } from "@/i18n/en";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col justify-center gap-4 px-4 py-10">
      <h1 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.03em]">
        {en.fault.notFoundTitle}
      </h1>
      <p className="text-muted">{en.fault.notFoundBody}</p>
      <Link
        href="/"
        className="bg-accent text-on-accent grid h-12 place-items-center rounded-full font-bold"
      >
        {en.fault.home}
      </Link>
    </main>
  );
}

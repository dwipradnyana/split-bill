import { en } from "@/i18n/en";

/** Expired, unpublished or never-existing link (FR-31b). */
export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-3 px-4 py-10">
      <h1 className="font-display text-[26px] leading-tight font-extrabold tracking-[-0.03em]">
        {en.view.unavailableTitle}
      </h1>
      <p className="text-muted">{en.view.unavailableBody}</p>
    </main>
  );
}

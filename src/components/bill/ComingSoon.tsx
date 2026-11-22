import { StepHeader } from "@/components/ui/StepHeader";
import { en } from "@/i18n/en";

/** Placeholder for editor steps that arrive in the next PR (Phase 2b). */
export function ComingSoon({
  step,
  title,
  backHref,
}: {
  step: number;
  title: string;
  backHref: string;
}) {
  return (
    <main className="flex flex-1 flex-col gap-4 px-4 pt-4">
      <StepHeader step={step} backHref={backHref} />
      <h1 className="font-display mx-1 mt-2.5 text-[32px] leading-tight font-extrabold tracking-[-0.03em]">
        {title}
      </h1>
      <p className="bg-card text-muted rounded-3xl p-4">
        {en.editor.comingSoon}
      </p>
    </main>
  );
}

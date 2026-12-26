import type { ReactNode } from "react";
import { BillToucan, type Pose } from "@/components/mascot/BillToucan";
import type { ScreenKey } from "@/lib/theme";
import { Screen } from "./Screen";
import { HeaderPill } from "./StepHeader";

/** A full page with one message from Bill and what to do next. */
export function MessageScreen({
  color = "fallback",
  pose,
  title,
  body,
  tag,
  header,
  alert = false,
  children,
}: {
  color?: ScreenKey;
  pose: Pose;
  title: string;
  body?: string;
  /** Small reassurance under the text. */
  tag?: string;
  header?: ReactNode;
  /** Announce it, when it appears in response to something. */
  alert?: boolean;
  /** The buttons. */
  children: ReactNode;
}) {
  return (
    <Screen color={color}>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-3 px-4 pt-4">
        {header}
        <div className="workspace">
          <div
            role={alert ? "alert" : undefined}
            className="flex flex-1 flex-col items-center justify-center gap-3 px-4 text-center"
          >
            <BillToucan pose={pose} size={148} />
            <h1 className="font-display text-title font-semibold">{title}</h1>
            {body && (
              <p className="text-body max-w-[300px] font-medium">{body}</p>
            )}
            {tag && <HeaderPill>{tag}</HeaderPill>}
          </div>
          <div className="flex flex-col gap-2 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            {children}
          </div>
        </div>
      </main>
    </Screen>
  );
}

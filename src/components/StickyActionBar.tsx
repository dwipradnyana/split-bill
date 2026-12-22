import type { ReactNode } from "react";

/**
 * The screen's main action, pinned to the bottom (NFR-2). Fades the content
 * behind it and respects the iOS home-indicator safe area.
 */
export function StickyActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="from-bg via-bg/95 sticky bottom-0 z-10 mt-auto flex flex-col gap-2 bg-gradient-to-t to-transparent pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {children}
    </div>
  );
}

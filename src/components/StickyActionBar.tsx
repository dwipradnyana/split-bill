import type { ReactNode } from "react";

/**
 * The screen's main action, pinned to the bottom (NFR-2). Covers the content
 * behind it and respects the iOS home-indicator safe area.
 */
export function StickyActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="bg-bg sticky bottom-0 z-10 mt-auto flex flex-col gap-2 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
      {children}
    </div>
  );
}

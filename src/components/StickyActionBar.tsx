import type { ReactNode } from "react";

/**
 * The screen's main action, pinned to the bottom (NFR-2).
 * Respects the iOS home-indicator safe area.
 */
export function StickyActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="border-border bg-background/95 sticky bottom-0 mt-auto border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur">
      {children}
    </div>
  );
}

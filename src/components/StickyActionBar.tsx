import type { ReactNode } from "react";

/**
 * The screen's main action, pinned to the bottom (NFR-2). Fades the content
 * behind it and respects the iOS home-indicator safe area.
 */
export function StickyActionBar({ children }: { children: ReactNode }) {
  return (
    <div className="from-bg via-bg/95 sticky bottom-0 mt-auto bg-gradient-to-t to-transparent pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {children}
    </div>
  );
}

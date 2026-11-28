import type { ReactNode } from "react";
import { screenCss, type ScreenKey } from "@/lib/theme";

/**
 * One full-height screen in its own color (design Version 3, NFR-5). The
 * screen's light and dark variables are written once per screen as a hoisted
 * <style>, and apply to the whole page while the screen is shown.
 */
export function Screen({
  color,
  children,
  className = "",
}: {
  color: ScreenKey;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      data-screen={color}
      className={`bg-bg text-fg flex min-h-dvh flex-col ${className}`}
    >
      <style href={`screen-${color}`} precedence="default">
        {screenCss(color)}
      </style>
      {children}
    </div>
  );
}

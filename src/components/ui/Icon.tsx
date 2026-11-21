import type { SVGProps } from "react";

const paths = {
  back: "M15 18l-6-6 6-6",
  next: "M5 12h14M13 6l6 6-6 6",
  upRight: "M7 17L17 7M9 7h8v8",
  plus: "M12 5v14M5 12h14",
  check: "M5 12.5l4.5 4.5L19 7.5",
  close: "M6 6l12 12M18 6L6 18",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5",
  more: "M5 12h.01M12 12h.01M19 12h.01",
  chevronDown: "M6 9l6 6 6-6",
} as const;

export type IconName = keyof typeof paths;

/** Stroke icons from the Version 2 design. Decorative unless labelled. */
export function Icon({
  name,
  size = 22,
  strokeWidth = 2.2,
  ...props
}: {
  name: IconName;
  size?: number;
  strokeWidth?: number;
} & SVGProps<SVGSVGElement>) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === "more" ? 3.2 : strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      <path d={paths[name]} />
    </svg>
  );
}

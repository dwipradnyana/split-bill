import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "inverse";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-on-accent",
  secondary: "bg-card text-fg",
  inverse: "bg-fg text-bg",
};

/** Pill button. At least 44 px tall to meet the tap-target rule (NFR-2). */
export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      className={`focus-visible:outline-fg min-h-11 rounded-full px-4 text-[15px] font-bold focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  );
}

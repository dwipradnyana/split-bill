import type { ReactNode } from "react";
import { BillToucan, type Pose } from "@/components/mascot/BillToucan";
import { EmptyChair, Gang, REGULARS } from "@/components/mascot/Critter";
import { Icon } from "./Icon";
import { card, detailText } from "./styles";

/** Small building blocks shared by the screens. */

/** Screen title with an optional line below and Bill beside it. */
export function Title({
  title,
  pose,
  poseLabel,
  children,
}: {
  title: string;
  pose?: Pose;
  poseLabel?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="flex min-w-0 flex-col gap-1 pl-1">
        <h1 className="font-display text-title font-semibold [overflow-wrap:anywhere]">
          {title}
        </h1>
        {children}
      </div>
      {pose && (
        <BillToucan
          pose={pose}
          size={72}
          label={poseLabel}
          className="shrink-0"
        />
      )}
    </div>
  );
}

/** Screen title where Bill says something. */
export function SaysTitle({
  title,
  says,
  pose,
  children,
}: {
  title: string;
  says: string;
  pose: Pose;
  children?: ReactNode;
}) {
  return (
    <div className="flex items-end justify-between gap-2">
      <div className="flex min-w-0 flex-col items-start gap-2 pl-1">
        <h1 className="font-display text-title font-semibold">{title}</h1>
        {children}
        <p
          role="status"
          className="bg-glass text-detail rounded-inner rounded-br-none px-3 py-2 font-semibold"
        >
          {says}
        </p>
      </div>
      <BillToucan pose={pose} size={84} className="shrink-0" />
    </div>
  );
}

/** "Total IDR 161,700" under a title. */
export function TotalLine({
  label,
  amount,
}: {
  label: string;
  amount: string;
}) {
  return (
    <p className="flex flex-wrap items-baseline gap-x-2" aria-live="polite">
      <span className="text-detail font-medium">{label}</span>{" "}
      <span className="font-display text-amount font-semibold">{amount}</span>
    </p>
  );
}

const noticeColors = {
  warn: "bg-warn-bg text-warn-fg",
  ok: "bg-ok-bg text-ok-fg",
  bad: "bg-bad-bg text-bad-fg",
} as const;

/**
 * A short message inside a card. The words say it too: color is never the
 * only sign.
 */
export function Note({
  kind = "warn",
  role = "status",
  children,
}: {
  kind?: keyof typeof noticeColors;
  role?: "status" | "alert";
  children: ReactNode;
}) {
  return (
    <p
      role={role}
      className={`${noticeColors[kind]} text-detail rounded-inner px-3 py-2.5 font-semibold`}
    >
      {children}
    </p>
  );
}

/** A message straight on the screen's color, on a solid card. */
export function ScreenNote({
  kind = "warn",
  role = "status",
  children,
}: {
  kind?: keyof typeof noticeColors;
  role?: "status" | "alert";
  children: ReactNode;
}) {
  return (
    <div className="bg-card rounded-inner">
      <Note kind={kind} role={role}>
        {children}
      </Note>
    </div>
  );
}

/** Bill points something out, with a button that deals with it. */
export function BillNote({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className={`${card} gap-2 p-3`}>
      <div className="flex items-center gap-3">
        <BillToucan pose="think" size={52} className="shrink-0" />
        <p role="status" className="text-detail flex-1 font-semibold">
          {children}
        </p>
      </div>
      {action}
    </section>
  );
}

/** Short message above the main button. */
export function Toast({
  children,
  action,
  onAction,
}: {
  children: ReactNode;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="bg-card-fg text-card rounded-inner flex min-h-12 items-center justify-between gap-3 px-4">
      <span className="text-detail min-w-0 py-1 font-semibold [overflow-wrap:anywhere]">
        {children}
      </span>
      {action && (
        <button
          type="button"
          onClick={onAction}
          className="text-detail h-11 shrink-0 px-2 font-bold underline underline-offset-4"
        >
          {action}
        </button>
      )}
    </div>
  );
}

/** Nothing here yet: a few regulars or empty chairs behind a card. */
export function Empty({
  title,
  body,
  chairs = false,
}: {
  title: string;
  body: string;
  chairs?: boolean;
}) {
  return (
    <div className="flex flex-col pt-2">
      {chairs ? (
        <div className="flex justify-center gap-4">
          {[0, 1, 2].map((i) => (
            <EmptyChair key={i} size={72} />
          ))}
        </div>
      ) : (
        <Gang looks={REGULARS.slice(0, 3)} />
      )}
      <section className={`${card} items-center gap-1 p-4 text-center`}>
        <h2 className="font-display text-head font-semibold">{title}</h2>
        <p className={detailText}>{body}</p>
      </section>
    </div>
  );
}

/** A setting on a card: what it is, its value, and a way to change it. */
export function SettingRow({
  title,
  prefix,
  sub,
  value,
  warn = false,
  onClick,
}: {
  title: string;
  /** Read out before the title when the title alone isn't clear. */
  prefix?: string;
  sub: string;
  value: string;
  /** The line below needs attention. */
  warn?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex min-h-14 w-full items-center justify-between gap-3 py-2 text-left"
    >
      <span className="flex min-w-0 flex-col">
        <span className="text-body font-bold [overflow-wrap:anywhere]">
          {prefix && <span className="sr-only">{prefix}: </span>}
          {title}
        </span>{" "}
        <span
          className={`${warn ? "text-warn-fg text-detail font-semibold" : detailText} [overflow-wrap:anywhere]`}
        >
          {sub}
        </span>
      </span>{" "}
      <span className="flex shrink-0 items-center gap-1">
        <span className="text-detail font-semibold">{value}</span>
        <Icon name="chevronRight" size={20} />
      </span>
    </button>
  );
}

/** Two or more choices side by side; one is always on. */
export function Segments<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="bg-field flex rounded-full p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={`text-detail h-11 flex-1 rounded-full font-semibold ${
            o.value === value ? "bg-card-fg text-card" : "text-card-sub"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Label on the left, amount on the right. */
export function AmountRow({
  label,
  amount,
  strong = false,
}: {
  label: string;
  amount: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`text-detail flex justify-between gap-3 ${strong ? "font-bold" : "font-medium"}`}
    >
      <span className="min-w-0 [overflow-wrap:anywhere]">{label}</span>
      <span className="shrink-0">{amount}</span>
    </div>
  );
}

export const Divider = () => <div className="bg-line h-px" />;

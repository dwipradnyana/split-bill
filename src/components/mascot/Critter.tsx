import {
  animalTint,
  worn,
  type AnimalKind,
  type Reward,
  type Wear as WearKind,
} from "@/lib/bill/animals";
import { Face, INK, Line } from "./faces";

/** Animal avatars for people (FR-3b): a face in a circle, or sitting down. */

/** Body colors, where a hat sits (`top`) and the eyes (left x, right x, y). */
const BODY: Record<
  AnimalKind,
  { fur: string; belly: string; top: number; eyes: [number, number, number] }
> = {
  fox: { fur: "#FF8A3D", belly: "#FFF6E9", top: 24, eyes: [38, 62, 52] },
  bear: { fur: "#B9773F", belly: "#E7B887", top: 23, eyes: [37, 63, 50] },
  cat: { fur: "#9C86FF", belly: "#D9CFFF", top: 24, eyes: [38, 62, 54] },
  frog: { fur: "#4CC46B", belly: "#C9F0CF", top: 32, eyes: [30, 70, 35] },
  panda: { fur: "#1C1530", belly: "#FFFFFF", top: 23, eyes: [37, 63, 53] },
  bunny: { fur: "#E9E3F2", belly: "#FFFFFF", top: 33, eyes: [40, 60, 59] },
  owl: { fur: "#5A8DDB", belly: "#C9DBF6", top: 23, eyes: [36, 64, 50] },
  koala: { fur: "#A3A9B8", belly: "#DDE1E9", top: 27, eyes: [37, 63, 52] },
  tiger: { fur: "#FFBE3D", belly: "#FFF6E9", top: 23, eyes: [38, 62, 52] },
  penguin: { fur: "#34457D", belly: "#FFFFFF", top: 22, eyes: [40, 60, 54] },
  pig: { fur: "#FFA9BE", belly: "#FFD3DD", top: 23, eyes: [37, 63, 51] },
  chick: { fur: "#FFDB4D", belly: "#FFF1B0", top: 23, eyes: [37, 63, 52] },
  monkey: { fur: "#8A5A3C", belly: "#F0C9A0", top: 22, eyes: [40, 60, 51] },
  elephant: { fur: "#8FB3D9", belly: "#C6DAEE", top: 26, eyes: [37, 63, 50] },
  capybara: { fur: "#B98355", belly: "#D9AE84", top: 27, eyes: [32, 68, 49] },
  axolotl: { fur: "#FFB8D6", belly: "#FFE0EC", top: 31, eyes: [30, 70, 55] },
};

const outline = {
  stroke: INK,
  strokeWidth: 2.4,
  strokeLinejoin: "round" as const,
};

/** One worn thing, placed for this animal's head. */
function Worn({ item, kind }: { item: WearKind | Reward; kind: AnimalKind }) {
  const { top: t, eyes } = BODY[kind];
  const [left, right, eye] = eyes;
  switch (item) {
    case "crown":
      return (
        <g data-crown="">
          <path
            d={`M33 ${t + 6} L30 ${t - 14} L41 ${t - 5} L50 ${t - 18} L59 ${t - 5} L70 ${t - 14} L67 ${t + 6} Z`}
            fill="#FFCB3D"
            {...outline}
          />
          <circle cx="50" cy={t - 1} r="3" fill="#FF5A7E" />
        </g>
      );
    case "party":
      return (
        <g>
          <path
            d={`M35 ${t + 6} L50 ${t - 24} L65 ${t + 6} Z`}
            fill="#FF5A9E"
            {...outline}
          />
          <circle cx="46" cy={t - 1} r="2.6" fill="#FFFFFF" />
          <circle cx="54" cy={t - 6} r="2.6" fill="#FFE14D" />
          <circle
            cx="50"
            cy={t - 25}
            r="5"
            fill="#FFE14D"
            stroke={INK}
            strokeWidth="2"
          />
        </g>
      );
    case "glasses":
      return (
        <g fill="none" stroke={INK} strokeWidth="3.2">
          <circle cx={left} cy={eye} r="11" />
          <circle cx={right} cy={eye} r="11" />
          <Line w={3.2} d={`M${left + 11} ${eye} L${right - 11} ${eye}`} />
        </g>
      );
    case "cap":
      return (
        <g>
          <path
            d={`M27 ${t + 11} Q28 ${t - 10} 50 ${t - 10} Q72 ${t - 10} 73 ${t + 11} Z`}
            fill="#E5484D"
            {...outline}
          />
          <path
            d={`M58 ${t + 11} Q80 ${t + 3} 92 ${t + 13} Q78 ${t + 17} 58 ${t + 11} Z`}
            fill="#B93238"
            {...outline}
          />
        </g>
      );
    case "bow":
      return (
        <g transform={`rotate(-14 30 ${t + 6})`}>
          <path
            d={`M30 ${t + 6} L14 ${t - 4} L14 ${t + 16} Z M30 ${t + 6} L46 ${t - 4} L46 ${t + 16} Z`}
            fill="#FF4F8B"
            {...outline}
          />
          <circle
            cx="30"
            cy={t + 6}
            r="4.6"
            fill="#FFC2DD"
            stroke={INK}
            strokeWidth="2.2"
          />
        </g>
      );
    case "flower":
      return (
        <g>
          {/* Five petals around the middle, starting at the top. */}
          {[
            [0, -7],
            [6.66, -2.16],
            [4.11, 5.66],
            [-4.11, 5.66],
            [-6.66, -2.16],
          ].map(([x, y]) => (
            <circle
              key={x}
              cx={70 + x}
              cy={t + 4 + y}
              r="5.6"
              fill="#FFFFFF"
              stroke={INK}
              strokeWidth="1.8"
            />
          ))}
          <circle cx="70" cy={t + 4} r="4.6" fill="#FFB938" />
        </g>
      );
    case "orange":
      return (
        <g>
          <circle
            cx="50"
            cy={t - 5}
            r="10"
            fill="#FF8A1F"
            stroke={INK}
            strokeWidth="2.2"
          />
          <path
            d={`M50 ${t - 15} Q54 ${t - 23} 62 ${t - 20} Q59 ${t - 13} 50 ${t - 15} Z`}
            fill="#3DAA57"
            stroke={INK}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </g>
      );
    case "phones":
      return (
        <g fill="#5B4BE0" stroke={INK} strokeWidth="2.2">
          <Line
            w={5}
            c="#5B4BE0"
            d={`M17 54 Q14 ${t - 6} 50 ${t - 6} Q86 ${t - 6} 83 54`}
          />
          <rect x="9" y="46" width="13" height="22" rx="6" />
          <rect x="78" y="46" width="13" height="22" rx="6" />
        </g>
      );
  }
}

interface LookProps {
  kind: AnimalKind;
  wear?: WearKind;
  /** Crown or party hat, given by the app. */
  reward?: Reward;
  size: number;
  className?: string;
}

/**
 * A face in a circle of the person's color. Hats may stick out of the
 * circle. Inline styles only: the bill image is drawn from it too.
 */
export function Critter({
  kind,
  wear,
  reward,
  size,
  label,
  className,
}: LookProps & {
  /** Give a label when the face stands alone; next to a name it is decoration. */
  label?: string;
}) {
  const items = worn(wear, reward);
  const a11y = label
    ? { role: "img" as const, "aria-label": label }
    : { "aria-hidden": true as const };
  return (
    <span
      data-animal={kind}
      data-worn={items.join(" ") || undefined}
      className={className}
      style={{
        display: "inline-block",
        flexShrink: 0,
        borderRadius: "50%",
        width: size,
        height: size,
        background: animalTint(kind),
      }}
      {...a11y}
    >
      <svg
        viewBox="-6 -8 112 112"
        width={size}
        height={size}
        focusable="false"
        aria-hidden="true"
        style={{ display: "block", overflow: "visible" }}
      >
        <Face kind={kind} />
        {items.map((item) => (
          <Worn key={item} item={item} kind={kind} />
        ))}
      </svg>
    </span>
  );
}

/** The whole animal sitting at the table, on a chair in the person's color. */
export function Sitter({
  kind,
  wear,
  reward,
  size,
  chair = true,
  className,
}: LookProps & { chair?: boolean }) {
  const { fur, belly } = BODY[kind];
  const items = worn(wear, reward);
  return (
    <svg
      data-animal={kind}
      data-worn={items.join(" ") || undefined}
      viewBox="0 -18 100 134"
      width={size}
      height={size * 1.34}
      focusable="false"
      aria-hidden="true"
      className={className}
    >
      {chair && (
        <path
          d="M5 116 L5 44 Q5 6 50 6 Q95 6 95 44 L95 116 Z"
          fill={animalTint(kind)}
        />
      )}
      <path d="M16 116 C16 92 30 82 50 82 C70 82 84 92 84 116 Z" fill={fur} />
      <path d="M34 116 C34 98 41 91 50 91 C59 91 66 98 66 116 Z" fill={belly} />
      <Face kind={kind} />
      {[25, 75].map((x) => (
        <ellipse
          key={x}
          cx={x}
          cy="111"
          rx="10"
          ry="6.5"
          fill={fur}
          stroke={INK}
          strokeWidth="1.6"
        />
      ))}
      {items.map((item) => (
        <Worn key={item} item={item} kind={kind} />
      ))}
    </svg>
  );
}

/** The outline of a chair nobody sits on yet. */
export function EmptyChair({ size }: { size: number }) {
  return (
    <svg
      viewBox="0 -18 100 134"
      width={size}
      height={size * 1.34}
      focusable="false"
      aria-hidden="true"
    >
      <path
        d="M7 116 L7 46 Q7 8 50 8 Q93 8 93 46 L93 116"
        fill="none"
        stroke="currentColor"
        strokeOpacity="0.75"
        strokeWidth="3"
        strokeDasharray="7 6"
      />
    </svg>
  );
}

/** A few animals standing in a row, on top of a card or a button. */
export function Gang({
  looks,
  size = 66,
}: {
  looks: readonly Pick<LookProps, "kind" | "wear" | "reward">[];
  size?: number;
}) {
  return (
    <div className="flex justify-center gap-1" aria-hidden="true">
      {looks.slice(0, 4).map((look, i) => (
        <Sitter key={i} {...look} size={size} chair={false} />
      ))}
    </div>
  );
}

/** Stand-ins for empty screens, before there are real people to show. */
export const REGULARS = [
  { kind: "fox", wear: "glasses" },
  { kind: "bear", wear: "cap" },
  { kind: "cat", wear: "bow" },
  { kind: "frog", wear: "flower" },
] as const satisfies readonly { kind: AnimalKind; wear: WearKind }[];

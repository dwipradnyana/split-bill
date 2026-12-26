/**
 * Bill the toucan, the app's mascot (design Version 3, board V3Bill).
 * Poses: wave (hello), think (warnings), receipt (math), party (settled),
 * calm (logo) and sleep (expired, resting).
 */

export type Pose =
  | "happy"
  | "hungry"
  | "wave"
  | "think"
  | "receipt"
  | "party"
  | "calm"
  | "sleep";

const WINGS: Record<Pose, { cx: number; cy: number; t: string }> = {
  hungry: { cx: 79, cy: 144, t: "rotate(-65 79 144)" },
  happy: { cx: 54, cy: 126, t: "rotate(20 54 126)" },
  wave: { cx: 48, cy: 96, t: "rotate(-24 48 96)" },
  party: { cx: 46, cy: 92, t: "rotate(-34 46 92)" },
  think: { cx: 96, cy: 128, t: "rotate(-62 96 128)" },
  receipt: { cx: 58, cy: 128, t: "rotate(22 58 128)" },
  calm: { cx: 52, cy: 134, t: "rotate(10 52 134)" },
  sleep: { cx: 52, cy: 134, t: "rotate(10 52 134)" },
};

const INK = "#1C1530";

export function BillToucan({
  pose,
  size,
  label,
  className,
}: {
  pose: Pose;
  size: number;
  /** Give a label when Bill carries meaning; otherwise he is decoration. */
  label?: string;
  className?: string;
}) {
  const wing = WINGS[pose];
  const look =
    pose === "think"
      ? { px: 101, py: 86, hx: 103, hy: 83 }
      : { px: 107, py: 91, hx: 109, hy: 88 };
  const a11y = label
    ? { role: "img" as const, "aria-label": label }
    : { "aria-hidden": true as const };

  return (
    <svg
      data-pose={pose}
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={className}
      focusable="false"
      {...a11y}
    >
      {pose === "party" && (
        <g data-part="confetti">
          <rect
            x="18"
            y="28"
            width="12"
            height="6"
            rx="3"
            fill="#FF5A4E"
            transform="rotate(-25 24 31)"
          />
          <circle cx="168" cy="34" r="5" fill="#12B5CB" />
          <rect
            x="140"
            y="14"
            width="12"
            height="6"
            rx="3"
            fill="#FFB020"
            transform="rotate(30 146 17)"
          />
          <circle cx="30" cy="66" r="4" fill="#7B4DFF" />
          <rect
            x="176"
            y="140"
            width="12"
            height="6"
            rx="3"
            fill="#FF7AB8"
            transform="rotate(50 182 143)"
          />
          <circle cx="16" cy="150" r="4" fill="#4CC46B" />
          <path
            d="M60 20 l4 8 l8 1 l-6 5 l2 8 l-8 -4 l-8 4 l2 -8 l-6 -5 l8 -1 z"
            fill="#FFB020"
          />
        </g>
      )}
      {pose === "sleep" && (
        <g
          data-part="zzz"
          fill={INK}
          fontFamily="var(--font-fredoka), sans-serif"
          fontWeight="700"
        >
          <text x="150" y="50" fontSize="22">
            z
          </text>
          <text x="166" y="32" fontSize="16">
            z
          </text>
        </g>
      )}
      <path d="M62 158 L40 194 L76 176 Z" fill={INK} />
      <ellipse cx="82" cy="186" rx="12" ry="5.5" fill="#FF8A3D" />
      <ellipse cx="110" cy="186" rx="12" ry="5.5" fill="#FF8A3D" />
      <ellipse cx="95" cy="128" rx="50" ry="58" fill={INK} />
      <path d="M84 76 C80 60 88 50 96 46 C93 58 98 66 102 74 Z" fill={INK} />
      <path
        d="M94 74 C96 62 104 58 110 58 C104 66 104 70 106 76 Z"
        fill={INK}
      />
      <ellipse cx="108" cy="122" rx="28" ry="38" fill="#FFF6E9" />
      <path
        d="M82 150 C94 162 118 162 132 146 C128 168 92 172 82 150 Z"
        fill="#FF5A4E"
      />
      {pose === "receipt" && (
        <g data-part="receipt" transform="rotate(-12 52 128)">
          <path
            d="M34 98 H70 V150 L64 146 L58 150 L52 146 L46 150 L40 146 L34 150 Z"
            fill="#FFFFFF"
            stroke={INK}
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path
            d="M41 110 H63 M41 119 H58 M41 128 H63 M41 137 H54"
            stroke={INK}
            strokeWidth="3"
            strokeLinecap="round"
          />
        </g>
      )}
      {pose === "hungry" && (
        <g
          transform="rotate(-14 52 130)"
          stroke={INK}
          strokeWidth="3"
          strokeLinejoin="round"
        >
          <path
            fill="#FFFDF8"
            d="M47 141V102Q38 99 38 89V65H44V86H49V65H55V86H60V65H66V89Q66 99 57 102V141Z"
          />
        </g>
      )}
      <g className={pose === "wave" ? "bill-wing" : undefined}>
        <ellipse
          cx={wing.cx}
          cy={wing.cy}
          rx="14"
          ry="31"
          fill="#3A2F5C"
          transform={wing.t}
        />
      </g>
      <circle cx="104" cy="90" r="16" fill="#12B5CB" />
      {pose === "party" || pose === "happy" ? (
        <path
          data-part="eyes-happy"
          d="M95 93 Q104 81 113 93"
          fill="none"
          stroke={INK}
          strokeWidth="4"
          strokeLinecap="round"
        />
      ) : pose === "sleep" ? (
        <path
          data-part="eyes-sleep"
          d="M95 89 Q104 97 113 89"
          fill="none"
          stroke={INK}
          strokeWidth="4"
          strokeLinecap="round"
        />
      ) : (
        <g data-part="eyes-open">
          <circle cx="104" cy="90" r="10" fill="#FFFFFF" />
          <circle cx={look.px} cy={look.py} r="6" fill={INK} />
          <circle cx={look.hx} cy={look.hy} r="2.2" fill="#FFFFFF" />
        </g>
      )}
      <path
        d="M117 82 C152 64 192 74 197 102 C181 114 148 116 119 108 Z"
        fill="#FFB020"
      />
      <path
        d="M168 74 C184 79 195 90 197 102 C189 107 179 110 169 111 C174 98 174 86 168 74 Z"
        fill="#FF5A4E"
      />
      <path
        d="M121 97 C150 100 174 102 195 101"
        fill="none"
        stroke={INK}
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M128 84 C141 78 152 76 160 77"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="3.2"
        strokeLinecap="round"
        opacity="0.6"
      />
      <ellipse
        cx="97"
        cy="111"
        rx="7.5"
        ry="4.2"
        fill="#FF7AB8"
        opacity="0.9"
      />
    </svg>
  );
}

import { animalStyle, type AnimalKind } from "@/lib/bill/animals";

/** Animal avatar for a person (FR-3b; design board V3Critter). */

const INK = "#1C1530";
const BLUSH = "#FF7AB8";

function Face({ kind }: { kind: AnimalKind }) {
  switch (kind) {
    case "fox":
      return (
        <g>
          <path d="M18 46 L24 10 L46 30 Z" fill="#FF8A3D" />
          <path d="M82 46 L76 10 L54 30 Z" fill="#FF8A3D" />
          <path d="M25 36 L28 20 L38 30 Z" fill={INK} />
          <path d="M75 36 L72 20 L62 30 Z" fill={INK} />
          <circle cx="50" cy="56" r="34" fill="#FF8A3D" />
          <path
            d="M22 60 C32 56 44 62 50 74 C56 62 68 56 78 60 C74 78 62 90 50 90 C38 90 26 78 22 60 Z"
            fill="#FFF6E9"
          />
          <circle cx="38" cy="52" r="4.5" fill={INK} />
          <circle cx="62" cy="52" r="4.5" fill={INK} />
          <ellipse cx="50" cy="74" rx="5" ry="3.6" fill={INK} />
          <ellipse cx="29" cy="64" rx="5" ry="3" fill={BLUSH} opacity="0.8" />
          <ellipse cx="71" cy="64" rx="5" ry="3" fill={BLUSH} opacity="0.8" />
        </g>
      );
    case "bear":
      return (
        <g>
          <circle cx="24" cy="28" r="13" fill="#B9773F" />
          <circle cx="76" cy="28" r="13" fill="#B9773F" />
          <circle cx="24" cy="28" r="6" fill="#E7B887" />
          <circle cx="76" cy="28" r="6" fill="#E7B887" />
          <circle cx="50" cy="56" r="34" fill="#B9773F" />
          <ellipse cx="50" cy="68" rx="17" ry="13" fill="#E7B887" />
          <circle cx="37" cy="50" r="4.5" fill={INK} />
          <circle cx="63" cy="50" r="4.5" fill={INK} />
          <ellipse cx="50" cy="63" rx="6" ry="4.2" fill={INK} />
          <path
            d="M44 72 Q50 77 56 72"
            fill="none"
            stroke={INK}
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <ellipse cx="27" cy="62" rx="5" ry="3" fill={BLUSH} opacity="0.8" />
          <ellipse cx="73" cy="62" rx="5" ry="3" fill={BLUSH} opacity="0.8" />
        </g>
      );
    case "cat":
      return (
        <g>
          <path d="M18 46 L22 12 L44 30 Z" fill="#9C86FF" />
          <path d="M82 46 L78 12 L56 30 Z" fill="#9C86FF" />
          <path d="M24 36 L26 22 L36 30 Z" fill={BLUSH} />
          <path d="M76 36 L74 22 L64 30 Z" fill={BLUSH} />
          <circle cx="50" cy="56" r="34" fill="#9C86FF" />
          <ellipse cx="38" cy="54" rx="4.5" ry="6" fill={INK} />
          <ellipse cx="62" cy="54" rx="4.5" ry="6" fill={INK} />
          <circle cx="39.5" cy="51.5" r="1.6" fill="#FFFFFF" />
          <circle cx="63.5" cy="51.5" r="1.6" fill="#FFFFFF" />
          <path d="M46 65 L54 65 L50 70 Z" fill={BLUSH} />
          <path
            d="M44 74 Q47 77 50 73 Q53 77 56 74"
            fill="none"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M16 64 L32 66 M16 72 L32 70 M84 64 L68 66 M84 72 L68 70"
            stroke={INK}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </g>
      );
    case "frog":
      return (
        <g>
          <circle cx="30" cy="34" r="15" fill="#4CC46B" />
          <circle cx="70" cy="34" r="15" fill="#4CC46B" />
          <ellipse cx="50" cy="62" rx="38" ry="28" fill="#4CC46B" />
          <circle cx="30" cy="34" r="9" fill="#FFFFFF" />
          <circle cx="70" cy="34" r="9" fill="#FFFFFF" />
          <circle cx="31" cy="35" r="5" fill={INK} />
          <circle cx="69" cy="35" r="5" fill={INK} />
          <path
            d="M32 66 Q50 80 68 66"
            fill="none"
            stroke={INK}
            strokeWidth="3.2"
            strokeLinecap="round"
          />
          <circle cx="44" cy="54" r="1.8" fill={INK} />
          <circle cx="56" cy="54" r="1.8" fill={INK} />
          <ellipse
            cx="22"
            cy="66"
            rx="6"
            ry="3.4"
            fill={BLUSH}
            opacity="0.85"
          />
          <ellipse
            cx="78"
            cy="66"
            rx="6"
            ry="3.4"
            fill={BLUSH}
            opacity="0.85"
          />
        </g>
      );
    case "panda":
      return (
        <g>
          <circle cx="24" cy="28" r="12" fill={INK} />
          <circle cx="76" cy="28" r="12" fill={INK} />
          <circle
            cx="50"
            cy="56"
            r="34"
            fill="#FFFFFF"
            stroke={INK}
            strokeWidth="2.5"
          />
          <ellipse
            cx="36"
            cy="54"
            rx="8"
            ry="11"
            fill={INK}
            transform="rotate(-30 36 54)"
          />
          <ellipse
            cx="64"
            cy="54"
            rx="8"
            ry="11"
            fill={INK}
            transform="rotate(30 64 54)"
          />
          <circle cx="37" cy="53" r="3.4" fill="#FFFFFF" />
          <circle cx="63" cy="53" r="3.4" fill="#FFFFFF" />
          <ellipse cx="50" cy="67" rx="5.5" ry="3.8" fill={INK} />
          <path
            d="M45 74 Q50 78 55 74"
            fill="none"
            stroke={INK}
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <ellipse cx="26" cy="68" rx="5" ry="3" fill={BLUSH} opacity="0.8" />
          <ellipse cx="74" cy="68" rx="5" ry="3" fill={BLUSH} opacity="0.8" />
        </g>
      );
    case "bunny":
      return (
        <g>
          <ellipse
            cx="36"
            cy="22"
            rx="9"
            ry="21"
            fill="#E9E3F2"
            transform="rotate(-8 36 22)"
          />
          <ellipse
            cx="64"
            cy="22"
            rx="9"
            ry="21"
            fill="#E9E3F2"
            transform="rotate(8 64 22)"
          />
          <ellipse
            cx="36"
            cy="24"
            rx="4"
            ry="14"
            fill="#FF9ACB"
            transform="rotate(-8 36 24)"
          />
          <ellipse
            cx="64"
            cy="24"
            rx="4"
            ry="14"
            fill="#FF9ACB"
            transform="rotate(8 64 24)"
          />
          <circle cx="50" cy="62" r="30" fill="#E9E3F2" />
          <circle cx="40" cy="59" r="4.2" fill={INK} />
          <circle cx="60" cy="59" r="4.2" fill={INK} />
          <path d="M47 67 L53 67 L50 70.5 Z" fill={BLUSH} />
          <path
            d="M45 74 Q47.5 77 50 74 Q52.5 77 55 74"
            fill="none"
            stroke={INK}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <ellipse cx="30" cy="70" rx="5" ry="3" fill={BLUSH} opacity="0.8" />
          <ellipse cx="70" cy="70" rx="5" ry="3" fill={BLUSH} opacity="0.8" />
        </g>
      );
    case "owl":
      return (
        <g>
          <path d="M20 34 L26 14 L40 28 Z" fill="#5A8DDB" />
          <path d="M80 34 L74 14 L60 28 Z" fill="#5A8DDB" />
          <circle cx="50" cy="56" r="34" fill="#5A8DDB" />
          <ellipse cx="50" cy="74" rx="20" ry="14" fill="#C9DBF6" />
          <circle cx="36" cy="50" r="13" fill="#FFFFFF" />
          <circle cx="64" cy="50" r="13" fill="#FFFFFF" />
          <circle cx="36" cy="50" r="6.5" fill={INK} />
          <circle cx="64" cy="50" r="6.5" fill={INK} />
          <circle cx="38" cy="48" r="2" fill="#FFFFFF" />
          <circle cx="66" cy="48" r="2" fill="#FFFFFF" />
          <path d="M45 62 L55 62 L50 71 Z" fill="#FFB020" />
        </g>
      );
    case "koala":
      return (
        <g>
          <circle cx="20" cy="40" r="16" fill="#A3A9B8" />
          <circle cx="80" cy="40" r="16" fill="#A3A9B8" />
          <circle cx="20" cy="40" r="9" fill="#F3D5E2" />
          <circle cx="80" cy="40" r="9" fill="#F3D5E2" />
          <circle cx="50" cy="58" r="32" fill="#A3A9B8" />
          <circle cx="37" cy="52" r="4.2" fill={INK} />
          <circle cx="63" cy="52" r="4.2" fill={INK} />
          <ellipse cx="50" cy="64" rx="8" ry="11" fill={INK} />
          <ellipse
            cx="47"
            cy="60"
            rx="2.2"
            ry="3"
            fill="#FFFFFF"
            opacity="0.5"
          />
          <ellipse cx="29" cy="66" rx="5" ry="3" fill={BLUSH} opacity="0.8" />
          <ellipse cx="71" cy="66" rx="5" ry="3" fill={BLUSH} opacity="0.8" />
        </g>
      );
  }
}

export function Critter({
  kind,
  size,
  bg,
  label,
  className = "",
}: {
  kind: AnimalKind;
  size: number;
  /** Round background; defaults to the animal's tint. */
  bg?: string;
  /** Give a label when the face stands alone; next to a name it is decoration. */
  label?: string;
  className?: string;
}) {
  const a11y = label
    ? { role: "img" as const, "aria-label": label }
    : { "aria-hidden": true as const };
  return (
    <span
      data-animal={kind}
      className={`inline-block shrink-0 rounded-full ${className}`}
      style={{
        width: size,
        height: size,
        background: bg ?? animalStyle(kind).tint,
      }}
      {...a11y}
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        focusable="false"
        aria-hidden="true"
      >
        <Face kind={kind} />
      </svg>
    </span>
  );
}

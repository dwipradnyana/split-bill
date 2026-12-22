import type { AnimalKind } from "@/lib/bill/animals";

/** The 16 animal faces, drawn on a 100 × 100 grid (FR-3b). */

export const INK = "#1C1530";
const BLUSH = "#FF7AB8";

export function Line({
  d,
  w = 2.6,
  c = INK,
}: {
  d: string;
  w?: number;
  c?: string;
}) {
  return (
    <path
      d={d}
      fill="none"
      stroke={c}
      strokeWidth={w}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  );
}

function Eyes({
  x = 38,
  y = 52,
  r = 4.5,
}: {
  x?: number;
  y?: number;
  r?: number;
}) {
  return (
    <>
      <circle cx={x} cy={y} r={r} fill={INK} />
      <circle cx={100 - x} cy={y} r={r} fill={INK} />
    </>
  );
}

function Blush({ x = 28, y = 64 }: { x?: number; y?: number }) {
  return (
    <>
      <ellipse cx={x} cy={y} rx="5" ry="3" fill={BLUSH} opacity="0.8" />
      <ellipse cx={100 - x} cy={y} rx="5" ry="3" fill={BLUSH} opacity="0.8" />
    </>
  );
}

export function Face({ kind }: { kind: AnimalKind }) {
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
    case "tiger":
      return (
        <g>
          <circle cx="25" cy="29" r="12" fill="#FFBE3D" />
          <circle cx="75" cy="29" r="12" fill="#FFBE3D" />
          <circle cx="25" cy="29" r="5.5" fill={INK} />
          <circle cx="75" cy="29" r="5.5" fill={INK} />
          <circle cx="50" cy="56" r="34" fill="#FFBE3D" />
          <Line
            w={4.4}
            d="M50 25 L50 38 M40 27 L42 36 M60 27 L58 36 M18 52 L27 54 M17 61 L26 61 M82 52 L73 54 M83 61 L74 61"
          />
          <ellipse cx="50" cy="71" rx="17" ry="13" fill="#FFF6E9" />
          <Eyes />
          <path d="M44 63 L56 63 L50 69.5 Z" fill="#FF6F8E" />
          <Line d="M43 73 Q46.5 77 50 73 Q53.5 77 57 73" />
        </g>
      );
    case "penguin":
      return (
        <g>
          <circle cx="50" cy="56" r="34" fill="#34457D" />
          <circle cx="38" cy="55" r="16" fill="#FFFFFF" />
          <circle cx="62" cy="55" r="16" fill="#FFFFFF" />
          <ellipse cx="50" cy="69" rx="24" ry="17" fill="#FFFFFF" />
          <Eyes x={40} y={54} />
          <path d="M41 62 Q50 57 59 62 Q50 74 41 62 Z" fill="#FF9A1F" />
          <Blush x={31} y={68} />
        </g>
      );
    case "pig":
      return (
        <g>
          <path d="M20 42 L18 15 Q34 16 43 28 Z" fill="#FF86A3" />
          <path d="M80 42 L82 15 Q66 16 57 28 Z" fill="#FF86A3" />
          <circle cx="50" cy="56" r="34" fill="#FFA9BE" />
          <Eyes x={36} y={51} />
          <ellipse cx="50" cy="65" rx="14" ry="10" fill="#FF86A3" />
          <ellipse cx="45" cy="65" rx="2.4" ry="3.6" fill={INK} />
          <ellipse cx="55" cy="65" rx="2.4" ry="3.6" fill={INK} />
          <Line d="M43 79 Q50 84 57 79" />
          <Blush x={26} y={63} />
        </g>
      );
    case "chick":
      return (
        <g>
          <Line
            w={6}
            c="#FFB020"
            d="M50 24 L50 11 M44 24 L38 14 M56 24 L62 14"
          />
          <circle cx="50" cy="56" r="34" fill="#FFDB4D" />
          <Eyes x={36} y={52} r={5} />
          <circle cx="37.6" cy="50.2" r="1.7" fill="#FFFFFF" />
          <circle cx="65.6" cy="50.2" r="1.7" fill="#FFFFFF" />
          <path d="M41 61 Q50 55 59 61 Q50 73 41 61 Z" fill="#FF8A1F" />
          <Line w={2} d="M42 61.5 L58 61.5" />
          <Blush x={26} y={64} />
        </g>
      );
    case "monkey":
      return (
        <g>
          <circle cx="16" cy="54" r="12" fill="#8A5A3C" />
          <circle cx="84" cy="54" r="12" fill="#8A5A3C" />
          <circle cx="16" cy="54" r="6.5" fill="#F0C9A0" />
          <circle cx="84" cy="54" r="6.5" fill="#F0C9A0" />
          <circle cx="50" cy="56" r="34" fill="#8A5A3C" />
          <circle cx="39" cy="51" r="14" fill="#F0C9A0" />
          <circle cx="61" cy="51" r="14" fill="#F0C9A0" />
          <ellipse cx="50" cy="69" rx="23" ry="16" fill="#F0C9A0" />
          <Eyes x={40} y={51} />
          <circle cx="47" cy="63" r="1.6" fill={INK} />
          <circle cx="53" cy="63" r="1.6" fill={INK} />
          <path d="M39 70 Q50 84 61 70 Z" fill={INK} />
          <path d="M45 76 Q50 73 55 76 Q50 79.5 45 76 Z" fill="#FF6F8E" />
        </g>
      );
    case "elephant":
      return (
        <g>
          <ellipse cx="17" cy="50" rx="17" ry="22" fill="#8FB3D9" />
          <ellipse cx="83" cy="50" rx="17" ry="22" fill="#8FB3D9" />
          <ellipse cx="17" cy="51" rx="10" ry="14" fill="#F7C6D8" />
          <ellipse cx="83" cy="51" rx="10" ry="14" fill="#F7C6D8" />
          <circle cx="50" cy="55" r="30" fill="#8FB3D9" />
          <Line w={15} c="#739BC6" d="M50 60 L50 78 Q50 88 61 86" />
          <Line w={2} c="#4F78A6" d="M45 67 L55 67 M45 74 L55 74" />
          <Eyes x={37} y={50} />
          <Blush x={32} y={62} />
        </g>
      );
    case "capybara":
      return (
        <g>
          <circle cx="26" cy="31" r="8" fill="#8C5E3A" />
          <circle cx="74" cy="31" r="8" fill="#8C5E3A" />
          <rect x="16" y="26" width="68" height="64" rx="28" fill="#B98355" />
          <Line w={3.4} d="M26 50 Q32 45 38 50 M62 50 Q68 45 74 50" />
          <rect x="29" y="56" width="42" height="30" rx="14" fill="#94643E" />
          <ellipse cx="42" cy="64" rx="3.4" ry="2.4" fill={INK} />
          <ellipse cx="58" cy="64" rx="3.4" ry="2.4" fill={INK} />
          <Line d="M50 70 L50 75 M43 78 Q50 74 57 78" />
          <Blush x={23} y={62} />
        </g>
      );
    case "axolotl":
      return (
        <g>
          <Line
            w={8}
            c="#FF5C93"
            d="M20 46 L6 32 M16 57 L2 55 M19 68 L6 76 M80 46 L94 32 M84 57 L98 55 M81 68 L94 76"
          />
          <ellipse cx="50" cy="59" rx="37" ry="28" fill="#FFB8D6" />
          <Eyes x={30} y={55} />
          <circle cx="31.5" cy="53.4" r="1.6" fill="#FFFFFF" />
          <circle cx="71.5" cy="53.4" r="1.6" fill="#FFFFFF" />
          <Line w={3} d="M38 67 Q50 78 62 67" />
          <Blush x={24} y={66} />
        </g>
      );
  }
}

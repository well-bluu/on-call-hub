import { Plus_Jakarta_Sans } from "next/font/google";

const wordmark = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["500", "700"],
  display: "swap",
});

const NAVY = "#00214C";
const BLUE = "#0055B0";

// Clock centre and ring radius, in the 455 x 542 box of the original Logo.png
const CX = 192;
const CY = 190;
const R = 156;

// Point on a circle around the clock centre. 0 deg = 3 o'clock, clockwise.
const at = (deg: number, r: number) => {
  const rad = (deg * Math.PI) / 180;
  return [CX + r * Math.cos(rad), CY + r * Math.sin(rad)] as const;
};

// Ring runs from 3 o'clock, over the top, round to about half past six,
// leaving the gap where the two people stand.
const [sx, sy] = at(0, R);
const [ex, ey] = at(108, R);
const RING = `M ${sx} ${sy} A ${R} ${R} 0 1 0 ${ex} ${ey}`;

// Short tick marks at 9, half past 10, half past 1 and half past 7
const TICKS = [180, 225, 315, 135].map((deg) => {
  const [x1, y1] = at(deg, 98);
  const [x2, y2] = at(deg, 118);
  return { x1, y1, x2, y2 };
});

/**
 * The On Call Hub logo (clock, two workers, wordmark and tagline) as vector,
 * so it stays sharp at any size. Same proportions as the old Logo.png
 * (455 x 542); size it with a width class, e.g. className="w-44 lg:w-[455px]".
 */
export function BrandLogo({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 455 542"
      role="img"
      aria-label="On Call Hub. Right People. Right Time."
      className={`h-auto ${wordmark.className} ${className}`}
    >
      {/* Clock */}
      <path
        d={RING}
        fill="none"
        stroke={NAVY}
        strokeWidth={21}
        strokeLinecap="round"
      />
      {TICKS.map((t) => (
        <line
          key={`${t.x1}-${t.y1}`}
          {...t}
          stroke={NAVY}
          strokeWidth={9}
          strokeLinecap="round"
        />
      ))}
      <line
        x1={CX}
        y1={62}
        x2={CX}
        y2={80}
        stroke={NAVY}
        strokeWidth={7}
        strokeLinecap="round"
      />
      <path
        d={`M ${CX} 106 V ${CY - 2} H 262`}
        fill="none"
        stroke={NAVY}
        strokeWidth={13}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={CX} cy={CY - 2} r={10} fill={NAVY} />

      {/* Two workers */}
      <circle cx={218} cy={248} r={30} fill={NAVY} />
      <path
        d="M 160 372 V 326 a 40 40 0 0 1 40 -40 h 2 a 40 40 0 0 1 40 40 V 372 Z"
        fill={NAVY}
      />
      <circle cx={318} cy={232} r={36} fill={BLUE} />
      <path
        d="M 254 372 V 340 a 58 58 0 0 1 58 -58 h 8 a 58 58 0 0 1 58 58 V 372 Z"
        fill={BLUE}
      />

      {/* Wordmark */}
      <text
        x={17}
        y={476}
        fontSize={86}
        fontWeight={700}
        fill={NAVY}
        textLength={262}
        lengthAdjust="spacingAndGlyphs"
      >
        OnCall
      </text>
      <text
        x={298}
        y={476}
        fontSize={86}
        fontWeight={700}
        fill={BLUE}
        textLength={132}
        lengthAdjust="spacingAndGlyphs"
      >
        Hub
      </text>
      <line
        x1={30}
        y1={494}
        x2={410}
        y2={494}
        stroke="#B9BEC6"
        strokeWidth={2}
      />
      <text
        x={29}
        y={532}
        fontSize={33}
        fontWeight={500}
        fill="#2B3646"
        textLength={361}
        lengthAdjust="spacingAndGlyphs"
      >
        Right People. Right Time.
      </text>
    </svg>
  );
}

/* What a sale leaves behind on paper: a stamp that landed crooked, and wax with a thumb in it. */
import { cn } from "@bisel/react";
import { useId } from "react";

import { chance, numberOf } from "./chance.js";

/** The same lot is always stamped the same way: it was only stamped once. */
export const crooked = (lot: string) => {
  const { within } = chance(numberOf(lot) + 17);
  return { angle: -within(5, 15), x: within(-0.05, 0.05), y: within(-0.06, 0.06), worn: Math.floor(within(0, 90)) };
};

/* Where the ink didn't take. Dealt once, for all of them. */
const { within } = chance(41);
const bare = Array.from({ length: 34 }, () => [within(4, 216), within(4, 92), within(0.6, 2.6), within(0.5, 1.8)].map((value) => Math.round(value * 10) / 10));
const streaks = Array.from({ length: 7 }, () => [within(0, 200), within(4, 92), within(14, 50), within(0.5, 1.4)].map((value) => Math.round(value * 10) / 10));

/** What went to somebody else is printed in lines. What's yours is a block of ink, with the word left out of it. */
export function Stamp({ lot, word = "Sold", yours = false, className }: { lot: string; word?: string; yours?: boolean; className?: string }) {
  const { angle, worn } = crooked(lot);
  const name = useId();
  const [size, down] = word.length > 4 ? [62, 69] : [72, 72];
  const written = (ink: string) => (
    <>
      <rect x="10.5" y="10.5" width="199" height="75" rx="2" fill="none" stroke={ink} strokeWidth={yours ? 2.4 : 1.6} />
      <text x="110" y={down} textAnchor="middle" fontSize={size} fontWeight="800" letterSpacing="-1" fill={ink}>{word}</text>
    </>
  );
  return (
    <svg viewBox="-6 -6 232 108" aria-hidden className={cn("gavel-stamp", className)} style={{ rotate: `${angle}deg` }}>
      <mask id={name}>
        <rect x="-6" y="-6" width="232" height="108" fill="#fff" />
        <g transform={`rotate(${worn} 110 48) translate(${worn / 9} 0)`}>
          {bare.map(([cx, cy, rx, ry], index) => <ellipse key={index} cx={cx} cy={cy} rx={rx} ry={ry} fill="#000" />)}
          {streaks.map(([x, y, width, height], index) => <rect key={index} x={x} y={y} width={width} height={height} rx={height / 2} fill="#000" opacity=".7" />)}
        </g>
        {yours && written("#000")}
      </mask>
      <g mask={`url(#${name})`}>
        <path d={`M6 0H214Q220 0 220 6V90Q220 96 214 96H6Q0 96 0 90V6Q0 0 6 0Z${yours ? "" : "M10 6Q6 6 6 10V86Q6 90 10 90H210Q214 90 214 86V10Q214 6 210 6Z"}`} fill="currentColor" fillRule="evenodd" />
        {!yours && written("currentColor")}
      </g>
    </svg>
  );
}

/** Wax. `pressed` from 0 to 1: how far the seal has gone in. */
export function Wax({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 80 80" aria-hidden className={cn("gavel-wax", className)}>
      <path d="M39 5C52 2 60 10 66 17C75 25 78 34 74 45C73 56 68 64 58 70C48 78 38 76 29 73C17 71 9 63 7 52C2 42 5 31 12 22C18 11 28 7 39 5Z" fill="var(--g-wine-3)" />
      <path d="M41 6C53 4 60 11 65 18C73 26 76 34 72 44C71 54 66 61 57 67C49 73 39 72 31 69C20 67 13 60 11 50C7 41 9 32 16 24C21 14 31 8 41 6Z" fill="var(--g-wine-2)" />
      <path d="M50 8C60 12 71 24 73 34C74 30 72 25 66 18C61 11 56 8 50 8Z" fill="var(--g-wine-0)" />
      <circle cx="40" cy="39" r="23" fill="var(--g-wine-3)" />
      <circle cx="39" cy="40.5" r="21.5" fill="var(--g-wine-2)" />
      {/* The house's hammer, the wrong way round, as on every seal. */}
      <g transform="rotate(-38 40 40)"><rect x="28" y="28" width="24" height="12" rx="2" fill="var(--g-wine-3)" /><rect x="38" y="38" width="4.5" height="18" rx="2" fill="var(--g-wine-3)" /><path d="M29 40.6H52" stroke="var(--g-wine-1)" strokeWidth="1.4" /></g>
    </svg>
  );
}

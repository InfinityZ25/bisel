import { useId } from "react";

import { rockets, type Rocket } from "./rockets.js";

/* The three rockets, side on, as they're drawn outside the window: the same lines, in svg. Metres, upwards. */

const NOSE = [0.24, 0.2, 0.27];
export const SPLIT = [0.6, 0.62, 0.58];

/** Half as wide as it is at that height. */
function girth({ height, width }: Rocket, kind: number, y: number) {
  const k = y / height;
  const from = 1 - NOSE[kind];
  const ease = (low: number, high: number) => {
    const share = Math.min(1, Math.max(0, (k - low) / (high - low)));
    return share * share * (3 - 2 * share);
  };
  let half = width / 2;
  if (kind === 1) half *= 1 + 0.22 * ease(from - 0.08, from - 0.05);
  if (kind === 2) half *= 1.16 - 0.16 * ease(0, 0.09);
  if (k > from) half *= Math.sqrt(Math.max(0, 1 - Math.max(0, ((k - from) / NOSE[kind] - 0.28) / 0.72) ** (kind ? 2.1 : 1.9)));
  return half;
}
const outline = (rocket: Rocket, kind: number, from: number, to: number) => {
  // Closer together towards the nose, which is round.
  const steps = Array.from({ length: 49 }, (_, index) => from + (to - from) * Math.sin((index / 48) * (Math.PI / 2)));
  const side = (sign: number) => steps.map((y) => `${(sign * girth(rocket, kind, y)).toFixed(3)} ${(-y).toFixed(3)}`);
  return `M${side(-1).join("L")}L${side(1).reverse().join("L")}Z`;
};

/** Standing on its engines, `metre` pixels to the metre. Drawn with the page's own inks: enamel by day, and lit from one side by night. */
export function RocketDrawing({ rocket, metre, className }: { rocket: Rocket; metre: number; className?: string }) {
  const id = useId();
  const kind = rockets.indexOf(rocket);
  const { height, width } = rocket;
  const half = width / 2;
  const bells = [3, 2, 4][kind];
  const each = (width * 0.9) / bells;
  const wide = width * (kind === 1 ? 1.4 : 2.5);
  const split = height * SPLIT[kind];
  const stripe = height * [0.7, 0.735, 0.62][kind];
  const feet = Array.from({ length: bells }, (_, index) => {
    const x = -half * 0.9 + each * (index + 0.5);
    return `M${x - each * 0.2} 0L${x - each * 0.44} ${width * 0.3}H${x + each * 0.44}L${x + each * 0.2} 0Z`;
  });
  if (kind !== 1) feet.push(...[-1, 1].map((side) => `M${side * half * 0.9} ${-width * (kind ? 1.15 : 1.6)}L${side * half * (kind ? 1.75 : 2.1)} ${width * 0.05}H${side * half * 0.9}Z`));
  return (
    <svg aria-hidden viewBox={`${-wide / 2} ${-height - 0.2} ${wide} ${height + 0.2 + width * 0.34}`} width={wide * metre} height={(height + 0.2 + width * 0.34) * metre} className={className}>
      <defs>
        <linearGradient id={`${id}round`} gradientUnits="userSpaceOnUse" x1={-half * 1.2} x2={half * 1.2}>
          {[[0, 0.16], [0.24, 0], [0.55, 0.16], [0.85, 0.52], [1, 0.42]].map(([offset, opacity]) => <stop key={offset} offset={offset} className="[stop-color:black]" stopOpacity={opacity} />)}
        </linearGradient>
        <clipPath id={`${id}all`}><path d={outline(rocket, kind, 0, height)} /></clipPath>
        <clipPath id={`${id}every`}><path d={outline(rocket, kind, 0, height)} /><path d={feet.join("")} /></clipPath>
      </defs>
      <path d={feet.join("")} className="fill-[var(--metal)]" />
      <g clipPath={`url(#${id}all)`}>
        <rect x={-width} y={-height - 1} width={width * 2} height={height + 1} className="fill-[var(--enamel)]" />
        <rect x={-width} y={-split - width * 0.27} width={width * 2} height={width * 0.55} className="fill-[var(--metal)]" />
        <rect x={-width} y={-stripe - height * [0.028, 0.012, 0.02][kind]} width={width * 2} height={height * [0.056, 0.024, 0.04][kind]} className="fill-[var(--stripe)]" />
        {kind === 1 && <rect x={-half * 0.2} y={-height * 0.2} width={width} height={height * 0.18} className="fill-[var(--metal)]" />}
        {kind === 2 && [0, 1].map((row) => [0, 1].map((column) => <rect key={`${row}${column}`} x={-half * 1.2 + (column * 2 + row) * half * 0.62} y={-height * 0.09 * (row + 1)} width={half * 0.62} height={height * 0.09} className="fill-[var(--metal)]" />))}
        <rect x={-width} y={-height - 1} width={width * 2} height={height + 1} fill={`url(#${id}round)`} />
      </g>
      <rect x={-width * 2} y={-height - 1} width={width * 4} height={height + 1 + width} opacity="0" clipPath={`url(#${id}every)`} data-gloom="" />
    </svg>
  );
}

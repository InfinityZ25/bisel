/*
 * A coast cut out of paper, in layers, by day and by night. Nothing here is a
 * place. The ridges are worked out from a number, so they're the same on the
 * server and in the browser.
 */
import type { ReactNode } from "react";

export const range = (count: number) => Array.from({ length: count }, (_, at) => at);
export const round = (value: number) => Math.round(value * 10) / 10;
/** The same number for the same seed, always. From 0 to 1. */
export const chance = (seed: number) => {
  const value = Math.sin(seed * 127.1 + 11.7) * 43758.5453;
  return value - Math.floor(value);
};
const WIDE = 1600;
const TALL = 900;

/** How high the land is at `x`: a few sizes of hill over one another. */
const height = (x: number, seed: number, high: number, rough: number) => {
  let sum = 0;
  let share = 1;
  let size = 420;
  for (let octave = 0; octave < 5; octave++) {
    const at = x / size + seed * 7.3 + octave * 19;
    const cell = Math.floor(at);
    const part = at - cell;
    const smooth = octave < 2 ? part * part * (3 - 2 * part) : part;
    sum += (chance(cell + seed * 53 + octave * 101) * (1 - smooth) + chance(cell + 1 + seed * 53 + octave * 101) * smooth) * share;
    share *= rough;
    size /= 2.3;
  }
  return sum * high * (1 - rough) * 1.1;
};
type Land = { seed: number; base: number; high: number; rough: number };
export const top = (x: number, { seed, base, high, rough }: Land) => base - height(x, seed, high, rough);
export const ridge = (land: Land, step = 16) => `M-20 ${TALL + 80}${range(WIDE / step + 4).map((at) => `L${at * step - 20} ${round(top(at * step - 20, land))}`).join("")}V${TALL + 80}Z`;

export const Layer = ({ children, up = 0 }: { children: ReactNode; up?: number }) => <svg viewBox={`0 ${up} ${WIDE} ${TALL}`} preserveAspectRatio="xMidYMax slice" className="block size-full overflow-visible" aria-hidden>{children}</svg>;

/** A pine, its foot at `x`, `y`. */
export const pine = (x: number, y: number, size: number, seed = 0) => {
  const tiers = 5;
  const lean = (chance(seed + 3) - 0.5) * size * 0.04;
  const right: string[] = [];
  const left: string[] = [];
  for (let tier = 0; tier < tiers; tier++) {
    const from = y - size + (size * 0.84 * (tier + 1)) / tiers;
    const wide = size * (0.055 + 0.043 * (tier + 1)) * (0.9 + chance(seed + tier) * 0.25);
    right.push(`L${round(x + wide)} ${round(from + size * 0.035)}L${round(x + wide * 0.42)} ${round(from)}`);
    left.unshift(`L${round(x - wide * 0.42)} ${round(from)}L${round(x - wide)} ${round(from + size * 0.035)}`);
  }
  return `M${round(x + lean)} ${round(y - size)}${right.join("")}L${round(x + size * 0.018)} ${round(y - size * 0.16)}V${round(y + 6)}H${round(x - size * 0.018)}V${round(y - size * 0.16)}${left.join("")}Z`;
};

export const day = (light: string, dark: string) => `light-dark(oklch(${light}), oklch(${dark}))`;

export function Sky({ id }: { id: string }) {
  return (
    <Layer>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0" style={{ stopColor: day("0.84 0.055 222", "0.17 0.03 245") }} /><stop offset="0.42" style={{ stopColor: day("0.93 0.035 95", "0.27 0.045 225") }} /><stop offset="0.68" style={{ stopColor: day("0.9 0.075 66", "0.42 0.06 205") }} /></linearGradient></defs>
      <path d="M-200 -200H1800V1100H-200z" fill={`url(#${id})`} />
      <g style={{ fill: "light-dark(transparent, oklch(0.95 0.02 90))" }}>{range(70).map((at) => <circle key={at} cx={round(chance(at + 400) * 1700 - 50)} cy={round(chance(at + 900) ** 1.3 * 470)} r={round(0.8 + chance(at + 77) ** 3 * 2.4)} opacity={round(0.35 + chance(at + 9) * 0.6)} />)}</g>
      <circle cx="1010" cy="336" r="150" style={{ fill: day("0.96 0.07 88 / 0.45", "0.9 0.03 95 / 0.05") }} />
      <circle cx="1010" cy="336" r="104" style={{ fill: day("0.97 0.075 88 / 0.6", "0.9 0.03 95 / 0.07") }} />
      <circle cx="1010" cy="336" r="64" style={{ fill: day("0.985 0.05 92", "0.94 0.03 95") }} />
    </Layer>
  );
}

const cloud = (x: number, y: number, wide: number) => {
  const h = wide * 0.09;
  return `M${x} ${y}a${h} ${h} 0 0 1 ${h} ${-h}h${wide * 0.16}a${h * 1.25} ${h * 1.25} 0 0 1 ${h * 2.3} ${-h * 0.6}h${wide * 0.2}a${h} ${h} 0 0 1 ${h} ${h * 1.6}h${wide * 0.2}a${h * 0.6} ${h * 0.6} 0 0 1 0 ${h * 1.2}H${x + h}a${h} ${h} 0 0 1 ${-h} ${-h * 1.2}z`;
};
export const Clouds = () => <Layer><path d={cloud(290, 200, 300) + cloud(1040, 396, 250) + cloud(790, 150, 170) + cloud(1390, 230, 260) + cloud(-60, 380, 240)} style={{ fill: day("0.985 0.012 85", "0.36 0.04 225") }} /></Layer>;

const far: Land = { seed: 3, base: 610, high: 330, rough: 0.52 };
export function Mountains() {
  return (
    <Layer up={26}>
      <path d={ridge(far)} style={{ fill: day("0.76 0.052 222", "0.36 0.045 225") }} />
    </Layer>
  );
}

const middle: Land = { seed: 11, base: 640, high: 210, rough: 0.5 };
export function Hills() {
  return (
    <Layer up={26}>
      <path d={ridge(middle)} style={{ fill: day("0.64 0.065 205", "0.3 0.042 222") }} />
    </Layer>
  );
}

const headland: Land = { seed: 27, base: 0, high: 60, rough: 0.45 };
/** Where the land goes down to the sea, from the right. */
const cape = (x: number) => {
  const in_ = Math.max(0, Math.min(1, (x - 900) / 520));
  return 672 - in_ ** 0.7 * 128 - (in_ ? height(x, headland.seed, headland.high, headland.rough) * in_ : 0);
};
const House = ({ x, y, wide, high, wall, lit }: { x: number; y: number; wide: number; high: number; wall: string; lit: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d={`M0 0V${-high}L${wide / 2} ${-high - wide * 0.42}L${wide} ${-high}V0z`} style={{ fill: wall }} />
    <path d={`M-4 ${-high + 1}L${wide / 2} ${-high - wide * 0.5}L${wide + 4} ${-high + 1}L${wide + 4} ${-high + 8}L${wide / 2} ${-high - wide * 0.5 + 9}L-4 ${-high + 8}z`} style={{ fill: day("0.52 0.12 38", "0.22 0.04 40") }} />
    {range(2).map((at) => <rect key={at} x={wide * (0.2 + at * 0.38)} y={-high * 0.66} width={wide * 0.22} height={high * 0.34} style={{ fill: lit & (1 << at) ? day("0.45 0.05 230", "0.86 0.13 82") : day("0.45 0.05 230", "0.17 0.03 230") }} />)}
  </g>
);
export function Headland() {
  const points = range(48).map((at) => 900 + at * 16);
  return (
    <Layer up={26}>
      <path d="M1284 470L-200 250V390z" style={{ fill: "light-dark(transparent, oklch(0.93 0.09 95 / 0.09))" }} />
      <path d={`M880 690${points.map((x) => `L${x} ${round(cape(x))}`).join("")}V690z`} style={{ fill: day("0.53 0.078 178", "0.235 0.038 210") }} />
      <path d={range(26).map((at) => { const x = 1330 + at * 12 + chance(at) * 8; return pine(x, cape(x) + 5, 44 + chance(at + 60) * 34, at); }).join("")} style={{ fill: day("0.45 0.075 172", "0.2 0.035 205") }} />
      {/* The lighthouse. */}
      <g transform="translate(1284 0)">
        <path d="M-17 556L-11 474H11L17 556z" style={{ fill: day("0.97 0.012 85", "0.6 0.025 220") }} />
        <path d="M-15.6 536L-13.8 512H13.8L15.6 536zM-12.2 491L-11 474H11L12.2 491z" style={{ fill: day("0.6 0.17 32", "0.4 0.1 30") }} />
        <path d="M-15 474h30v-4h-30zM-9 470V456H9v14z" style={{ fill: day("0.4 0.03 230", "0.9 0.13 88") }} /><path d="M-11 456Q0 438 11 456z" style={{ fill: day("0.5 0.13 32", "0.3 0.07 30") }} />
      </g>
      <House x={1030} y={640} wide={34} high={26} wall={day("0.95 0.02 85", "0.36 0.03 220")} lit={1} />
      <House x={1078} y={628} wide={40} high={32} wall={day("0.86 0.08 75", "0.33 0.035 60")} lit={3} />
      <House x={1132} y={620} wide={30} high={24} wall={day("0.93 0.03 30", "0.35 0.03 30")} lit={0} />
      <House x={1172} y={606} wide={36} high={30} wall={day("0.95 0.02 85", "0.36 0.03 220")} lit={2} />
    </Layer>
  );
}

export function Sea() {
  return (
    <Layer up={26}>
      <path d="M-60 664H1700V1000H-60z" style={{ fill: day("0.72 0.07 208", "0.29 0.045 218") }} />
      <path d="M-60 706q50 -9 100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0t100 0V1000H-60z" style={{ fill: day("0.66 0.078 210", "0.255 0.042 220") }} />
      {/* The light on the water, under the sun. */}
      <g style={{ fill: day("0.97 0.06 88 / 0.85", "0.93 0.04 95 / 0.4") }}>{range(9).map((at) => { const wide = 150 - at * 6 + chance(at + 5) * 60 - (at % 2) * 50; return <rect key={at} x={round(1010 - wide / 2 + (chance(at + 31) - 0.5) * 50)} y={671 + at * 11} width={round(wide)} height={round(2.4 + at * 0.28)} rx="2" />; })}</g>
    </Layer>
  );
}

export function Boat() {
  return (
    <Layer up={26}>
      <g transform="translate(690 728) scale(0.95)">
        <path d="M-4 -118L-4 -14L-62 -14Q-22 -58 -4 -118z" style={{ fill: day("0.98 0.012 85", "0.72 0.03 90") }} />
        <path d="M4 -98Q34 -50 42 -14H4z" style={{ fill: day("0.68 0.17 38", "0.5 0.12 38") }} />
        <path d="M-2 -124h4V-4h-4z" style={{ fill: day("0.36 0.04 50", "0.2 0.02 50") }} />
        <path d="M-74 -6H66Q56 20 40 24H-46Q-66 16 -74 -6z" style={{ fill: day("0.36 0.055 235", "0.15 0.02 235") }} />
        <path d="M-74 -6H66l-3 7H-71z" style={{ fill: day("0.95 0.02 85", "0.55 0.02 90") }} />
        <path d="M-96 26q14 -6 28 0t28 0t28 0t28 0t28 0t28 0v6H-96z" style={{ fill: day("0.8 0.05 205", "0.33 0.04 220") }} />
      </g>
    </Layer>
  );
}

const shore = (x: number) => 738 - Math.abs(x - 820) ** 1.7 / 1100 - height(x, 41, 22, 0.5);
/** Nearest of all: the shore, and the pines that stand at each side of the view. */
export function Shore() {
  const pines = [[-10, 480], [70, 400], [150, 320], [222, 230], [300, 170], [1330, 180], [1400, 270], [1476, 350], [1560, 450], [1630, 390]] as const;
  return (
    <Layer>
      <path d={`M-80 1100${range(112).map((at) => `L${at * 16 - 80} ${round(shore(at * 16 - 80))}`).join("")}V1100z${pines.map(([x, size], at) => pine(x, shore(x) + 14, size, at + 20)).join("")}`} style={{ fill: day("0.3 0.05 195", "0.15 0.024 215") }} />
    </Layer>
  );
}

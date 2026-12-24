/* A camp among larches, in autumn, and after dark. Cut from the same paper as the coast. */
import { chance, day, Layer, pine, range, ridge, round, top } from "./coast.js";

export function Dusk({ id }: { id: string }) {
  return (
    <Layer>
      <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0.1" style={{ stopColor: day("0.9 0.035 200", "0.17 0.035 250") }} /><stop offset="0.62" style={{ stopColor: day("0.95 0.05 82", "0.42 0.055 55") }} /></linearGradient></defs>
      <path d="M-200 -200H1800V1100H-200z" fill={`url(#${id})`} />
      <circle cx="520" cy="290" r="78" style={{ fill: day("0.985 0.045 88", "0.88 0.06 75") }} />
      <g style={{ fill: "light-dark(transparent, oklch(0.95 0.03 80))" }}>{range(44).map((at) => <circle key={at} cx={round(chance(at + 210) * 1700 - 50)} cy={round(chance(at + 330) * 330)} r={round(1 + chance(at + 71) ** 3 * 2.4)} opacity={round(0.35 + chance(at + 19) * 0.6)} />)}</g>
    </Layer>
  );
}

export const Peaks = () => (
  <Layer up={44}>
    <path d={ridge({ seed: 5, base: 600, high: 470, rough: 0.5 })} style={{ fill: day("0.8 0.045 60", "0.35 0.035 245") }} />
    <path d={ridge({ seed: 9, base: 640, high: 250, rough: 0.5 })} style={{ fill: day("0.72 0.07 58", "0.3 0.036 240") }} />
  </Layer>
);

const wood = { seed: 14, base: 690, high: 90, rough: 0.5 };
/** A line of larches along the hill. */
export const Larches = () => (
  <Layer up={44}>
    <path d={ridge(wood) + range(58).map((at) => { const x = at * 29 - 20 + chance(at) * 14; return pine(x, top(x, wood) + 12, 120 + chance(at + 40) * 120, at + 90); }).join("")} style={{ fill: day("0.68 0.125 66", "0.25 0.034 225") }} />
    <path d={range(20).map((at) => { const x = at * 86 + chance(at + 7) * 50 - 30; return pine(x, top(x, wood) + 30, 90 + chance(at + 44) * 90, at + 200); }).join("")} style={{ fill: day("0.58 0.125 50", "0.21 0.03 222") }} />
  </Layer>
);

const meadow = { seed: 22, base: 762, high: 46, rough: 0.4 };
export const Tent = () => (
  <Layer up={44}>
    <path d={ridge(meadow)} style={{ fill: day("0.52 0.085 95", "0.2 0.026 190") }} />
    <g transform="translate(800 752)">
      <ellipse cx="0" cy="6" rx="250" ry="34" style={{ fill: day("0.44 0.08 95", "0.4 0.075 75") }} />
      <path d="M-22 -196L-190 4L24 12z" style={{ fill: day("0.57 0.17 34", "0.5 0.13 45") }} />
      <path d="M-22 -196L24 12L176 -2z" style={{ fill: day("0.68 0.175 40", "0.66 0.15 55") }} />
      <path d="M-20 -150L24 12L92 6z" style={{ fill: day("0.3 0.05 45", "0.92 0.11 85") }} />
      <path d="M-20 -150L24 12L38 11Q28 -70 -20 -150z" style={{ fill: day("0.9 0.055 75", "0.79 0.13 72") }} />
      <path d="M-22 -200L-236 26M-22 -200L222 20" style={{ stroke: day("0.95 0.02 85", "0.7 0.05 70") }} strokeWidth="2.4" fill="none" />
    </g>
    {/* A fire, and what's sat on beside it. */}
    <g transform="translate(1075 776)">
      <ellipse cx="0" cy="4" rx="96" ry="15" style={{ fill: day("0.44 0.08 95", "0.4 0.09 55") }} />
      <path d="M0 -78Q34 -40 26 -14Q20 4 0 4T-26 -14Q-30 -34 -10 -46Q-4 -56 0 -78z" style={{ fill: day("0.72 0.18 48", "0.76 0.17 52") }} />
      <path d="M2 -44Q18 -24 13 -9Q9 3 0 3T-13 -9Q-14 -22 -2 -28Q1 -34 2 -44z" style={{ fill: "oklch(0.92 0.13 92)" }} />
      <path d="M-40 6L34 -8M-34 -8L40 6" style={{ stroke: day("0.36 0.05 50", "0.24 0.03 50") }} strokeWidth="11" strokeLinecap="round" />
    </g>
    <path d={pine(420, 770, 330, 301) + pine(500, 790, 220, 307) + pine(1330, 776, 300, 311)} style={{ fill: day("0.4 0.075 130", "0.155 0.022 200") }} />
  </Layer>
);

/** A frond that starts at `x`, `y` and bends over to `toX`, `toY`. */
const frond = (x: number, y: number, toX: number, toY: number, wide: number) => {
  const [midX, midY] = [x + (toX - x) * 0.16, toY - (y - toY) * 0.08];
  const at = (part: number) => [(1 - part) ** 2 * x + 2 * (1 - part) * part * midX + part ** 2 * toX, (1 - part) ** 2 * y + 2 * (1 - part) * part * midY + part ** 2 * toY];
  const leaves = range(30).flatMap((index) => {
    const part = 0.14 + (index / 30) * 0.86;
    const [px, py] = at(part);
    const [nx, ny] = at(Math.min(1.001, part + 0.01));
    const along = Math.atan2(ny - py, nx - px);
    const size = wide * Math.sin(Math.min(1, (1 - part) * 1.5 + 0.12) * 1.45);
    return [1, -1].map((side) => {
      const turn = along + side * 1.12;
      const tip = [px + Math.cos(turn) * size, py + Math.sin(turn) * size];
      const bulge = (away: number) => `${round(px + Math.cos(turn + away) * size * 0.55)} ${round(py + Math.sin(turn + away) * size * 0.55)}`;
      return `M${round(px)} ${round(py)}Q${bulge(0.26)} ${round(tip[0])} ${round(tip[1])}Q${bulge(-0.26)} ${round(px)} ${round(py)}z`;
    });
  });
  return { stem: `M${x} ${y}Q${round(midX)} ${round(midY)} ${toX} ${toY}`, leaves: leaves.join("") };
};
const FERNS = [frond(40, 960, 520, 560, 92), frond(-20, 960, 250, 380, 88), frond(120, 980, 640, 770, 78), frond(1580, 960, 1060, 590, 92), frond(1640, 960, 1400, 400, 90), frond(1500, 980, 980, 800, 74)];
export const Ferns = () => (
  <Layer>
    <path d={FERNS.map(({ leaves }) => leaves).join("")} style={{ fill: day("0.4 0.085 138", "0.135 0.02 190") }} />
    <path d={FERNS.map(({ stem }) => stem).join("")} fill="none" strokeWidth="6" strokeLinecap="round" style={{ stroke: day("0.4 0.085 138", "0.135 0.02 190") }} />
  </Layer>
);

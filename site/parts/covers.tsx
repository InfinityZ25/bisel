/*
 * Eleven records that don't exist, for the shelf. Each cover is an idea and a
 * few colours, drawn in a square.
 */
import type { ReactNode } from "react";

export type Record_ = { id: string; title: string; by: string; year: number; cover: ReactNode };

const Sleeve = ({ children, back }: { children: ReactNode; back: string }) => (
  <svg direction="ltr" viewBox="0 0 200 200" className="block size-full" aria-hidden><path d="M0 0h200v200H0z" fill={back} />{children}</svg>
);
const words = { fontFamily: "var(--bisel-font)", fontWeight: 650 };
const range = (count: number) => Array.from({ length: count }, (_, at) => at);
const round = (value: number) => Math.round(value * 10) / 10;

export const records: Record_[] = [
  {
    id: "low-tide", title: "Low Tide", by: "Salt Choir", year: 2019,
    cover: (
      <Sleeve back="oklch(0.9 0.06 70)">
        <circle cx="100" cy="98" r="58" fill="oklch(0.66 0.19 38)" />
        {range(9).map((at) => <rect key={at} y={round(98 + at * 11.6)} width="200" height={round(2 + at * 1.2)} fill="oklch(0.9 0.06 70)" />)}
        <text x="14" y="28" fontSize="15" fill="oklch(0.35 0.08 38)" style={words}>Low Tide</text>
      </Sleeve>
    ),
  },
  {
    id: "nineteen-doors", title: "Nineteen Doors", by: "Ottoline Rook", year: 2022,
    cover: (
      <Sleeve back="oklch(0.95 0.012 90)">
        {range(16).map((at) => {
          const [x, y] = [(at % 4) * 50, Math.floor(at / 4) * 50];
          const turn = [0, 90, 180, 270][(at * 7 + 3 * Math.floor(at / 4)) % 4];
          const fill = ["oklch(0.3 0.06 260)", "oklch(0.62 0.19 30)", "oklch(0.78 0.14 82)", "oklch(0.58 0.09 180)"][(at * 5 + Math.floor(at / 4)) % 4];
          return <g key={at} transform={`translate(${x} ${y}) rotate(${turn} 25 25)`}><path d="M0 0H50A50 50 0 0 1 0 50z" fill={fill} /></g>;
        })}
      </Sleeve>
    ),
  },
  {
    id: "slow-weather", title: "Slow Weather", by: "Vela Norte", year: 2016,
    cover: (
      <Sleeve back="oklch(0.27 0.05 262)">
        {range(15).map((at) => <path key={at} d={`M0 ${round(34 + at * 11)}q25 ${round(-22 + at * 2.4)} 50 0t50 0t50 0t50 0`} fill="none" stroke={`oklch(${round((0.55 + at * 0.025) * 100) / 100} 0.11 ${215 - at * 4})`} strokeWidth="4.4" />)}
        <text x="186" y="24" fontSize="11" textAnchor="end" fill="oklch(0.86 0.06 200)" style={words}>Vela Norte</text>
      </Sleeve>
    ),
  },
  {
    id: "tin-orchard", title: "Tin Orchard", by: "The Ledgermen", year: 2008,
    cover: (
      <Sleeve back="oklch(0.62 0.13 148)">
        {range(25).map((at) => {
          const bad = at === 17;
          return <g key={at} transform={`translate(${24 + (at % 5) * 38} ${26 + Math.floor(at / 5) * 38})`}><circle r="13.5" fill={bad ? "oklch(0.64 0.21 28)" : "oklch(0.92 0.09 112)"} /><path d="M0 -13q1 -6 6 -7" stroke="oklch(0.33 0.07 150)" strokeWidth="2.4" fill="none" /></g>;
        })}
      </Sleeve>
    ),
  },
  {
    id: "brass-meridian", title: "Brass Meridian", by: "Brass Meridian", year: 2024,
    cover: (
      <Sleeve back="oklch(0.2 0.015 60)">
        {range(13).map((at) => <circle key={at} cx="100" cy={round(176 - at * 6)} r={round(150 - at * 11.4)} fill="none" stroke={`oklch(${round((0.55 + at * 0.028) * 100) / 100} 0.12 ${70 + at})`} strokeWidth="2.6" />)}
        <circle cx="100" cy="100" r="9" fill="oklch(0.92 0.1 88)" />
      </Sleeve>
    ),
  },
  {
    id: "small-thunder", title: "Small Thunder", by: "Ines and the Falks", year: 2021,
    cover: (
      <Sleeve back="oklch(0.85 0.16 95)">
        <path d="M126 -4L48 108h44L66 206L160 78h-46L150 -4z" fill="oklch(0.2 0.02 280)" />
        <text x="14" y="186" fontSize="12" fill="oklch(0.2 0.02 280)" style={words}>Small</text><text x="186" y="186" fontSize="12" textAnchor="end" fill="oklch(0.2 0.02 280)" style={words}>Thunder</text>
      </Sleeve>
    ),
  },
  {
    id: "paper-admirals", title: "Paper Admirals", by: "Paper Admirals", year: 2013,
    cover: (
      <Sleeve back="oklch(0.55 0.11 235)">
        <path d="M0 132h200v68H0z" fill="oklch(0.38 0.09 245)" />
        <path d="M30 118h140l-26 40H56z" fill="oklch(0.95 0.015 90)" /><path d="M100 42l44 76H56z" fill="oklch(0.89 0.02 90)" /><path d="M100 42v76H56z" fill="oklch(0.98 0.01 90)" /><path d="M30 118h70l-44 40z" fill="oklch(0.84 0.025 90)" />
      </Sleeve>
    ),
  },
  {
    id: "low-cloud-society", title: "Second Floor", by: "Low Cloud Society", year: 2018,
    cover: (
      <Sleeve back="oklch(0.86 0.045 20)">
        {range(6).map((row) => range(5).map((column) => {
          const lit = (row * 5 + column * 3) % 7 === 1;
          return <rect key={`${row}${column}`} x={22 + column * 34} y={14 + row * 31} width="20" height="24" fill={lit ? "oklch(0.88 0.14 90)" : "oklch(0.42 0.07 15)"} />;
        }))}
      </Sleeve>
    ),
  },
  {
    id: "moth-lantern", title: "Moth & Lantern", by: "Moth & Lantern", year: 2010,
    cover: (
      <Sleeve back="oklch(0.24 0.045 310)">
        <circle cx="100" cy="104" r="74" fill="oklch(0.5 0.13 45)" /><circle cx="100" cy="104" r="52" fill="oklch(0.68 0.16 58)" /><circle cx="100" cy="104" r="30" fill="oklch(0.9 0.12 90)" />
        <path d="M100 92C70 60 40 66 30 78c10 26 40 34 70 26C130 112 160 104 170 78C160 66 130 60 100 92z" fill="oklch(0.2 0.03 310)" /><path d="M96 88h8l-2 44h-4z" fill="oklch(0.2 0.03 310)" />
      </Sleeve>
    ),
  },
  {
    id: "long-division", title: "Long Division", by: "Tomás Vidal Quartet", year: 1998,
    cover: (
      <Sleeve back="oklch(0.94 0.02 80)">
        {range(10).map((at) => <rect key={at} x={round(14 + at * 17.6)} y={round(180 - (20 + ((at * 37) % 130)))} width="11" height={20 + ((at * 37) % 130)} fill={at === 3 ? "oklch(0.6 0.2 28)" : "oklch(0.25 0.02 60)"} />)}
        <path d="M14 188h172" stroke="oklch(0.25 0.02 60)" strokeWidth="2.5" />
      </Sleeve>
    ),
  },
  {
    id: "night-bus", title: "Night Bus", by: "Marrow & Pine", year: 2020,
    cover: (
      <Sleeve back="oklch(0.29 0.055 200)">
        {range(7).map((at) => <path key={at} d={`M${-40 + at * 40} 200L${20 + at * 40} 0h22L${2 + at * 40} 200z`} fill={["oklch(0.7 0.16 45)", "oklch(0.82 0.13 85)", "oklch(0.6 0.12 200)", "oklch(0.42 0.08 200)"][at % 4]} />)}
        <circle cx="152" cy="46" r="20" fill="oklch(0.95 0.04 95)" />
      </Sleeve>
    ),
  },
];

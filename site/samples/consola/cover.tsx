import type { CSSProperties, ReactNode } from "react";

import css from "./cover.css?inline";
import type { Game } from "./games.js";

/** One piece of a relief: its shade, the light on its upper edge, and itself. Every drawing here is made of these. */
function Cut({ d, step = 0, className = "con-slab", at }: { d: string; /** How far back: further is darker, and a little further round the wheel. */ step?: number; className?: string; at?: string }) {
  return (
    <g transform={at}>
      <path d={d} transform="translate(0 3)" className="con-cast" />
      <path d={d} className="con-lit" />
      <path d={d} transform="translate(0 1.3)" style={{ "--step": step } as CSSProperties} className={className} />
    </g>
  );
}
const disc = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${-r * 2} 0Z`;
const plank = (x: number, y: number, width: number, height: number, r = 6) => `M${x + r} ${y}h${width - r * 2}a${r} ${r} 0 0 1 ${r} ${r}v${height - r * 2}a${r} ${r} 0 0 1 ${-r} ${r}h${r * 2 - width}a${r} ${r} 0 0 1 ${-r} ${-r}v${r * 2 - height}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
const CARD = plank(-34, -98, 68, 98, 8);

/** What's on the label of each until somebody has taken its picture: the one thing it's about, cut out of card. */
const scenes: Record<string, () => ReactNode> = {
  volta: () => (
    <>
      <Cut d={disc(158, 58, 31)} step={-2} className="con-hot" />
      <Cut d="M0 92Q58 58 128 88T240 78V180H0Z" step={3} />
      <Cut d="M0 112Q92 88 240 110V180H0Z" step={6} />
      <Cut d="M103 106H137L214 180H26Z" className="con-ink" />
      <path d="M118.5 113h3l.8 8h-4.6ZM117 129h6l1.6 13h-9.2ZM113.6 152h12.8l3.6 28h-20Z" className="con-white" />
      <Cut at="translate(150 124)" d="M-22 7Q-20-13-12-14H12Q20-13 22 7 29 9 29 18V30Q29 34 25 34H-25Q-29 34-29 30V18Q-29 9-22 7Z" step={-1} />
      <path d="M134 129q2-11 6-11.5h20q4 .5 6 11.5Z" className="con-ink" />
      <path d="M125 143h13v5h-13ZM162 143h13v5h-13Z" className="con-red" />
    </>
  ),
  forge: () => (
    <>
      <Cut d={plank(-10, 84, 260, 12, 6)} className="con-steel" />
      {[[30, 24, 25, 132, 2], [57, 24, 25, 132, 0], [84, 44, 21, 92, 4], [107, 62, 15, 56, 7]].map(([x, y, w, h, step], index) => <Cut key={x} d={plank(x, y, w, h, 8)} step={step} className={index === 1 ? "con-hot" : undefined} />)}
      <Cut d={plank(124, 76, 11, 28, 4)} className="con-steel" />
      {[[212, 24, 25, 132, 2], [189, 44, 21, 92, 4]].map(([x, y, w, h, step]) => <Cut key={x} d={plank(x, y, w, h, 8)} step={step} />)}
    </>
  ),
  cumulus: () => (
    <>
      <Cut d={disc(164, 58, 34)} step={-2} className="con-hot" />
      <Cut d="M58 124a27 27 0 0 1-4-53.5 40 40 0 0 1 75-15 33 33 0 0 1 55 19 25 25 0 0 1 4 49.5Z" className="con-white" />
      <Cut d="M130 150a21 21 0 0 1 0-42 31 31 0 0 1 58-7 25 25 0 0 1 24 49Z" step={2} />
      <path d="M62 138l-7 20M86 138l-10 28M110 138l-7 20M150 163l-5 14M176 163l-5 14" className="con-shine-line" />
    </>
  ),
  gavel: () => (
    <>
      <Cut d={plank(34, 142, 128, 22, 9)} step={7} />
      <Cut d={plank(48, 128, 100, 16, 7)} step={4} />
      <g transform="translate(112 74) rotate(-24)">
        <Cut d={plank(14, -7, 142, 14, 7)} step={5} />
        <Cut d={plank(-30, -46, 48, 92, 9)} />
        <Cut d={plank(-34, -34, 56, 11, 4)} className="con-hot" />
        <Cut d={plank(-34, 23, 56, 11, 4)} className="con-hot" />
      </g>
    </>
  ),
  nocturne: () => (
    <>
      <path d="M44 20H196L240 180H0Z" className="con-beamed" />
      <Cut d={plank(42, 18, 156, 82, 7)} className="con-hot" />
      <path d="M42 84Q84 58 122 78T198 70V93a7 7 0 0 1-7 7H49a7 7 0 0 1-7-7Z" className="con-ink" />
      <path d={disc(156, 44, 11)} className="con-white" />
      {[-8, 34, 76, 118, 160, 202].map((x) => <Cut key={x} d={`M${x} 146V128a18 18 0 0 1 36 0v18Z`} step={4} />)}
      <Cut d={disc(120, 124, 12)} className="con-ink" />
      {[-34, 16, 66, 116, 166, 216].map((x) => <Cut key={x} d={`M${x} 190V160a22 22 0 0 1 44 0v30Z`} step={9} />)}
    </>
  ),
  apogee: () => (
    <>
      {[[48, 34], [96, 22], [206, 122], [30, 84], [214, 26], [132, 120]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.9" className="con-white" />)}
      <Cut d={disc(48, 356, 216)} step={7} />
      <Cut d="M26 180C52 128 98 88 150 70L158 86C120 106 92 134 76 180Z" className="con-hot" />
      <g transform="translate(168 62) rotate(56)">
        <Cut d="M-13 8L-27 30V36L-10 28ZM13 8L27 30V36L10 28Z" step={6} />
        <Cut d="M0-46C13-32 16-12 15 8L12 28H-12L-15 8C-16-12-13-32 0-46Z" className="con-white" />
        <Cut d={disc(0, -8, 6.5)} step={5} />
      </g>
    </>
  ),
  embers: () => (
    <>
      <Cut at="translate(120 182) rotate(-25)" d={CARD} step={8} />
      <Cut at="translate(120 182) rotate(25)" d={CARD} step={8} />
      <Cut at="translate(120 172)" d={plank(-41, -118, 82, 118, 9)} className="con-white" />
      <Cut at="translate(120 118)" d="M-2-56C6-38 28-24 26 4 25 22 13 32 0 32S-26 21-26 3C-26-9-19-15-15-26-9-20-8-14-8-8 0-20 1-38-2-56Z" step={3} />
      <Cut at="translate(120 118)" d="M1-14C5-4 14 2 13 14 12 23 6 28 0 28S-13 22-12 13C-12 5-7 3-6-4-3-2-2 0-1 2 2-4 2-9 1-14Z" className="con-hot" />
    </>
  ),
  overhang: Slabs,
  hairpin: () => (
    <g transform="translate(8 -1) rotate(-15 120 90) scale(0.94)">
      <Cut d="M-60-70H116C196-70 238 10 238 90S196 246 116 246H-60Z" step={-1} />
      <path d="M-60 40H112a50 50 0 0 1 0 100H-60" className="con-kerb" />
      <path d="M-60 40H112a50 50 0 0 1 0 100H-60" className="con-kerb con-red-half" />
      <path d="M-60 40H112a50 50 0 0 1 0 100H-60" className="con-tar" />
      <path d="M-60 40H112a50 50 0 0 1 48 36" className="con-dashes" />
      <g transform="translate(90 139) rotate(-8) scale(1.26)">
        <path d="M-27-15V15M26-14V14" className="con-arms" />
        {[[-36, -21, 18, 10], [-36, 11, 18, 10]].map(([x, y, w, h]) => <Cut key={y} d={plank(x, y, w, h, 3)} className="con-ink" />)}
        {[-15.5, 15.5].map((y) => <Cut key={y} at={`translate(26 ${y}) rotate(-14)`} d={plank(-7.5, -4.5, 15, 9, 3)} className="con-ink" />)}
        <Cut d={plank(38, -18, 9, 36, 3)} className="con-white" />
        <Cut d="M46 0Q45 3.6 36 4.4L14 7 8 13H-16Q-22 13-25 8L-40 4.5V-4.5L-25-8Q-22-13-16-13H8L14-7 36-4.4Q45-3.6 46 0Z" className="con-hot" />
        <Cut d={plank(-47, -14, 10, 28, 3)} className="con-white" />
        <path d="M16 0Q15 5 6 5.4H-6V-5.4H6Q15-5 16 0Z" className="con-ink" />
        <Cut d={disc(1, -0.6, 4.6)} className="con-white" />
      </g>
    </g>
  ),
  plectrum: () => (
    <>
      <Cut d="M92-6H148L222 186H18Z" step={5} />
      <path d="M96-6H144L210 186H30Z" className="con-ink" />
      <path d="M88.5 14.5h63M80.3 38h79.4M69.5 69h101M55.5 109h129M37.5 161h165" className="con-fret" />
      <path d="M105-6 57 186M115-6 98 186M125-6 142 186M135-6 183 186" className="con-wire" />
      <Cut at="translate(124 88) rotate(-13)" d="M-46-26C-46-39-38-45-26-45H26C38-45 46-39 46-26 46 2 20 42 7 47Q0 50-7 47C-20 42-46 2-46-26Z" className="con-hot" />
      <path d="M-34-33Q-31-37.5-24-37.5H24Q31-37.5 34-33" transform="translate(124 89) rotate(-13)" className="con-shine-line" />
    </>
  ),
  spinet: () => (
    <>
      <Cut d="M48-8H192V120H48Z" step={-4} />
      {[[66, 20, 26], [86, 52, 18], [106, 6, 34], [106, 76, 18], [146, 32, 30], [166, 74, 22]].map(([x, y, tall]) => <path key={`${x} ${y}`} d={plank(x - 6, y, 12, tall, 6)} className="con-ink" />)}
      <path d={plank(120, 58, 12, 40, 6)} className="con-hot" />
      <Cut d={plank(-10, 100, 260, 100, 10)} step={1} />
      {Array.from({ length: 11 }, (_, index) => <path key={index} d={`M${index * 22.8 - 5} 114h21.4v${index === 5 ? 60 : 56}q0 4-4 4h-13.4q-4 0-4-4z`} className={index === 5 ? "con-hot" : "con-white"} />)}
      {[0, 1, 3, 4, 5, 7, 8, 10].map((index) => <path key={index} d={`M${index * 22.8 + 10.5} 114h13.2v32q0 3-3 3h-7.2q-3 0-3-3z`} className="con-ink" />)}
    </>
  ),
  ribbon: () => (
    <>
      <Cut d={plank(6, 62, 228, 30, 7)} className="con-ink" />
      <Cut d={plank(-8, 68, 20, 18, 5)} className="con-steel" />
      <Cut d={plank(228, 68, 20, 18, 5)} className="con-steel" />
      <Cut d={plank(44, -12, 152, 106, 5)} className="con-white" />
      <path d="M62 16h86M62 34h112M62 52h34" className="con-typed" />
      <path d={plank(100, 43, 15, 18, 4)} className="con-hot" />
      <Cut d="M52 84H188C214 84 226 100 232 124L250 190H-10L8 124C14 100 26 84 52 84Z" />
      <path d="M70 84H170A54 44 0 0 1 70 84Z" className="con-ink" />
      <path d="M84 92l12 10M98 90l9 20M120 90v24M142 90l-9 20M156 92l-12 10" className="con-shine-line" />
      <path d="M58 98 104 88h32l46 10" className="con-inked" />
      {[42, 198].map((x) => <Cut key={x} d={disc(x, 108, 14)} step={4} />)}
      {[[52, 134, 6], [40, 158, 7]].flatMap(([from, y, count], row) => Array.from({ length: count }, (_, index) => <Cut key={`${row} ${index}`} d={disc(from + index * 27, y, 10.5)} className={row === 1 && index === 4 ? "con-hot" : "con-white"} />))}
    </>
  ),
  wrap: Bubbles,
};

/** One that nobody has drawn yet has the first letter of its name, as large as it goes. */
const Letter = ({ name }: { name: string }) => <>{[["con-cast", 6], ["con-lit", 0], ["con-slab", 2.4]].map(([className, down]) => <text key={className} x="120" y={176 + Number(down)} textAnchor="middle" style={{ "--step": 1 } as CSSProperties} className={`${className} con-letter`}>{[...name][0]}</text>)}</>;

export function Cover({ game }: { game: Game }) {
  const Scene = scenes[game.slug];
  return (
    <>
      {/* Kept once, for all of the shelf. */}
      <style href="con-cover" precedence="default">{css}</style>
      <svg viewBox="0 0 240 180" preserveAspectRatio="xMidYMid slice" className="con-picture con-cover">
        <rect width="240" height="180" className="con-paper" />
        {Scene ? <Scene /> : <Letter name={game.name} />}
      </svg>
    </>
  );
}

/** Slabs on slabs, seen from the front, each a little off. */
function Slabs() {
  const slabs = [[120, 150], [120, 150], [126, 138], [126, 138], [118, 122], [122, 114], [122, 114]];
  return (
    <>
      {slabs.map(([x, width], index) => (
        <g key={index} transform={`translate(${x - width / 2} ${160 - index * 21})`}>
          <rect y="1.5" width={width} height="21" rx="5" className="con-cast" />
          <rect width={width} height="19.5" rx="5" style={{ "--step": index } as React.CSSProperties} className="con-slab" />
          <rect x="4" y="1.2" width={width - 8} height="1.6" rx="0.8" className="con-shine" />
        </g>
      ))}
      <g transform="translate(166 13) rotate(4)"><rect width="114" height="19.5" rx="5" style={{ "--step": 7 } as React.CSSProperties} className="con-slab" /><rect x="4" y="1.2" width="106" height="1.6" rx="0.8" className="con-shine" /></g>
    </>
  );
}

function Bubbles() {
  const popped = new Set([3, 8, 9, 14, 21]);
  return (
    <>
      {Array.from({ length: 35 }, (_, index) => {
        const [x, y] = [(index % 7) * 37 + (Math.floor(index / 7) % 2) * 18.5 - 1, Math.floor(index / 7) * 33 + 24];
        return popped.has(index) ? (
          <g key={index}><circle cx={x} cy={y} r="14" className="con-popped" /><path d={`M${x - 7} ${y - 3}q5 4 3 9M${x + 1} ${y - 7}q-1 7 7 9`} className="con-crease" /></g>
        ) : (
          <g key={index}><circle cx={x} cy={y + 1.5} r="14.5" className="con-cast" /><circle cx={x} cy={y} r="14.5" style={{ "--step": 3 } as React.CSSProperties} className="con-slab" /><path d={`M${x - 8} ${y - 4}a9.5 9.5 0 0 1 9-5.4`} className="con-shine-line" /></g>
        );
      })}
    </>
  );
}

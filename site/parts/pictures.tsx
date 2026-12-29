/*
 * Pictures for the examples: a workshop, what it makes, and what it makes it
 * from. Drawn, so they weigh nothing and stay sharp. Each fills its box and
 * keeps its subject near the middle, so it can be cropped square, wide or tall.
 * With an aria-label it's a picture; without one, decoration.
 */
import { useId, type ComponentProps, type ReactNode } from "react";

import { cn } from "@bisel/react";

export type PictureProps = Omit<ComponentProps<"svg">, "children" | "viewBox">;

const c = {
  cream: "oklch(0.94 0.024 85)",
  linen: "oklch(0.88 0.032 80)",
  sand: "oklch(0.8 0.052 76)",
  ochre: "oklch(0.78 0.115 78)",
  maple: "oklch(0.82 0.066 74)",
  oak: "oklch(0.71 0.083 66)",
  teak: "oklch(0.6 0.09 56)",
  walnut: "oklch(0.44 0.062 48)",
  bark: "oklch(0.33 0.042 46)",
  ink: "oklch(0.25 0.022 60)",
  clay: "oklch(0.68 0.108 42)",
  rust: "oklch(0.55 0.125 36)",
  blush: "oklch(0.83 0.055 45)",
  sage: "oklch(0.75 0.042 150)",
  moss: "oklch(0.55 0.055 145)",
  pine: "oklch(0.38 0.045 165)",
  mist: "oklch(0.86 0.026 220)",
  sea: "oklch(0.64 0.062 225)",
  dusk: "oklch(0.4 0.05 245)",
  night: "oklch(0.3 0.04 250)",
  steel: "oklch(0.72 0.012 240)",
  iron: "oklch(0.42 0.012 250)",
};

function Scene({ className, children, ...props }: PictureProps & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice" role={props["aria-label"] ? "img" : undefined} aria-hidden={props["aria-label"] ? undefined : true} className={cn("block size-full", className)} {...props}>
      {children}
    </svg>
  );
}

/** From one colour to another, straight down unless told otherwise. */
const Fade = ({ id, from, to, x = 0, y = 1, clear = false }: { id: string; from: string; to: string; x?: number; y?: number; clear?: boolean }) => (
  <linearGradient id={id} x1="0" y1="0" x2={x} y2={y}><stop stopColor={from} /><stop offset="1" stopColor={to} stopOpacity={clear ? 0 : 1} /></linearGradient>
);

/** A lit lamp on a sideboard, late in the evening. */
export function LampPicture(props: PictureProps) {
  const id = useId();
  return (
    <Scene {...props}>
      <defs>
        <Fade id={`${id}wall`} from={c.night} to={c.dusk} />
        <radialGradient id={`${id}glow`} cx="0.5" cy="0.5" r="0.5"><stop stopColor="oklch(0.86 0.11 80)" stopOpacity="0.62" /><stop offset="0.45" stopColor="oklch(0.78 0.1 70)" stopOpacity="0.22" /><stop offset="1" stopColor="oklch(0.7 0.08 60)" stopOpacity="0" /></radialGradient>
        <Fade id={`${id}cone`} from="oklch(0.93 0.09 88 / 0.75)" to="oklch(0.9 0.09 85)" clear />
        <Fade id={`${id}shade`} from="oklch(0.84 0.12 76)" to="oklch(0.94 0.085 90)" />
        <Fade id={`${id}top`} from="oklch(0.66 0.1 58)" to={c.walnut} />
      </defs>
      <path fill={`url(#${id}wall)`} d="M0 0h800v600H0z" />
      <circle cx="400" cy="250" r="330" fill={`url(#${id}glow)`} />
      <g>
        <rect x="560" y="96" width="132" height="172" rx="3" fill={c.walnut} />
        <rect x="570" y="106" width="112" height="152" fill="oklch(0.8 0.045 78)" />
        <path d="M570 214q34-40 62-18t50-22v84H570z" fill={c.moss} />
        <circle cx="646" cy="146" r="17" fill={c.clay} />
      </g>
      <path d="M296 262h208l86 190H210z" fill={`url(#${id}cone)`} />
      <path d="M0 448h800v152H0z" fill={`url(#${id}top)`} />
      <path d="M0 448h800v9H0z" fill="oklch(0.76 0.105 66)" />
      <ellipse cx="400" cy="452" rx="196" ry="10" fill="oklch(0.95 0.08 88)" opacity="0.5" />
      <g stroke="oklch(0.33 0.045 46)" strokeWidth="3" fill="none"><path d="M0 478h800M196 478v122M604 478v122" /></g>
      <g fill="oklch(0.86 0.09 82)"><circle cx="178" cy="536" r="6" /><circle cx="586" cy="536" r="6" /><circle cx="622" cy="536" r="6" /></g>
      <path d="M394 262h12v172h-12z" fill="oklch(0.68 0.09 74)" />
      <path d="M346 448c0-13 22-20 54-20s54 7 54 20z" fill="oklch(0.62 0.09 70)" />
      <path d="M346 126h108l50 136q-104 14-208 0z" fill={`url(#${id}shade)`} />
      <path d="M346 126h108l3 9H343z" fill="oklch(0.74 0.12 70)" />
      <g>
        <rect x="150" y="426" width="112" height="22" rx="3" fill={c.rust} /><rect x="158" y="431" width="98" height="12" fill={c.linen} />
        <rect x="162" y="406" width="94" height="20" rx="3" fill={c.sage} /><rect x="168" y="411" width="82" height="10" fill={c.cream} />
        <path d="M188 406c-9-9-12-29-6-40h42c6 11 3 31-6 40z" fill={c.clay} /><path d="M182 366h42l2-7h-46z" fill={c.blush} />
      </g>
      <path d="M552 448c-15-26-17-58-3-78 4-6 5-12 3-20h36c-2 8-1 14 3 20 14 20 12 52-3 78z" fill={c.sea} />
      <g stroke="oklch(0.62 0.055 150)" strokeWidth="4" fill="none" strokeLinecap="round"><path d="M566 352q-6-46-34-74M572 352q4-56 30-82M570 352q-2-36 2-60" /></g>
    </Scene>
  );
}

/** A spindle-back chair with the afternoon on the wall behind it. */
export function ChairPicture(props: PictureProps) {
  const id = useId();
  return (
    <Scene {...props}>
      <defs><Fade id={`${id}wall`} from="oklch(0.73 0.098 46)" to="oklch(0.67 0.108 42)" x={1} /><Fade id={`${id}floor`} from="oklch(0.52 0.088 40)" to="oklch(0.44 0.075 40)" /><Fade id={`${id}seat`} from={c.maple} to={c.oak} /></defs>
      <path fill={`url(#${id}wall)`} d="M0 0h800v600H0z" />
      <g fill="oklch(0.87 0.072 62)" opacity="0.6"><path d="M150 40h118l66 190H216zM290 40h118l66 190H356zM222 246h118l66 190H288zM362 246h118l66 190H428z" /></g>
      <path d="M0 468h800v132H0z" fill={`url(#${id}floor)`} />
      <path d="M0 460h800v8H0z" fill="oklch(0.8 0.075 52)" />
      <path d="M300 556h230l130 22H410z" fill="oklch(0.3 0.055 40)" opacity="0.4" />
      <g fill="none" strokeLinecap="round">
        <g stroke={c.teak} strokeWidth="11"><path d="M330 384 312 552M470 384l18 168" /></g>
        <g stroke={c.oak} strokeWidth="13"><path d="M300 384l-26 184M500 384l26 184" /></g>
        <path d="M290 474h220M319 512h162" stroke={c.teak} strokeWidth="8" />
        <g stroke={c.oak} strokeWidth="7"><path d="M340 358 334 176M370 358l-4-196M400 358V158M430 358l4-196M460 358l6-182" /></g>
        <g stroke={c.maple} strokeWidth="13"><path d="M306 360 290 176M494 360l16-184" /></g>
      </g>
      <path d="M272 172c0-28 58-46 128-46s128 18 128 46c0 11-8 17-19 14-30-9-66-13-109-13s-79 4-109 13c-11 3-19-3-19-14z" fill={c.maple} />
      <path d="M272 172c0-28 58-46 128-46s128 18 128 46c-14-19-62-31-128-31s-114 12-128 31z" fill="oklch(0.89 0.055 78)" />
      <path d="M272 366c0-14 12-20 30-22 60-6 136-6 196 0 18 2 30 8 30 22 0 18-16 26-36 28-56 5-128 5-184 0-20-2-36-10-36-28z" fill={`url(#${id}seat)`} />
      <path d="M276 360c8-10 18-14 28-15 58-6 134-6 192 0 10 1 20 5 28 15-60-8-188-8-248 0z" fill="oklch(0.89 0.055 78)" />
    </Scene>
  );
}

/** A dining table, a bowl of oranges and a branch in a jug. */
export function TablePicture(props: PictureProps) {
  const id = useId();
  const leaf = (x: number, y: number, turn: number) => <path key={`${x}-${y}`} d="M0 0c10-16 28-19 42-12-9 15-26 20-42 12z" transform={`translate(${x} ${y}) rotate(${turn})`} />;
  return (
    <Scene {...props}>
      <defs><Fade id={`${id}wall`} from="oklch(0.81 0.034 148)" to="oklch(0.74 0.044 150)" x={0.6} /><Fade id={`${id}top`} from={c.oak} to={c.teak} /><Fade id={`${id}lamp`} from="oklch(0.62 0.125 38)" to={c.rust} x={1} y={0.3} /></defs>
      <path fill={`url(#${id}wall)`} d="M0 0h800v600H0z" />
      <path d="M0 500h800v100H0z" fill="oklch(0.62 0.042 140)" /><path d="M0 492h800v8H0z" fill="oklch(0.87 0.026 140)" />
      <circle cx="400" cy="262" r="176" fill="oklch(0.87 0.034 120)" opacity="0.55" />
      <g transform="translate(86 -14)"><path d="M399 -20h3v98h-3z" fill={c.ink} /><path d="M306 150c4-46 42-74 95-74s91 28 95 74z" fill={`url(#${id}lamp)`} /><path d="M306 150h190v7H306z" fill="oklch(0.92 0.075 85)" /></g>
      <ellipse cx="400" cy="562" rx="262" ry="15" fill="oklch(0.36 0.035 145)" opacity="0.35" />
      <g><path d="M226 386h32l-38 176h-14zM574 386h-32l38 176h14z" fill={c.teak} /><path d="M262 386h18l-14 150h-10zM538 386h-18l14 150h10z" fill={c.walnut} /></g>
      <path d="M206 388h388v18q-194 16-388 0z" fill={c.walnut} />
      <path d="M146 362h508c8 0 12 5 12 13s-6 15-16 15H150c-10 0-16-7-16-15s4-13 12-13z" fill={`url(#${id}top)`} />
      <path d="M146 362h508c5 0 8 2 10 5H136c2-3 5-5 10-5z" fill="oklch(0.86 0.06 74)" />
      <g><circle cx="462" cy="296" r="22" fill="oklch(0.74 0.14 62)" /><circle cx="500" cy="290" r="23" fill="oklch(0.78 0.14 68)" /><circle cx="534" cy="299" r="21" fill="oklch(0.71 0.145 58)" /></g>
      <path d="M426 304h146c-2 32-24 52-52 55v3h-42v-3c-28-3-50-23-52-55z" fill={c.cream} /><path d="M426 304h146l-1 8H427z" fill="oklch(0.98 0.012 85)" />
      <path d="M262 362c-20-24-22-56-8-78 6-10 7-18 6-32h56c-1 14 0 22 6 32 14 22 12 54-8 78z" fill={c.dusk} /><path d="M318 272c26-4 32 38 4 48" fill="none" stroke={c.dusk} strokeWidth="9" /><path d="M260 252h56v7h-56z" fill={c.sea} />
      <g stroke={c.bark} strokeWidth="4" fill="none" strokeLinecap="round"><path d="M284 254C276 200 250 170 212 140M290 254c2-50 14-86 40-112M286 254c-2-30-4-60 2-92" /></g>
      <g fill={c.pine}>{[leaf(262, 194, -20), leaf(240, 166, -150), leaf(214, 142, -130), leaf(276, 226, 190), leaf(292, 210, -30), leaf(304, 184, -160), leaf(314, 164, -20), leaf(330, 142, -60), leaf(287, 176, -150), leaf(288, 164, -70)]}</g>
    </Scene>
  );
}

const spines = [c.rust, c.linen, c.dusk, c.ochre, c.pine, c.clay, c.cream, c.sea, c.walnut, c.sage];
const heights = [96, 84, 104, 78, 92, 100, 72, 88, 98, 82];
/** Books standing on a shelf, from one side to the other. */
function Books({ x, y, count, from }: { x: number; y: number; count: number; from: number }) {
  let at = x;
  return Array.from({ length: count }, (_, index) => {
    const pick = (index * 3 + from) % 10;
    const wide = 16 + ((index * 7 + from * 5) % 12);
    const tall = heights[(index + from) % 10];
    const left = at;
    at += wide + 1.5;
    return (
      <g key={index}>
        <rect x={left} y={y - tall} width={wide} height={tall} rx="2" fill={spines[pick]} />
        <path d={`M${left + 3} ${y - tall + 12}h${wide - 6}M${left + 3} ${y - 14}h${wide - 6}`} stroke={pick === 1 || pick === 6 || pick === 3 ? c.walnut : c.linen} strokeWidth="2.5" opacity="0.7" />
      </g>
    );
  });
}

/** A bookcase, full. */
export function ShelvesPicture(props: PictureProps) {
  const id = useId();
  return (
    <Scene {...props}>
      <defs><Fade id={`${id}wood`} from="oklch(0.77 0.076 70)" to="oklch(0.69 0.084 64)" /><Fade id={`${id}back`} from="oklch(0.47 0.06 50)" to="oklch(0.54 0.068 54)" /></defs>
      <path fill={`url(#${id}wood)`} d="M0 0h800v600H0z" />
      {[0, 1, 2, 3].map((row) => [0, 1, 2].map((bay) => <g key={`${row}-${bay}`}><rect x={-46 + bay * 306} y={-14 + row * 158} width="290" height="142" fill={`url(#${id}back)`} /><rect x={-46 + bay * 306} y={-14 + row * 158} width="290" height="12" fill={c.bark} opacity="0.35" /></g>))}
      {[0, 1, 2, 3].map((row) => <path key={row} d={`M0 ${128 + row * 158}h800v3H0z`} fill="oklch(0.88 0.055 76)" />)}
      <Books x={266} y={286} count={6} from={2} />
      <g><path d="M448 286c-22-20-24-50-12-68 5-8 6-14 5-24h40c-1 10 0 16 5 24 12 18 10 48-12 68z" fill={c.cream} /><path d="M441 194h40v7h-40z" fill={c.linen} /><path d="M430 236q30 9 62 0" stroke={c.clay} strokeWidth="5" fill="none" /></g>
      <Books x={-34} y={286} count={9} from={6} />
      <g><path d="M600 286v-44h72v44z" fill={c.clay} /><path d="M594 236h84v12h-84z" fill="oklch(0.74 0.1 46)" /><g fill="none" stroke={c.sage} strokeWidth="7" strokeLinecap="round"><path d="M634 238c-4-30-24-52-44-56M638 238c0-34 10-60 30-72M640 238c10-20 30-32 50-32" /></g><path d="M612 240c-20 6-28 30-22 60s-10 44-6 70M664 240c16 10 14 40 20 58" fill="none" stroke={c.moss} strokeWidth="6" strokeLinecap="round" /></g>
      <Books x={266} y={128} count={5} from={7} />
      <g transform="rotate(-9 400 128)"><rect x="388" y="36" width="20" height="92" rx="2" fill={c.ochre} /></g>
      <g><rect x="440" y="102" width="98" height="26" rx="3" fill={c.dusk} /><rect x="448" y="80" width="82" height="22" rx="3" fill={c.linen} /><circle cx="489" cy="58" r="22" fill={c.rust} /></g>
      <Books x={-30} y={128} count={7} from={3} /><Books x={584} y={128} count={8} from={1} />
      <g><rect x="272" y="372" width="112" height="72" rx="4" fill="oklch(0.8 0.05 78)" /><path d="M272 390h112" stroke={c.teak} strokeWidth="3" /><rect x="314" y="400" width="28" height="12" rx="6" fill={c.walnut} /></g>
      <Books x={400} y={444} count={6} from={5} />
      <g><circle cx="150" cy="394" r="50" fill={c.sea} /><path d="M112 362c18 4 24 20 44 16s22 18 40 14M104 408c24-6 34 12 54 8" stroke={c.linen} strokeWidth="7" fill="none" strokeLinecap="round" /></g><Books x={-34} y={444} count={5} from={0} />
      <Books x={640} y={444} count={6} from={8} />
      <Books x={266} y={602} count={8} from={4} /><Books x={-34} y={602} count={10} from={9} /><Books x={574} y={602} count={9} from={2} />
      <g><path d="M494 602v-70h52v70z" fill={c.sage} /><path d="M490 526h60v10h-60z" fill={c.moss} /></g>
    </Scene>
  );
}

/** The bench under the window, with the tools where they belong. */
export function WorkshopPicture(props: PictureProps) {
  const id = useId();
  return (
    <Scene {...props}>
      <defs><Fade id={`${id}wall`} from="oklch(0.9 0.026 88)" to="oklch(0.83 0.036 82)" /><Fade id={`${id}sky`} from={c.mist} to="oklch(0.94 0.024 95)" /><Fade id={`${id}bench`} from="oklch(0.76 0.08 68)" to={c.teak} /></defs>
      <path fill={`url(#${id}wall)`} d="M0 0h800v600H0z" />
      <g>
        <rect x="54" y="34" width="248" height="250" rx="4" fill={c.walnut} /><rect x="68" y="48" width="220" height="222" fill={`url(#${id}sky)`} />
        <path d="M68 218q50-42 104-18t116-30v100H68z" fill={c.sage} /><path d="M68 244q70-26 124-8t96-14v48H68z" fill={c.moss} />
        <path d="M174 48h9v222h-9zM68 154h220v9H68z" fill={c.walnut} /><path d="M42 284h272v14H42z" fill={c.teak} />
      </g>
      <path d="M364 62h390v12H364z" fill={c.oak} /><path d="M364 74h390v5H364z" fill={c.bark} opacity="0.25" />
      <g>
        <path d="M394 74v24" stroke={c.iron} strokeWidth="4" /><path d="M386 116c0-16 34-22 44-8l6 30c2 12-8 20-20 18l-20-2c-8-1-12-8-10-16zM400 124c-2 10 14 14 18 6s-14-18-18-6z" fill={c.teak} fillRule="evenodd" />
        <path d="M428 104l4 48 116 78 8-10z" fill={c.steel} /><path d="M432 152l116 78" stroke={c.iron} strokeWidth="4" strokeDasharray="4 3" />
      </g>
      <g><path d="M592 78h12v132h-12z" fill={c.maple} /><path d="M566 92h64c5 0 8 3 8 8v28c0 5-3 8-8 8h-64c-5 0-8-3-8-8v-28c0-5 3-8 8-8z" fill={c.teak} /></g>
      {[660, 688, 716].map((x, index) => <g key={x}><path d={`M${x} 74h14v${44 + index * 5}q-7 6-14 0z`} fill={[c.rust, c.ochre, c.dusk][index]} /><path d={`M${x + 3} ${120 + index * 5}h8v${66 - index * 9}l-8 8z`} fill={c.steel} /></g>)}
      <g fill={`url(#${id}bench)`}><path d="M0 400h800v44H0z" /></g><path d="M0 400h800v7H0z" fill="oklch(0.86 0.062 74)" />
      <path d="M0 444h800v156H0z" fill="oklch(0.42 0.055 50)" /><path d="M0 444h800v12H0z" fill={c.ink} opacity="0.35" />
      <g><path d="M60 444h50v156H60zM690 444h50v156h-50z" fill={c.teak} /><path d="M110 540h580v24H110z" fill={c.walnut} /><rect x="250" y="484" width="150" height="56" rx="3" fill={c.oak} /><rect x="268" y="506" width="112" height="8" rx="4" fill={c.walnut} /><rect x="430" y="500" width="190" height="14" fill={c.maple} /><rect x="444" y="514" width="190" height="13" fill={c.oak} /><rect x="426" y="527" width="190" height="13" fill={c.sand} /></g>
      <g><path d="M118 408h92v88h-92z" fill={c.oak} /><path d="M118 408h92v8h-92z" fill={c.maple} /><path d="M158 440h12v74h-12z" fill={c.steel} /><path d="M128 508h72" stroke={c.iron} strokeWidth="9" strokeLinecap="round" /><circle cx="164" cy="508" r="11" fill={c.iron} /></g>
      <g><path d="M286 372h330v28H286z" fill={c.maple} /><path d="M286 372h330v6H286z" fill="oklch(0.9 0.045 80)" /><path d="M300 390h150M480 387h120M340 383h90" stroke={c.oak} strokeWidth="2.5" strokeLinecap="round" /></g>
      <g><path d="M384 344c2-20 22-22 34-14l18 14h96c8 0 12 4 12 12v16H372v-16c0-8 4-12 12-12z" fill={c.teak} /><path d="M458 344l18-38h12l-8 38z" fill={c.steel} /><path d="M506 344c-4-18 2-28 14-28s18 10 14 28z" fill={c.walnut} /><path d="M372 364h172v8H372z" fill={c.iron} /></g>
      <g fill="none" stroke="oklch(0.88 0.06 78)" strokeWidth="7" strokeLinecap="round"><path d="M642 396c-22 0-24-30-2-30s18 24 4 22M684 398c-16-2-16-22 0-22s13 17 3 15" /></g>
      <g><path d="M716 400v-52h46v52z" fill={c.sea} /><path d="M712 342h54v9h-54z" fill={c.dusk} /><path d="M728 342l-8-50M742 342l3-62M752 342l12-44" stroke={c.oak} strokeWidth="6" strokeLinecap="round" /></g>
    </Scene>
  );
}

const KNOT = { x: 452, y: 286 };
/** A smooth line across, from what's at each place on the way. In whole steps from one to the next it's a sixth of the letters of a line through points. */
function across(at: (x: number) => number) {
  const slope = (x: number) => (at(x + 1) - at(x - 1)) / 2;
  let y = Math.round(at(-20));
  let path = `M-20 ${y}c20 ${Math.round(slope(-20) * 20)} `;
  for (let x = 40; x <= 820; x += 60) {
    const down = Math.round(at(x)) - y;
    path += `${x === 40 ? "" : "s"}40 ${Math.round(down - slope(x) * 20)} 60 ${down}`;
    y += down;
  }
  return path;
}

/** Lines that run along the board and part around the knot. */
const grain = Array.from({ length: 58 }, (_, index) => {
  const off = (index - 28.5) * 13.5;
  const side = Math.sign(off);
  const far = Math.abs(off);
  const path = across((x) => {
    const near = Math.exp(-(((x - KNOT.x) / (150 + far * 0.34)) ** 2));
    const wave = Math.sin(x / 190 + index * 0.13) * 9 + Math.sin(x / 83 + index * 0.4) * 2.2;
    return KNOT.y + side * (far + near * 92 * Math.exp(-far / 170)) + wave * (1 - near * 0.8);
  });
  return { path, width: 1.4 + ((index * 7) % 5) * 0.9, strong: 0.2 + ((index * 5) % 7) * 0.06 };
});

/** Oak, close enough to see the knot. */
export function GrainPicture(props: PictureProps) {
  const id = useId();
  return (
    <Scene {...props}>
      <defs>
        <linearGradient id={`${id}wood`} x1="0" y1="0" x2="0.25" y2="1"><stop stopColor="oklch(0.79 0.08 70)" /><stop offset="0.45" stopColor="oklch(0.73 0.09 64)" /><stop offset="0.7" stopColor="oklch(0.77 0.084 68)" /><stop offset="1" stopColor="oklch(0.68 0.092 60)" /></linearGradient>
        <radialGradient id={`${id}knot`}><stop stopColor="oklch(0.36 0.06 42)" /><stop offset="0.6" stopColor="oklch(0.47 0.08 48)" /><stop offset="1" stopColor="oklch(0.6 0.09 54)" stopOpacity="0" /></radialGradient>
        <Fade id={`${id}light`} from="oklch(1 0 0 / 0.22)" to="oklch(1 0 0)" x={0.7} clear />
      </defs>
      <path fill={`url(#${id}wood)`} d="M0 0h800v600H0z" />
      <g fill="none" stroke="oklch(0.5 0.085 50)" strokeLinejoin="round">{grain.map((line) => <path key={line.path} d={line.path} strokeWidth={line.width} opacity={line.strong} />)}</g>
      <ellipse cx={KNOT.x} cy={KNOT.y} rx="122" ry="84" fill={`url(#${id}knot)`} />
      <g fill="none" stroke="oklch(0.34 0.055 42)">{[1, 0.82, 0.66, 0.51, 0.37, 0.24, 0.12].map((size, index) => <ellipse key={size} cx={KNOT.x + index * 2} cy={KNOT.y - index} rx={94 * size} ry={64 * size} strokeWidth={1.6 + (index % 3) * 1.1} opacity={0.35 + index * 0.08} transform={`rotate(${-4 + index * 3} ${KNOT.x} ${KNOT.y})`} />)}</g>
      <ellipse cx={KNOT.x + 13} cy={KNOT.y - 6} rx="7" ry="4.5" fill={c.ink} />
      <path d="M0 0h800v600H0z" fill={`url(#${id}light)`} />
    </Scene>
  );
}

/** Dovetails: walnut into maple. */
export function DovetailPicture(props: PictureProps) {
  const id = useId();
  const tails = [-1, 0, 1, 2, 3, 4].map((index) => 20 + index * 150);
  const joint = tails.map((y) => `L372 ${y}L524 ${y - 24}V${y + 98}L372 ${y + 74}`).join("");
  return (
    <Scene {...props}>
      <defs>
        <Fade id={`${id}maple`} from="oklch(0.87 0.058 78)" to="oklch(0.8 0.07 72)" x={1} /><Fade id={`${id}walnut`} from="oklch(0.41 0.058 46)" to="oklch(0.49 0.068 50)" x={1} y={0.2} />
        <clipPath id={`${id}left`}><path d={`M-10 -200${joint}L372 800H-10z`} /></clipPath>
      </defs>
      <g transform="rotate(-12 400 300) translate(-40 -10) scale(1.1)">
        <path d="M-200 -200h1200v1000H-200z" fill={`url(#${id}maple)`} />
        <g fill="none" stroke="oklch(0.68 0.082 64)" strokeLinecap="round" opacity="0.55">{Array.from({ length: 21 }, (_, index) => <path key={index} d={`M${392 + index * 25} -200q${index % 2 ? 14 : -9} 250 ${index % 3 ? 4 : -7} 500t0 500`} strokeWidth={1.5 + (index % 4)} />)}</g>
        <path d={`M-200 -200H372${joint}L372 800H-200z`} fill={c.ink} opacity="0.32" transform="translate(5 7)" />
        <path d={`M-200 -200H372${joint}L372 800H-200z`} fill={`url(#${id}walnut)`} />
        <g clipPath={`url(#${id}left)`} fill="none" stroke="oklch(0.31 0.045 44)" opacity="0.6">{Array.from({ length: 44 }, (_, index) => <path key={index} d={`M-200 ${-170 + index * 22}q180 ${index % 2 ? 12 : -10} 380 ${index % 3 ? 2 : 8}t400 0`} strokeWidth={1.4 + (index % 4) * 0.9} />)}</g>
        <path d={`M372 -200${joint}L372 800`} fill="none" stroke="oklch(0.62 0.07 56)" strokeWidth="2" />
        <path d="M368 -200v1000" stroke="oklch(0.62 0.07 56)" strokeWidth="1.5" opacity="0.5" />
      </g>
    </Scene>
  );
}

/** A hand plane taking a long shaving. */
export function PlanePicture(props: PictureProps) {
  const id = useId();
  return (
    <Scene {...props}>
      <defs><Fade id={`${id}wall`} from="oklch(0.43 0.048 168)" to="oklch(0.35 0.044 165)" /><Fade id={`${id}board`} from={c.maple} to={c.oak} /><Fade id={`${id}body`} from="oklch(0.66 0.095 54)" to="oklch(0.55 0.09 50)" /><Fade id={`${id}curl`} from="oklch(0.95 0.045 84)" to="oklch(0.83 0.072 74)" x={1} /></defs>
      <path fill={`url(#${id}wall)`} d="M0 0h800v600H0z" />
      <circle cx="520" cy="210" r="190" fill="oklch(0.5 0.05 165)" opacity="0.5" />
      <path d="M0 424h800v176H0z" fill={`url(#${id}board)`} /><path d="M0 424h800v8H0z" fill="oklch(0.92 0.045 82)" />
      <g fill="none" stroke={c.teak} strokeLinecap="round" opacity="0.5"><path d="M30 470q180 14 360 0t410 6" strokeWidth="3" /><path d="M0 504q240-16 440 4t360-4" strokeWidth="4" /><path d="M80 540q200 14 380 0t340 8" strokeWidth="2.5" /><path d="M0 574q260-12 460 2t340-4" strokeWidth="4" /></g>
      <path d="M170 432h460" stroke={c.bark} strokeWidth="14" opacity="0.28" strokeLinecap="round" />
      <path d="M196 330h392c22 0 34 14 36 36l4 58H176l-6-62c-2-20 8-32 26-32z" fill={`url(#${id}body)`} />
      <path d="M196 330h392c14 0 24 6 30 16H176c4-10 10-16 20-16z" fill="oklch(0.76 0.09 60)" />
      <path d="M176 412h451l1 12H177z" fill={c.bark} />
      <path d="M414 330l-28 94h44l40-94z" fill={c.ink} opacity="0.55" />
      <path d="M338 330l74-138c6-10 26-2 22 10l-52 128z" fill={c.steel} /><path d="M362 330l62-128c4-6 12-2 10 4l-40 124z" fill="oklch(0.86 0.01 240)" /><circle cx="396" cy="264" r="9" fill={c.iron} />
      <path d="M212 332c-10-42-30-62-24-92 5-24 38-26 48-6 8 18-2 32 6 50 6 14 22 26 26 48z" fill={c.walnut} /><path d="M206 244c8-10 20-8 24 2" stroke="oklch(0.6 0.075 54)" strokeWidth="5" strokeLinecap="round" fill="none" />
      <path d="M526 332c-6-16-4-26 6-34-16-8-20-46 16-46s32 38 16 46c10 8 12 18 6 34z" fill={c.walnut} /><ellipse cx="546" cy="266" rx="13" ry="6" fill="oklch(0.6 0.075 54)" />
      <path d="M416 328C430 250 470 160 540 138c62-18 108 32 88 78-16 36-72 34-76-4-2-26 34-34 42-10" fill="none" stroke={`url(#${id}curl)`} strokeWidth="25" strokeLinecap="round" />
      <path d="M411 320C426 246 466 156 537 133c50-14 88 14 96 46" fill="none" stroke="oklch(0.99 0.012 85)" strokeWidth="3.5" strokeLinecap="round" opacity="0.7" />
      <g fill="none" stroke={c.linen} strokeWidth="11" strokeLinecap="round"><path d="M676 418c-26 0-28-34-2-34s20 26 5 24M106 418c-20 0-22-27-1-27s16 21 4 19" /></g>
    </Scene>
  );
}

const logs = [[118, 132, 92], [306, 96, 100], [498, 126, 94], [684, 92, 96], [36, 300, 88], [212, 288, 98], [404, 300, 96], [590, 302, 92], [766, 280, 88], [112, 478, 98], [306, 486, 94], [498, 492, 100], [690, 482, 94], [20, 620, 80], [208, 648, 76], [402, 656, 78], [596, 660, 74], [780, 640, 82], [16, 128, 40], [402, 12, 46], [592, 10, 44], [210, -14, 40], [790, 158, 30]];

/** Logs, stacked to dry. */
export function LogsPicture(props: PictureProps) {
  const id = useId();
  return (
    <Scene {...props}>
      <defs><radialGradient id={`${id}cut`} cx="0.42" cy="0.38" r="0.7"><stop stopColor="oklch(0.87 0.07 76)" /><stop offset="0.75" stopColor="oklch(0.77 0.088 66)" /><stop offset="1" stopColor="oklch(0.66 0.095 56)" /></radialGradient></defs>
      <path fill="oklch(0.24 0.03 48)" d="M0 0h800v600H0z" />
      {logs.map(([x, y, r], index) => (
        <g key={index} transform={`translate(${x} ${y}) rotate(${index * 47})`}>
          <ellipse rx={r} ry={r * 0.965} fill={[c.walnut, c.bark, "oklch(0.39 0.055 44)"][index % 3]} />
          <ellipse rx={r - 9} ry={(r - 9) * 0.965} fill={`url(#${id}cut)`} transform={`rotate(${-index * 47})`} />
          <g fill="none" stroke="oklch(0.57 0.09 52)">{[0.86, 0.73, 0.6, 0.48, 0.37, 0.26, 0.15].map((ring, at) => <ellipse key={ring} cx={r * 0.05 * (1 - ring)} cy={-r * 0.07 * (1 - ring)} rx={(r - 9) * ring} ry={(r - 9) * ring * (0.93 + ((index + at) % 3) * 0.02)} strokeWidth={1.3 + ((index + at) % 3) * 0.9} opacity={0.42 + ((index * 3 + at) % 4) * 0.08} />)}</g>
          {index % 3 !== 1 && <path d={`M${r * 0.06} ${-r * 0.06}L${r * 0.72} ${-r * 0.2}L${r * 0.2} ${r * 0.02}z`} fill="oklch(0.42 0.065 46)" opacity="0.7" />}
        </g>
      ))}
    </Scene>
  );
}

/** A window seat over the harbour. */
export function WindowPicture(props: PictureProps) {
  const id = useId();
  return (
    <Scene {...props}>
      <defs>
        <Fade id={`${id}wall`} from="oklch(0.9 0.028 70)" to="oklch(0.85 0.04 62)" x={1} /><Fade id={`${id}sky`} from="oklch(0.79 0.06 235)" to="oklch(0.92 0.06 72)" /><Fade id={`${id}sea`} from="oklch(0.72 0.06 218)" to="oklch(0.54 0.068 230)" />
        <clipPath id={`${id}pane`}><path d="M196 420V240a204 204 0 0 1 408 0v180z" /></clipPath>
      </defs>
      <path fill={`url(#${id}wall)`} d="M0 0h800v600H0z" />
      <path d="M174 432V240a226 226 0 0 1 452 0v192z" fill={c.cream} /><path d="M174 432V240a226 226 0 0 1 226-226v8a218 218 0 0 0-218 218v192z" fill="oklch(0.98 0.01 85)" />
      <g clipPath={`url(#${id}pane)`}>
        <path d="M190 30h420v270H190z" fill={`url(#${id}sky)`} /><circle cx="478" cy="196" r="38" fill="oklch(0.95 0.075 82)" /><circle cx="478" cy="196" r="62" fill="oklch(0.95 0.075 82)" opacity="0.25" />
        <path d="M190 278q60-54 118-36t96-8 104 12 110-22v80H190z" fill="oklch(0.66 0.045 230)" /><path d="M190 296q80-34 140-12t120-4v24H190z" fill="oklch(0.5 0.05 190)" />
        <path d="M190 296h420v130H190z" fill={`url(#${id}sea)`} />
        <g stroke="oklch(0.95 0.055 82)" strokeLinecap="round" opacity="0.7"><path d="M444 316h68M456 334h46M436 354h78M466 372h30" strokeWidth="5" /></g>
        <g><path d="M288 346h86l-14 24h-58z" fill={c.rust} /><path d="M330 340V252l42 88z" fill={c.cream} /><path d="M324 340v-74l-30 74z" fill={c.linen} /></g>
      </g>
      <path d="M395 26h11v394h-11zM196 232h408v10H196z" fill={c.cream} /><path d="M404 26h3v394h-3zM196 240h408v3H196z" fill={c.sand} />
      <path d="M120 420h560v22H120z" fill={c.maple} /><path d="M120 420h560v6H120z" fill="oklch(0.9 0.045 80)" />
      <path d="M150 442h500v158H150z" fill={c.oak} /><path d="M150 442h500v10H150z" fill={c.bark} opacity="0.28" /><g fill="none" stroke={c.teak} strokeWidth="3"><path d="M172 474h140v140M172 474v126M330 474h140v126M330 474v126M488 474h140v126M488 474v126M312 474v126" /></g>
      <path d="M152 420c-6-20 2-34 22-34h232c20 0 28 14 22 34z" fill={c.dusk} /><path d="M168 392h240" stroke={c.sea} strokeWidth="3" strokeLinecap="round" />
      <path d="M176 392c-14-30-10-80 6-94 24-10 76-6 92 2 14 20 14 66 2 92-28 8-74 8-100 0z" fill={c.ochre} /><path d="M196 312q30 34 66 66M262 312q-30 34-66 66" stroke="oklch(0.86 0.09 84)" strokeWidth="4" strokeLinecap="round" />
      <g><path d="M530 420v-40h48v40q-24 6-48 0z" fill={c.clay} /><path d="M578 388c20-3 20 24 0 23" fill="none" stroke={c.clay} strokeWidth="7" /><path d="M530 380h48v6h-48z" fill={c.blush} /></g>
    </Scene>
  );
}

/** All of them, with a name and what they show, for examples that need several. */
export const pictures = [
  { id: "chair", name: "Spindle-back chair", about: "A spindle-back chair in the afternoon light", Picture: ChairPicture },
  { id: "table", name: "Dining table", about: "A dining table with a bowl of oranges", Picture: TablePicture },
  { id: "lamp", name: "Lamp and sideboard", about: "A lamp lit on a sideboard", Picture: LampPicture },
  { id: "window", name: "Window seat", about: "A window seat over the harbour", Picture: WindowPicture },
  { id: "shelves", name: "Bookcase", about: "A bookcase, full", Picture: ShelvesPicture },
  { id: "plane", name: "The first shaving", about: "A hand plane taking a long shaving", Picture: PlanePicture },
  { id: "workshop", name: "The bench", about: "A workbench under a window, tools on the wall", Picture: WorkshopPicture },
  { id: "dovetail", name: "Dovetails", about: "Dovetails, walnut into maple", Picture: DovetailPicture },
  { id: "logs", name: "Drying", about: "Logs stacked to dry", Picture: LogsPicture },
  { id: "grain", name: "Oak, close up", about: "Oak grain running around a knot", Picture: GrainPicture },
];

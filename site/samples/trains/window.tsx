/* What a seat looks out on. The sea is one way and the mountains the other, and changing sides turns the head. */
import { createSpring, type LiveSpring, still } from "@bisel/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";


const useBeforePaint = typeof window === "undefined" ? useEffect : useLayoutEffect;

type Light = { top: string; low: string; far: string; mid: string; near: string; snow: string; sea: string; deep: string; glint: string; sun: [x: number, y: number, r: number] | null };
const lights: Record<"morning" | "day" | "evening" | "night", Light> = {
  morning: { top: "oklch(0.84 0.045 235)", low: "oklch(0.95 0.045 70)", far: "oklch(0.76 0.04 255)", mid: "oklch(0.6 0.05 215)", near: "oklch(0.55 0.075 140)", snow: "oklch(0.97 0.02 60)", sea: "oklch(0.8 0.045 215)", deep: "oklch(0.6 0.065 230)", glint: "oklch(0.97 0.05 80)", sun: [150, 118, 17] },
  day: { top: "oklch(0.78 0.07 236)", low: "oklch(0.95 0.02 220)", far: "oklch(0.72 0.045 250)", mid: "oklch(0.55 0.06 190)", near: "oklch(0.62 0.1 132)", snow: "oklch(0.985 0.005 240)", sea: "oklch(0.72 0.075 218)", deep: "oklch(0.52 0.085 236)", glint: "oklch(0.95 0.03 210)", sun: null },
  evening: { top: "oklch(0.6 0.07 285)", low: "oklch(0.87 0.1 58)", far: "oklch(0.58 0.06 310)", mid: "oklch(0.43 0.05 290)", near: "oklch(0.38 0.05 150)", snow: "oklch(0.9 0.06 45)", sea: "oklch(0.72 0.075 40)", deep: "oklch(0.42 0.06 285)", glint: "oklch(0.93 0.1 70)", sun: [410, 136, 22] },
  night: { top: "oklch(0.25 0.045 265)", low: "oklch(0.42 0.05 265)", far: "oklch(0.33 0.04 265)", mid: "oklch(0.26 0.035 255)", near: "oklch(0.21 0.03 170)", snow: "oklch(0.62 0.03 260)", sea: "oklch(0.36 0.045 250)", deep: "oklch(0.22 0.04 260)", glint: "oklch(0.8 0.03 240)", sun: [430, 60, 12] },
};
const lightAt = (minute: number) => lights[minute < 9 * 60 ? "morning" : minute < 17.5 * 60 ? "day" : minute < 20.5 * 60 ? "evening" : "night"];

/** How far each layer goes past the window as the head turns: the nearer, the further. The hills keep behind the wall that brings them. */
const TURN = { far: 760, mid: 940, near: 1250, hillsFar: 1320, hillsMid: 1420, hillsNear: 1560, wall: 1700 };

export function SeatWindow({ side, aisle, way, minute, label }: { side: "sea" | "hills"; aisle: boolean; way: 1 | -1; minute: number; label: string }) {
  const root = useRef<SVGSVGElement>(null);
  const springs = useRef<{ turn: LiveSpring; back: LiveSpring } | null>(null);
  const [first] = useState({ turn: side === "sea" ? 0 : 1, back: aisle ? 1 : 0 });
  const face = useRef(way);
  /** The sea starts in the window and leaves; the hills come in from the other side. */
  const at = (name: string, far: number, turn: number) => (name.startsWith("hills") ? turn - 1 : turn) * far * face.current;
  const paint = () => {
    const svg = root.current;
    const now = springs.current;
    if (!svg || !now) return;
    for (const [name, far] of Object.entries(TURN)) svg.querySelector<SVGGElement>(`[data-layer=${name}]`)!.style.transform = `translateX(${at(name, far, now.turn.value).toFixed(1)}px)`;
    svg.style.setProperty("--back", now.back.value.toFixed(4));
  };
  useBeforePaint(() => {
    const made = { turn: createSpring(first.turn, paint, 0.0008), back: createSpring(first.back, paint, 0.002) };
    springs.current = made;
    paint();
    return () => {
      made.turn.stop();
      made.back.stop();
    };
  }, []);
  useBeforePaint(() => {
    face.current = way;
    const now = springs.current;
    if (!now) return;
    const [turn, back] = [side === "sea" ? 0 : 1, aisle ? 1 : 0];
    if (still()) {
      now.turn.jump(turn);
      now.back.jump(back);
    } else {
      now.turn.to(turn, { response: 0.75 });
      now.back.to(back, { response: 0.5 });
    }
  }, [side, aisle, way]);

  const light = lightAt(minute);
  const layer = (name: keyof typeof TURN) => ({ "data-layer": name, style: { transform: `translateX(${((name.startsWith("hills") ? first.turn - 1 : first.turn) * TURN[name] * way).toFixed(1)}px)` } });
  const fade = "transition-[fill,stop-color] duration-(--bisel-duration-spring)";
  return (
    <svg ref={root} role="img" aria-label={label} viewBox="0 0 560 300" preserveAspectRatio="xMidYMid slice" className="block size-full bg-surface-3" style={{ "--back": first.back } as React.CSSProperties}>
      <defs>
        <linearGradient id="trains-sky" x2="0" y2="1"><stop stopColor={light.top} className={fade} /><stop offset="0.72" stopColor={light.low} className={fade} /></linearGradient>
        <linearGradient id="trains-sea" x2="0" y2="1"><stop stopColor={light.sea} className={fade} /><stop offset="1" stopColor={light.deep} className={fade} /></linearGradient>
        <clipPath id="trains-pane"><rect x="22" y="20" width="516" height="236" rx="34" /></clipPath>
      </defs>
      <g style={{ transform: "scale(calc(1 - 0.15 * var(--back)))", transformOrigin: "280px 128px" }}>
        <g clipPath="url(#trains-pane)">
          <path fill="url(#trains-sky)" d="M0 0h560v300H0z" />
          {light.sun && <circle cx={light.sun[0]} cy={light.sun[1]} r={light.sun[2]} fill={light.glint} className={fade} />}
          <g {...layer("far")}>
            <path d="M-1000 152h2560v150h-2560z" fill="url(#trains-sea)" />
            <path d="M366 152c18-10 34-13 48-24 10-7 24-9 36 0 16 11 44 13 66 24z" fill={light.far} className={fade} />
            <g fill={light.glint} fillOpacity="0.7">{[[128, 166, 60], [112, 176, 92], [140, 187, 42], [90, 199, 120], [150, 214, 60], [300, 172, 30], [340, 190, 46], [440, 206, 60]].map(([x, y, w]) => <rect key={`${x}${y}`} x={x} y={y} width={w} height="1.6" rx="0.8" />)}</g>
          </g>
          <g {...layer("hillsFar")}>
            <path d="M-140 210l70-44 52-46 40 26 58-74 34 36 30-24 62 62 40-26 54-74 44 48 34-22 60 66 50-30 60 54 0 142h-688z" fill={light.far} className={fade} />
            <path d="M76 98l24-26 34 36-12 4-14-12-12 10zM310 92l30-40 44 48-18 2-16-16-14 14z" fill={light.snow} className={fade} />
          </g>
          <g {...layer("mid")}>
            <path d="M-140 200c70-6 116-30 158-34 34-3 58 8 80 20 14 8 30 12 46 16l-284 8z" fill={light.mid} className={fade} />
            <g transform="translate(74 -8)">
              <g fill={light.snow} className={fade}><path d="M-4 182l3-46h9l3 46z" /><path d="M-3 122h13v12h-13zM-5 121l8.500-9 8.500 9z" /></g>
              <path d="M-2.200 150h11.400l.7 11h-12.800z" fill="var(--bisel-accent)" />
            </g>
            <g><path d="M262 190h44l-8 10h-28z" fill={light.mid} className={fade} /><path d="M284 186v-46l-24 44zM288 186v-38l16 36z" fill={light.snow} className={fade} /></g>
          </g>
          <g {...layer("hillsMid")}>
            <path d="M-160 300v-84c60-20 92-44 140-40s70 34 124 28 84-52 146-46 70 44 128 42 92-30 150-22 90 26 150 24v98z" fill={light.mid} className={fade} />
            <g fill={light.near} className={fade}>{[[40, 210], [58, 214], [74, 208], [250, 196], [268, 202], [284, 198], [420, 204], [436, 208], [470, 204]].map(([x, y]) => <path key={x} d={`M${x} ${y}l9-26 9 26z`} />)}</g>
          </g>
          <g {...layer("near")}>
            <path d="M-1700 300v-58h1540c60-6 110-2 170 6s120 14 190 8 130-18 200-16 160 10 300 4h1300v56z" fill={light.near} className={fade} />
          </g>
          <g {...layer("hillsNear")}>
            <path d="M-160 300v-52c90 10 170-12 270-8s170 16 270 6 180-6 300 2v52z" fill={light.near} className={fade} />
            <path d="M-160 268c120-10 250-4 330-10s230 6 500-4" fill="none" stroke={light.snow} strokeOpacity="0.75" strokeWidth="5" strokeDasharray="13 2.500 9 2 16 3" />
          </g>
          {/* The end of the coach goes past between one side and the other. */}
          <g {...layer("wall")}><rect x={way === 1 ? -1150 : 1150} y="0" width="560" height="300" fill="var(--bisel-surface-3)" /></g>
          <path d="M22 62L170 20h58L22 80zM22 96L298 20h14L22 106z" fill="white" fillOpacity="0.14" />
        </g>
        <rect x="22" y="20" width="516" height="236" rx="34" fill="none" stroke="var(--bisel-surface)" strokeWidth="9" /><rect x="17" y="15" width="526" height="246" rx="39" fill="none" stroke="var(--bisel-line-strong)" strokeWidth="1.2" />
        <path d="M0 274h560" stroke="var(--bisel-line-strong)" strokeWidth="1.2" />
      </g>
      {/* From the aisle there is somebody in between. */}
      <g style={{ transform: "translateY(calc((1 - var(--back)) * 190px))" }}>
        <path d="M118 300v-88c0-20 14-32 34-32h52c20 0 34 12 34 32v88z" fill="var(--bisel-surface-2)" stroke="var(--bisel-line-strong)" strokeWidth="1.2" />
        <path d="M130 196c0-20 20-28 48-28s48 8 48 28v16h-96z" fill="var(--bisel-surface)" stroke="var(--bisel-line-strong)" strokeWidth="1.2" />
      </g>
    </svg>
  );
}

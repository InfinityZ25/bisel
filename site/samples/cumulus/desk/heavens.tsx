import { useEffect, useMemo, useRef } from "react";

import { DAY, daylight, daysTo, midnight, moonAt, phaseName, sunAt } from "../model/heavens.js";
import { dice, floor, round } from "../model/maths.js";
import { clock } from "../model/say.js";
import { burns, burnsIn } from "../model/weather.js";
import { onShow, useShown } from "../show/clock.js";
import { useInSight } from "../show/sight.js";
import { Piece } from "./room.js";

const [WIDE, HIGH, FOOT] = [260, 164, 128];
const x = (hour: number) => (hour / DAY) * WIDE;
const y = (high: number) => FOOT - high * (high > 0 ? 1.62 : 0.6);

/** The sun's way over the day that's shown, as high as it really goes. */
export function SunPath({ className }: { className?: string }) {
  const [sun, glow] = [useRef<SVGSVGElement>(null), useRef<SVGCircleElement>(null)];
  const sight = useInSight();
  const start = useShown(({ at }) => midnight(at));
  const path = useMemo(() => `M${Array.from({ length: 73 }, (_, index) => `${x(index / 3).toFixed(1)} ${y(sunAt(start + index / 3).high).toFixed(1)}`).join("L")}`, [start]);
  const day = daylight(start);
  useEffect(() => onShow(({ at, inside }) => {
    const { high } = sunAt(at);
    // It's as large as the drawing it lies over, so a share of itself is a share of that.
    sun.current!.style.transform = `translate(${((x(at - midnight(at)) / WIDE) * 100).toFixed(2)}%, ${((y(high) / HIGH) * 100).toFixed(2)}%)`;
    const up = String(high > -0.8);
    if (sun.current!.dataset.up !== up) sun.current!.dataset.up = up;
    glow.current!.style.opacity = high > -0.8 ? (0.12 + 0.22 * inside.sun).toFixed(2) : "0";
  }, sight), [sight]);
  const minutes = round((day.set - day.rise) * 60);
  const burn = useShown(({ at, here }) => {
    if (at > day.set || at < day.rise) return "";
    const soon = burnsIn(burns(at, here.air));
    return soon === null ? "Too gentle to burn anyone." : `Burns the pale in ${round(soon / 5) * 5} minutes.`;
  });
  return (
    <Piece title="Sun" className={className} inside="flex flex-col">
      <div aria-hidden className="cumulus-sun">
        <svg viewBox={`0 0 ${WIDE} ${HIGH}`}>
          <defs>
            <clipPath id="cumulus-up"><rect x="0" y="0" width={WIDE} height={FOOT} /></clipPath>
            <linearGradient id="cumulus-day" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffc65c" stopOpacity="0.5" /><stop offset="1" stopColor="#ffb25c" stopOpacity="0.06" /></linearGradient>
          </defs>
          <path d={`${path}V${FOOT}H0Z`} clipPath="url(#cumulus-up)" fill="url(#cumulus-day)" />
          <path d={path} className="way" />
          <path d={path} className="way day" clipPath="url(#cumulus-up)" />
          <path d={`M0 ${FOOT}H${WIDE}`} className="ground" />
        </svg>
        <svg ref={sun} viewBox={`0 0 ${WIDE} ${HIGH}`}><circle ref={glow} r="17" className="glow" /><circle r="7.5" className="disc" /></svg>
      </div>
      <dl className="mt-auto flex justify-between text-small tabular-nums">
        <div><dt className="text-ink-3">Up</dt><dd className="text-body font-medium text-ink">{clock(day.rise)}</dd></div>
        <div className="text-center"><dt className="text-ink-3">Daylight</dt><dd className="text-body font-medium text-ink">{floor(minutes / 60)} h {minutes % 60}</dd></div>
        <div className="text-end"><dt className="text-ink-3">Down</dt><dd className="text-body font-medium text-ink">{clock(day.set)}</dd></div>
      </dl>
      <p className="mt-2 text-small text-ink-3">{burn || "It’s round the other side."}</p>
    </Piece>
  );
}

const seas: [x: number, y: number, wide: number, high: number][] = [[-14, -16, 13, 10], [5, -20, 10, 8], [16, -8, 9, 9], [-20, 4, 9, 13], [-4, -4, 9, 6], [9, 10, 7, 5], [22, 8, 5, 7]];
const craters = Array.from({ length: 16 }, (_, index) => ({ x: (dice(index, 5) - 0.5) * 66, y: 8 + (dice(index, 6) - 0.3) * 40, r: 1 + dice(index, 7) * 2.6 }));

/** The moon as it is tonight, with the right side of it lit. */
export function Moon({ className }: { className?: string }) {
  const phase = useShown(({ at }) => round(moonAt(at).phase * 400) / 400);
  const [full, dark] = [daysTo(phase, 0.5), daysTo(phase, 0)];
  const name = phaseName(phase);
  const up = useShown(({ at }) => moonAt(at).high > 0);
  // Where it isn't lit: half of it, and an ellipse more or less.
  const waxing = phase < 0.5;
  const edge = Math.cos(phase * 2 * Math.PI) * 44;
  const shade = `M0 -44A44 44 0 0 ${waxing ? 0 : 1} 0 44A${Math.abs(edge).toFixed(2)} 44 0 0 ${(edge > 0) === waxing ? 0 : 1} 0 -44Z`;
  const next = full < dark ? [full, "Full"] as const : [dark, "New"] as const;
  return (
    <Piece title="Moon" className={className} inside="flex flex-col items-center">
      <svg viewBox="-62 -56 124 112" aria-hidden className="cumulus-moon">
        <defs>
          <radialGradient id="cumulus-face" cx="0.4" cy="0.36"><stop offset="0" stopColor="#fffdf4" /><stop offset="0.7" stopColor="#efe8d8" /><stop offset="1" stopColor="#c9c2b8" /></radialGradient>
          <clipPath id="cumulus-disc"><circle r="44" /></clipPath>
          <filter id="cumulus-soft"><feGaussianBlur stdDeviation="1.6" /></filter>
        </defs>
        <circle r="44" fill="url(#cumulus-face)" />
        <g clipPath="url(#cumulus-disc)">
          <g filter="url(#cumulus-soft)" fill="#a9a59f" opacity="0.62">{seas.map(([left, top, wide, high]) => <ellipse key={left} cx={left} cy={top} rx={wide} ry={high} transform={`rotate(${left * 2} ${left} ${top})`} />)}</g>
          {craters.map((crater) => <g key={crater.x}><circle cx={crater.x} cy={crater.y} r={crater.r} fill="#fffbee" opacity="0.7" /><circle cx={crater.x + 0.5} cy={crater.y + 0.5} r={crater.r * 0.8} fill="#cfc8bb" opacity="0.8" /></g>)}
          <path d={shade} className="shade" filter="url(#cumulus-soft)" />
        </g>
      </svg>
      <p className="mt-1.5 text-center text-title font-semibold text-ink">{name}</p>
      <p className="text-center text-small text-ink-2">{next[0] < 0.5 || next[0] > 29 ? `${next[1]} tonight.` : next[0] < 1.5 ? `${next[1]} tomorrow.` : `${next[1]} in ${round(next[0])} days.`} <span className="text-ink-3">{up ? "It’s up." : "It’s not up."}</span></p>
    </Piece>
  );
}


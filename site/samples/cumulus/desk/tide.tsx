import { Ticker } from "@bisel/react";
import { useEffect, useRef, useState, type RefObject } from "react";

import { tideAt, turnsOfTide } from "../model/heavens.js";
import { abs } from "../model/maths.js";
import { clock } from "../model/say.js";
import { damp, seesFar } from "../model/weather.js";
import { onShow, useShown } from "../show/clock.js";
import { useInSight } from "../show/sight.js";
import { Piece } from "./room.js";

const [HIGH, MIDDLE] = [150, 82];
/** Hours before the one that's shown. */
const BEFORE = 6;
const x = (hours: number) => (hours + BEFORE) * 19;
/** How wide a picture is that's always as high: in a wide card there's more of it, and it isn't any larger. */
function useWide(picture: RefObject<SVGSVGElement | null>): number {
  const [wide, setWide] = useState(420);
  useEffect(() => {
    const watch = new ResizeObserver(([entry]) => entry.contentRect.height && setWide(Math.round((entry.contentRect.width / entry.contentRect.height) * HIGH)));
    watch.observe(picture.current!);
    return () => watch.disconnect();
  }, [picture]);
  return wide;
}

/** The tide as a swell that goes by, with a boat on it at the hour that's shown. */
export function Tide({ className }: { className?: string }) {
  const picture = useRef<SVGSVGElement>(null);
  const wide = useWide(picture);
  const all = wide / 19;
  const [water, line, boat] = [useRef<SVGPathElement>(null), useRef<SVGPathElement>(null), useRef<SVGGElement>(null)];
  const marks = useRef<(SVGGElement | null)[]>([]);
  const sight = useInSight();
  useEffect(() => onShow(({ at, here }) => {
    const { tides } = here.town;
    if (!tides) return;
    const y = (metres: number) => MIDDLE - (metres / tides.range) * 66;
    const points = Array.from({ length: Math.ceil(all * 2) + 1 }, (_, index) => {
      const hours = index / 2 - BEFORE;
      return `${x(hours).toFixed(1)} ${y(tideAt(tides, at + hours)).toFixed(1)}`;
    }).join("L");
    line.current!.setAttribute("d", `M${points}`);
    water.current!.setAttribute("d", `M${points}V${HIGH + 10}H0Z`);
    const [before, after] = [tideAt(tides, at - 0.2), tideAt(tides, at + 0.2)];
    const lean = (Math.atan2(y(after) - y(before), x(0.2) - x(-0.2)) * 180) / Math.PI;
    boat.current!.setAttribute("transform", `translate(${x(0).toFixed(1)} ${y(tideAt(tides, at)).toFixed(1)}) rotate(${(lean * 0.8).toFixed(1)})`);
    const turns = turnsOfTide(tides, at - BEFORE + 1, at + all - BEFORE - 1);
    marks.current.forEach((mark, index) => {
      const turn = turns[index];
      mark?.setAttribute("visibility", turn && abs(turn.at - at) > 1.4 ? "visible" : "hidden");
      if (!turn || !mark) return;
      mark.setAttribute("transform", `translate(${x(turn.at - at).toFixed(1)} ${(y(turn.metres) + (turn.high ? -9 : 17)).toFixed(1)})`);
      const time = clock(turn.at, 5);
      if (mark.textContent !== time) mark.firstElementChild!.textContent = time;
    });
  }, sight), [sight, all]);
  const metres = useShown(({ at, here }) => (here.town.tides ? tideAt(here.town.tides, at).toFixed(1).replace("-0.0", "0.0").replace("-", "−") : ""));
  const going = useShown(({ at, here }) => {
    const [turn] = here.town.tides ? turnsOfTide(here.town.tides, at, at + 14) : [];
    return turn ? `${turn.high ? "Coming in" : "Going out"} until ${clock(turn.at, 5)}` : "";
  });
  return (
    <Piece title="Tide" className={className} inside="flex flex-col !px-0 !pb-0">
      <p className="flex items-baseline justify-between gap-3 px-4"><span className="cumulus-figure"><Ticker>{metres}</Ticker><small>m</small></span><span className="text-small text-ink-2">{going}</span></p>
      <svg ref={picture} viewBox={`0 0 ${wide} ${HIGH}`} aria-hidden className="cumulus-tide">
        <defs><linearGradient id="cumulus-sea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--bisel-accent)" stopOpacity="0.42" /><stop offset="1" stopColor="var(--bisel-accent)" stopOpacity="0.9" /></linearGradient></defs>
        <path d={`M0 ${MIDDLE}H${wide}`} className="mean" />
        <g ref={boat}><path d="M0 -46V-6M0 -46L18 -12H0ZM-2 -40L-14 -12H-2Z" className="sail" /><path d="M-19 -7H21L14 4H-13Z" className="hull" /></g>
        <path ref={water} fill="url(#cumulus-sea)" /><path ref={line} className="line" />
        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((index) => <g key={index} ref={(mark) => void (marks.current[index] = mark)} visibility="hidden"><text /></g>)}
      </svg>
    </Piece>
  );
}

/** From the barn next door to the far side of the island. */
const ridges: [far: number, name: string, path: string][] = [
  [48, "the far coast", "M0 62C40 50 70 44 110 52S180 38 230 46S330 36 380 48L420 42V150H0Z"],
  [22, "the Hames", "M0 84L38 62L66 74L112 40L150 70L196 48L236 78L290 52L336 80L384 60L420 74V150H0Z"],
  [8, "the next village", "M0 96C60 84 120 90 170 82S300 94 350 84L420 90V150H0Z"],
  [2, "the mill", "M0 112C70 100 150 110 220 102H262V84L270 78L278 84V102C330 100 380 108 420 104V150H0Z"],
  [0.4, "the hedge", "M0 128C16 118 28 126 44 120S80 128 96 120S150 128 170 121S230 129 250 121S310 128 330 120S390 128 420 121V150H0Z"],
];
/** How far one sees, by what one can still make out. For towns with no tide to look at. */
export function Far({ className }: { className?: string }) {
  const picture = useRef<SVGSVGElement>(null);
  const wide = useWide(picture);
  const hills = useRef<(SVGGElement | null)[]>([]);
  const sight = useInSight();
  useEffect(() => onShow(({ here }) => {
    const sees = seesFar(here.air);
    hills.current.forEach((hill, index) => hill && (hill.style.opacity = (0.08 + 0.92 * Math.exp((-ridges[index][0] / sees) * 1.1)).toFixed(3)));
  }, sight), [sight]);
  const far = useShown(({ here }) => {
    const sees = seesFar(here.air);
    return sees < 1 ? `${Math.round(sees * 20) * 50}` : `${Math.round(sees)}`;
  });
  const unit = useShown(({ here }) => (seesFar(here.air) < 1 ? "m" : "km"));
  const until = useShown(({ here }) => ridges.find(([away]) => away < seesFar(here.air) * 1.1)?.[1] ?? "the end of the garden");
  const wet = useShown(({ here }) => Math.round(damp(here.air) * 100));
  return (
    <Piece title="How far you see" className={className} inside="flex flex-col !px-0 !pb-0">
      <p className="flex items-baseline justify-between gap-3 px-4"><span className="cumulus-figure"><Ticker>{far}</Ticker><small>{unit}</small></span><span className="text-end text-small text-ink-2">As far as {until}. <span className="text-ink-3">Humidity {wet}%.</span></span></p>
      <svg ref={picture} viewBox={`0 0 ${wide} ${HIGH}`} aria-hidden className="cumulus-tide">
        {/* Where there's room for more country it goes on the other way round, and then as it began. */}
        {ridges.map(([away, , path], index) => <g key={away} ref={(hill) => void (hills.current[index] = hill)} style={{ fill: `color-mix(in oklab, var(--bisel-accent) ${28 + index * 17}%, var(--bisel-surface))` }}><path d={path} />{wide > 420 && <path d={path} transform="translate(839.5) scale(-1 1)" />}{wide > 838 && <path d={path} transform="translate(838.5)" />}</g>)}
      </svg>
    </Piece>
  );
}


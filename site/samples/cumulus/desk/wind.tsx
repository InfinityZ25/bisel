import { Ticker } from "@bisel/react";
import { useEffect, useRef } from "react";

import { sin } from "../model/maths.js";
import { speed, windUnits, type Units } from "../model/say.js";
import { forceOf, pointOf, windFrom } from "../model/weather.js";
import { onShow, show, useShown } from "../show/clock.js";
import { createNeedle } from "../show/needle.js";
import { useInSight } from "../show/sight.js";
import { onBeat } from "../window/pane.js";
import { Piece } from "./room.js";

const points = ["N", "E", "S", "W"];

/** A vane, looked down on. It points at where the wind comes from, shivers in it, and swings when it turns. */
export function Wind({ units, className }: { units: Units; className?: string }) {
  const vane = useRef<SVGSVGElement>(null);
  const sight = useInSight();
  useEffect(() => {
    let [shiver, time] = [0, 0];
    const needle = createNeedle(() => draw(), { quick: 0.8, rest: 0.34, circle: 360, fine: 0.1 });
    const draw = () => vane.current && (vane.current.style.transform = `rotate(${(needle.at() + shiver).toFixed(1)}deg)`);
    const stop = [
      onShow(({ here }) => needle.to(windFrom(here.air)), sight),
      onBeat((seconds) => {
        const { wind } = show.here.air;
        time += seconds * (1 + wind / 30);
        // A light wind doesn't know where it's going. A strong one does, and won't leave it alone.
        shiver = wind < 1 ? 0 : (sin(time * 1.3) * 6) / (1 + wind / 9) + sin(time * 5.1) * Math.min(3.4, wind / 22) + sin(time * 8.3) * Math.min(1.6, wind / 50);
        draw();
      }, sight),
    ];
    return () => stop.forEach((each) => each());
  }, [sight]);
  const wind = useShown(({ here }) => speed(here.air.wind, units));
  const gust = useShown(({ here }) => speed(here.air.gust, units));
  const from = useShown(({ here }) => pointOf(windFrom(here.air)));
  const force = useShown(({ here }) => forceOf(here.air.wind).join(" "));
  const [number, ...name] = force.split(" ");
  const unit = windUnits[units.wind][0];
  return (
    <Piece title="Wind" className={className} inside="flex flex-col items-center">
      <div className="cumulus-vane">
        <svg viewBox="0 0 200 200" aria-hidden>
          <circle cx="100" cy="100" r="97" className="plate" />
          {/* The four letters stand out where the vane can't reach them, instead of a tick. */}
          {Array.from({ length: 32 }, (_, index) => index % 8 > 0 && <path key={index} d={`M100 9V${index % 4 ? 14 : 20}`} transform={`rotate(${index * 11.25} 100 100)`} className={index % 4 ? "tick" : "tick long"} />)}
          {points.map((point, index) => <text key={point} x={100 + Math.sin((index * Math.PI) / 2) * 83} y={100 - Math.cos((index * Math.PI) / 2) * 83 + 5.5} className="point">{point}</text>)}
        </svg>
        <svg ref={vane} viewBox="0 0 200 200" aria-hidden>
          <g className="shadow" transform="translate(0 5)"><path d="M100 34L111 57H103V124L117 144V161L100 150L83 161V144L97 124V57H89Z" /></g>
          <path d="M100 34L111 57H89Z" className="head" />
          <path d="M97 55H103V126H97Z" className="shaft" />
          <path d="M100 120L117 144V161L100 150Z" className="tail" /><path d="M100 120L83 144V161L100 150Z" className="tail dark" />
        </svg>
        <svg viewBox="0 0 200 200" aria-hidden><circle cx="100" cy="100" r="29" className="hub" /></svg>
        <p><Ticker>{wind}</Ticker><small>{unit}</small></p>
      </div>
      <p className="mt-2 text-center text-title font-semibold text-ink first-letter:uppercase">{name.join(" ")}</p>
      <p className="text-center text-small text-balance text-ink-2">{`Force ${number}, from the ${from}. `}<span className="text-ink-3">Gusts of <Ticker>{gust}</Ticker>.</span></p>
    </Piece>
  );
}

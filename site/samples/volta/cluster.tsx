/* What's written on the glass over the road: where to turn, how fast it may be, how far it goes. Few things, and each in the same corner for ever. */
import { Button, cn, Ticker } from "@bisel/react";
import { MoveUpLeft, MoveUpRight } from "lucide-react";
import { useRef, type ReactNode } from "react";

import { useTime } from "./clock.js";
import type { Way } from "./model/routes.js";
import { RoadView } from "./road.js";
import { useReadings, world } from "./world.js";

const paths: Record<Way | "stop" | "charge", ReactNode> = {
  right: <path d="M8 26V15a4 4 0 0 1 4-4h12M18 4.5l6.5 6.5-6.5 6.5" />,
  left: <path d="M24 26V15a4 4 0 0 0-4-4H8M14 4.5 7.5 11l6.5 6.5" />,
  "bear right": <path d="M10 27v-6.5c0-2.5.9-4.1 2.7-5.9L22 5.3M13.5 5H22.3v8.8" />,
  "bear left": <path d="M22 27v-6.5c0-2.5-.9-4.1-2.7-5.9L10 5.3M18.5 5H9.7v8.8" />,
  stop: <><path d="M9 27V5.5" /><path d="M9 6.5h14l-3.5 4.75L23 16H9" fill="currentColor" stroke="none" /></>,
  charge: <path d="M18.5 4 9 18h6.5L13.5 28 23 14h-6.5z" fill="currentColor" stroke="none" />,
};
export const Arrow = ({ way, className }: { way: Way | "stop" | "charge"; className?: string }) => <svg viewBox="0 0 32 32" aria-hidden className={cn("volta-arrow", className)}>{paths[way]}</svg>;
export const distance = (metres: number) => (metres < 1000 ? `${metres} m` : `${metres < 10000 ? (metres / 1000).toFixed(1) : Math.round(metres / 1000)} km`);

/** The next thing the road asks of you. */
export function Next({ className }: { className?: string }) {
  const { next, parked, toCharger } = useReadings();
  const charger = next.what === "stop" && toCharger >= 0;
  const near = !parked && next.metres < 400;
  return (
    <div data-near={near || undefined} className={cn("volta-next lifted edge", className)}>
      <Arrow way={next.what === "turn" ? (next.way as Way) : charger ? "charge" : "stop"} />
      <p className="min-w-0">
        <span className="block text-heading font-semibold tabular-nums text-ink">{next.metres === 0 ? (parked ? "Here" : "Now") : <Ticker>{distance(next.metres)}</Ticker>}</span>
        <span className="block truncate text-small text-ink-2">{next.what === "turn" ? next.onto : charger ? `Charge at ${next.onto}` : next.onto}</span>
      </p>
    </div>
  );
}
/** As it stands beside the road. */
export function Limit({ className }: { className?: string }) {
  const { limit, over } = useReadings();
  return (
    <div data-over={over || undefined} className={cn("volta-limit", className)}>
      <span aria-hidden>{limit}</span>
      <span className="sr-only">Limit {limit} km/h{over && ", and you’re over it"}</span>
    </div>
  );
}
export function Battery({ className }: { className?: string }) {
  const { range, full, left, toCharger, charging } = useReadings();
  const short = range < left && !(toCharger > 0 && range > toCharger + 3);
  return (
    <div className={cn("volta-battery lifted edge", className)} data-low={full < 12 && !charging ? "" : undefined}>
      <span aria-hidden className="volta-cell"><i style={{ scale: `${Math.max(0.04, full / 100)} 1` }} /></span>
      <p>
        <span className="text-heading font-semibold tabular-nums"><Ticker>{range}</Ticker> km</span>
        <span className="text-small text-ink-2 tabular-nums"> · {full} %{short && " · not enough to get there"}</span>
      </p>
    </div>
  );
}

/** What there is to know with your eyes shut: what time it's got to, and how far it is to whatever wakes you. */
export function Asleep() {
  const { napping, next } = useReadings();
  const time = useTime();
  return napping && (
    <p data-appearance="dark" className="volta-asleep">
      <span className="volta-asleep-time"><Ticker>{time || "–"}</Ticker></span>
      <span className="block text-title text-ink-2">{next.onto} in <span className="font-semibold tabular-nums text-ink"><Ticker>{distance(next.metres)}</Ticker></span></span>
    </p>
  );
}

/** The other lane, where there is one. The arrow keys do it too, and so does a hand drawn across the road. */
export function Beside() {
  const { beside } = useReadings();
  const left = beside === "left";
  return beside && <Button size="lg" icon={left ? <MoveUpLeft aria-hidden /> : <MoveUpRight aria-hidden />} onClick={() => world.lane(left ? -1 : 1)} className="volta-beside">{left ? "Left" : "Right"} lane</Button>;
}

/** The road, and everything that stands on the glass in front of it. */
export function Cluster({ children }: { children?: ReactNode }) {
  const driver = useRef<HTMLDivElement>(null);
  const figure = useRef<HTMLDivElement>(null);
  const { speed, power, auto } = useReadings();
  return (
    <>
      <RoadView driver={driver} figure={figure} className="volta-road" onSwipe={(way) => world.lane(way)} />
      <div ref={driver} className="volta-driver">
        <div ref={figure} role="meter" aria-label="Speed" aria-valuemin={0} aria-valuemax={220} aria-valuenow={speed} aria-valuetext={`${speed} km/h${auto ? ", driving itself" : ""}`} className="volta-figure" />
        <p className="sr-only">{power >= 0 ? `Using ${power} kW` : `Giving back ${-power} kW`}</p>
        {children}
      </div>
    </>
  );
}

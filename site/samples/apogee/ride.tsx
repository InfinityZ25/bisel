import { Gauge, Lever, Vessel, sound, type GaugeHandle } from "@bisel/react";
import { useEffect, useReducer, useRef } from "react";

import { whole } from "./clock.js";
import { LEAST, type Day } from "./day.js";
import { RADIUS, wayOf } from "./flight.js";
import { Plate, type Room } from "./parts.js";
import type { Run } from "./run.js";

/* What there is to fly it with. While it's in the air it can break in, that's a lever and the needle it moves. Afterwards it's how far it would still fall short. */

const sizes: Record<Room, { lever: number; load: number }> = { desk: { lever: 164, load: 168 }, phone: { lever: 186, load: 156 }, small: { lever: 142, load: 128 }, lying: { lever: 146, load: 136 } };
const zones = [{ from: 80, to: 100, tone: "warn" }, { from: 100, tone: "bad" }] as const;
const notches = [{ value: LEAST * 100, label: "60" }, { value: 80, label: "80" }, { value: 100, label: "Full" }];
const click = () => sound("detent", { volume: 0.7 });

export function Ride({ run, day, room }: { run: Run; day: Day; room: Room }) {
  return <Plate aria-label={day.body.stage === 1 ? "The way round" : "Engines and load"} data-panel="ride">{day.body.stage === 1 ? <Round day={day} /> : <Throttle {...{ run, day, room }} />}</Plate>;
}

function Throttle({ run, day, room }: { run: Run; day: Day; room: Room }) {
  // The lever moves with the hand, and the room is only told four times a second.
  const [, moved] = useReducer((times: number) => times + 1, 0);
  const needle = useRef<GaugeHandle>(null);
  useEffect(() => {
    let waited = 0;
    return run.each(({ flow, phase }, seconds) => {
      if (seconds && (waited += seconds) < 0.1) return;
      waited = 0;
      needle.current?.set(phase === "lost" ? 0 : flow.strain * 100);
    });
  }, [run]);
  const { throttle, flow, phase } = day;
  const lost = phase === "lost";
  const { lever, load } = sizes[room];
  const push = Math.round(throttle.now * Math.exp(-day.body.height / 12e3) * 4) / 4;
  return (
    <div className="apogee-ride">
      <figure className="apogee-load">
        <Gauge ref={needle} label="Load" size={load} max={120} ticks={20} minor={4} value={lost ? 0 : flow.strain * 100} format={(value) => `${whole(value)} %`} zones={zones} mass={lost ? 0.95 : 0.4} tremble={lost ? 0 : Math.max(push * 0.45, flow.strain > 0.8 ? 0.8 : 0)}>%</Gauge>
        <figcaption className="apogee-reads"><span>Load</span><b>{lost ? "–" : whole(flow.strain * 100)}</b></figcaption>
      </figure>
      <div className="apogee-lever">
        <Lever look="throttle" data-throttle="" aria-label="Engines" tone="warn" size={lever} min={LEAST * 100} max={100} step={5} detents={notches} value={Math.round(throttle.asked * 100)} disabled={phase !== "burn"} format={(value) => `${value} %`} onDetent={click} onValueChange={(to) => void (run.order({ do: "throttle", to: to / 100 }, true), moved())} />
        <p className="apogee-reads"><span>Engines</span><b>{lost ? "–" : whole((phase === "burn" ? throttle.asked : throttle.now) * 100)}</b><span aria-hidden className="max-xl:hidden touch:hidden">↑↓</span></p>
      </div>
    </div>
  );
}

/** Half as wide as the world is drawn, and how many times higher than it is everything over it is, or nobody would see it. */
const [WORLD, TALL] = [40, 4];
/** Where the pad is on it. */
const PAD = -0.7;
const spot = (angle: number, height: number) => {
  const far = WORLD * (1 + (TALL * height) / RADIUS);
  return [(far * Math.sin(angle + PAD)).toFixed(2), (-far * Math.cos(angle + PAD)).toFixed(2)];
};
const trail = (points: (readonly [angle: number, height: number])[]) => (points.length > 1 ? `M${points.map((point) => spot(...point).join(" ")).join("L")}` : "");

/** The world, how far it has got round it, and where it would come down if its engine stopped now. The nearer it is to staying up, the further that is, until it isn't anywhere. */
function Round({ day }: { day: Day }) {
  const { body, trace, phase } = day;
  const lost = phase === "lost";
  const { far, lands } = wayOf(body);
  const stays = lands === null;
  const from = Math.min(body.round, 2 * Math.PI);
  const to = stays ? from + 2 * Math.PI : Math.max(from, lands);
  const ahead = Array.from({ length: 49 }, (_, index) => from + ((to - from) * index) / 48).map((angle) => [angle, Math.max(0, far(angle) - RADIUS)] as const);
  // Once it's up nothing more is written down, and it's where the way it's on says it is.
  const last = trace.at(-1)?.round ?? 0;
  const since = phase === "orbit" ? Array.from({ length: 41 }, (_, index) => last + ((body.round - last) * index) / 40).map((angle) => [angle, far(angle) - RADIUS] as const) : [];
  const been = [[0, 0] as const, ...trace.filter((_, index) => index % 4 === 0).map(({ round, height }) => [round, height] as const), ...since, [body.round, body.height] as const];
  const [x, y] = spot(body.round, body.height);
  const short = stays ? null : Math.round((lands * RADIUS) / 1e5) * 100;
  const left = Math.round(body.left[1] * 100);
  return (
    <div className="apogee-ride">
      <figure className="apogee-round">
        <svg role="img" aria-label={lost ? "Nothing more is heard from it" : stays ? "It stays up" : `It would come down ${whole(short!)} kilometres away`} viewBox="-54 -54 108 108">
          <circle r={WORLD} data-ground="" />
          <circle r={WORLD * (1 + (TALL * 100e3) / RADIUS)} data-air="" />
          <path d={`M-${WORLD} 0A${WORLD} ${WORLD} 0 0 0 ${WORLD} 0A${WORLD} 15 0 0 1 -${WORLD} 0Z`} data-night="" />
          {!lost && <path d={trail(ahead)} data-ahead="" data-stays={stays || undefined} />}
          <path d={trail(been)} data-way="" />
          {!lost && !stays && <path d={`M${spot(lands, -60e3).join(" ")}L${spot(lands, 190e3).join(" ")}`} data-lands="" />}
          <circle cx={x} cy={y} r="2.4" data-ship="" data-lost={lost || undefined} />
        </svg>
        <figcaption className="apogee-reads">{lost ? <b>–</b> : stays ? <><span>It stays</span><b>up</b></> : <><span>Falls at</span><b>{whole(short!)} km</b></>}</figcaption>
      </figure>
      <div className="apogee-rest">
        <Vessel label="Propellant left in the second stage" shape="bar" tone={left < 8 && !stays ? "bad" : "highlight"} value={left} className="h-full w-11" />
        <p className="apogee-reads"><span>Left</span><b>{lost ? "–" : left}</b></p>
      </div>
    </div>
  );
}

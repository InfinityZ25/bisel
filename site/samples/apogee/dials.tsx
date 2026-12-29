import { Gauge, Vessel, cn, type GaugeHandle } from "@bisel/react";
import { memo, useEffect, useRef, type CSSProperties } from "react";

import { kilometres, whole } from "./clock.js";
import { CHARGE, COLD, PRESSURE } from "./ground.js";
import type { Day } from "./day.js";
import { Plate, type Room } from "./parts.js";
import type { Run } from "./run.js";

/** What's in it. The second stage above the first, oxygen on the left and fuel on the right, as tall as they are. */
export function Tanks({ day }: { day: Day }) {
  const { rocket: { stages }, ground } = day;
  /** Of all there's room for, in both stages. */
  const share = (what: "ox" | "fuel") => Math.round((100 * stages.reduce((sum, each, index) => sum + each[what] * ground[what][index as 0 | 1], 0)) / (stages[0][what] + stages[1][what]));
  return (
    <Plate title="Tanks" aria-label="Tanks" data-panel="tanks">
      <div className="apogee-tanks">
        {([1, 0] as const).map((stage) => (["Oxygen", "Fuel"] as const).map((what) => <Tank key={`${what}${stage}`} what={what} stage={stage} value={Math.round(ground[what === "Fuel" ? "fuel" : "ox"][stage] * 100)} />))}
        <p aria-hidden className="apogee-reads"><span>Oxygen</span><b>{share("ox")}</b></p>
        <p aria-hidden className="apogee-reads"><span>Fuel</span><b>{share("fuel")}</b></p>
      </div>
    </Plate>
  );
}
/** The accent, a little nearer to amber: as deep as it gets at the bottom of a tank it would be the red of something wrong. */
const amber = { "--lit-c": "oklch(from var(--bisel-lamp-accent) l c calc(h + 14))" } as CSSProperties;
const Tank = memo(function Tank({ what, stage, value }: { what: "Oxygen" | "Fuel"; stage: 0 | 1; value: number }) {
  return (
    <div data-stage={stage} className="relative min-h-0">
      <Vessel label={`${what}, ${stage ? "second" : "first"} stage`} shape="bar" tone={what === "Fuel" ? "accent" : "highlight"} value={value} className="size-full" style={what === "Fuel" ? amber : undefined} />
      {/* What's cold enough to be a liquid freezes the air to its tank, as far up as it reaches. */}
      {what === "Oxygen" && <span aria-hidden className="apogee-frost"><i style={{ height: `${value}%`, opacity: Math.min(1, value / 60).toFixed(2) }} /></span>}
    </div>
  );
});

type Dial = { name: string; unit: string; most: number; ticks: number; scale?: (value: number) => string; format: (value: number) => string; /** Under the dial, where its face says of what already. */ bare: (value: number) => string; zones?: { from: number; to?: number; tone: "good" | "warn" | "bad" }[]; read: (day: Day) => number };
const tenth = (value: number) => value.toFixed(1);

const ground = (wind: number): Dial[] => [
  { name: "Pressure", unit: "bar", most: 6, ticks: 1, format: (value) => `${tenth(value)} bar`, bare: tenth, zones: [{ from: PRESSURE.flying - 0.25, to: PRESSURE.most, tone: "good" }, { from: 4.6, tone: "bad" }], read: ({ ground: { pressure } }) => pressure },
  { name: "Engines", unit: "kelvin", most: 300, ticks: 100, format: (value) => `${whole(value)} K`, bare: whole, zones: [{ from: 80, to: COLD, tone: "good" }], read: ({ ground: { engine } }) => engine },
  { name: "Battery", unit: "%", most: 100, ticks: 20, format: (value) => `${whole(value)} %`, bare: whole, zones: [{ from: 0, to: CHARGE, tone: "bad" }], read: ({ ground: { battery } }) => battery },
  { name: "Wind", unit: "m/s", most: Math.ceil((wind * 1.5) / 10) * 10, ticks: 10, format: (value) => `${whole(value)} m/s`, bare: whole, zones: [{ from: wind, tone: "bad" }], read: ({ ground: { wind: now } }) => now },
];
const flight: Dial[] = [
  { name: "Speed", unit: "km/s", most: 8000, ticks: 2000, scale: (value) => String(value / 1000), format: (value) => `${whole(value)} m/s`, bare: (value) => (value / 1000).toFixed(2), read: ({ flow }) => flow.speed },
  { name: "Height", unit: "km", most: 500e3, ticks: 100e3, scale: (value) => String(value / 1000), format: (value) => `${whole(value / 1000)} km`, bare: kilometres, read: ({ body }) => body.height },
  { name: "Felt", unit: "g", most: 6, ticks: 1, format: (value) => `${tenth(value)} g`, bare: tenth, zones: [{ from: 4.8, tone: "warn" }], read: ({ flow }) => flow.felt },
];
const sizes: Record<Room, { ground: number; flight: number }> = { desk: { ground: 120, flight: 132 }, phone: { ground: 104, flight: 0 }, small: { ground: 82, flight: 0 }, lying: { ground: 80, flight: 0 } };

/** The needles. They're moved straight, ten times a second, and swing by themselves in between. When it's lost they all fall at once: nobody's sending anything. */
export function Dials({ run, day, flying, room }: { run: Run; day: Day; flying: boolean; room: Room }) {
  const dials = flying ? flight : ground(day.rocket.limits.wind);
  const size = sizes[room][flying ? "flight" : "ground"];
  const needles = useRef<(GaugeHandle | null)[]>([]);
  useEffect(() => {
    let waited = 0;
    return run.each((now, seconds) => {
      if (seconds && (waited += seconds) < 0.1) return;
      waited = 0;
      (flying ? flight : ground(1)).forEach(({ read }, index) => needles.current[index]?.set(now.phase === "lost" ? 0 : read(now)));
    });
  }, [run, flying]);
  const lost = day.phase === "lost";
  // It shivers with what's under it, and stops when that does.
  const push = flying && !lost && day.body.stage === 0 ? Math.round(day.throttle.now * Math.exp(-day.body.height / 9000) * 4) / 8 : 0;
  // Where there's no room for needles there are still figures.
  if (!size) return <dl className="apogee-figures-three">{dials.map(({ name, unit, bare, read }) => <div key={name}><dt>{name}</dt><dd>{lost ? "–" : bare(read(day))}<small>{unit}</small></dd></div>)}</dl>;
  return (
    <div className={cn("apogee-dials", flying && "apogee-dials-air")}>
      {dials.map(({ name, unit, most, ticks, scale, format, bare, zones, read }, index) => (
        <figure key={name} className="flex min-w-0 flex-col items-center gap-1">
          <Gauge ref={(handle) => void (needles.current[index] = handle)} label={name} shape={flying ? "round" : "half"} size={size} max={most} ticks={ticks} minor={2} value={lost ? 0 : read(day)} format={format} scale={scale} zones={zones} mass={lost ? 0.95 : 0.45} tremble={push}>{unit}</Gauge>
          <figcaption className="apogee-reads"><span>{name}</span><b>{lost ? "–" : bare(read(day))}</b></figcaption>
        </figure>
      ))}
    </div>
  );
}

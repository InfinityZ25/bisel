import { cn } from "@bisel/react";
import { useId } from "react";

import { RADIUS } from "./flight.js";
import css from "./pages.css?inline";
import { useRoom } from "./parts.js";
import type { Flight, Point } from "./report.js";

/* The way up, drawn as it was: the ground bends as much as it does, and a kilometre up is as long as one along. */

/** Where a point is, in metres from the pad, with the pad's own up as up. */
const placed = ([, height, , , , round]: Point): [number, number] => [(RADIUS + height) * Math.sin(round), (RADIUS + height) * Math.cos(round) - RADIUS];
/** What the hangar and the report are drawn with. It comes when they do. */
export const Look = () => <style dangerouslySetInnerHTML={{ __html: css }} />;
const tidy = (value: number) => Number(value.toFixed(1));

/** The part of a flight worth drawing: until its engine went off, or until it was lost. */
export function climbOf({ points, marks, ended }: Flight): Point[] {
  const off = ended === "orbit" ? marks.find(({ name }) => name === "Engine off")?.time : undefined;
  return off === undefined ? points : points.filter(([time]) => time <= off + 40);
}

/** Lays a flight out in a drawing so wide, as large as it fits and no taller than it has to be. */
export function layOut(points: Point[], width: number, most: number, [side, top, foot]: [number, number, number]) {
  const all = points.map(placed);
  const far = Math.max(2e3, ...all.map(([x]) => x));
  const [low, high] = [Math.min(0, ...all.map(([, y]) => y)), Math.max(1e3, ...all.map(([, y]) => y))];
  const scale = Math.min((width - side * 2) / far, (most - top - foot) / (high - low));
  const height = Math.max(200, Math.round((high - low) * scale + top + foot));
  // As far to the left as leaves room, or in the middle when it went straight up.
  const from = Math.max(side, (width - far * scale) / 2);
  const at = ([x, y]: [number, number]): [number, number] => [tidy(from + x * scale), tidy(height - foot + low * scale - y * scale)];
  /** The world, or a skin of air so high above it, from one side of the drawing to the other. */
  const arc = (up: number) => {
    const [centre] = at([0, 0]);
    const radius = RADIUS + up;
    const line = Array.from({ length: 25 }, (_, index) => {
      const x = (index / 24) * width;
      const off = (x - centre) / scale;
      return `${tidy(x)} ${tidy(at([0, Math.sqrt(Math.max(0, radius ** 2 - off ** 2)) - RADIUS])[1])}`;
    });
    return `M${line.join("L")}V${height}H0Z`;
  };
  return { at: (point: Point) => at(placed(point)), arc, line: `M${all.map((each) => at(each).join(" ")).join("L")}`, scale, height };
}
const nearest = (points: Point[], time: number) => points.reduce((best, point) => (Math.abs(point[0] - time) < Math.abs(best[0] - time) ? point : best), points[0]);

export function Profile({ flight, className }: { flight: Flight; className?: string }) {
  const id = useId();
  // Drawn again for a phone, and not only smaller: the figures have to be read.
  const [wide, most] = ["phone", "small"].includes(useRoom()) ? [400, 250] : [860, 340];
  const points = climbOf(flight);
  if (points.length < 2) return null;
  const { at, arc, line, scale, height } = layOut(points, wide, most, [42, 36, 32]);
  const last = points.at(-1)![0];
  const marks = flight.marks.filter(({ time, name }) => time <= last + 1 && name !== "Second stage");
  // Two things in the same place get one ring, with both their numbers.
  const spots: { at: [number, number]; from: number; to: number; name: string }[] = [];
  marks.forEach(({ time, name }, index) => {
    const here = at(nearest(points, time));
    const before = spots.at(-1);
    if (before && Math.hypot(before.at[0] - here[0], before.at[1] - here[1]) < 13) Object.assign(before, { at: here, to: index + 1, name });
    else spots.push({ at: here, from: index + 1, to: index + 1, name });
  });
  const space = scale * 100e3 > 26;
  // Where space begins, in the middle of the drawing.
  const off = (wide / 2 - at([0, 0, 0, 0, 0, 0, 0])[0]) / scale;
  const skin = at([0, Math.sqrt((RADIUS + 100e3) ** 2 - off ** 2) - RADIUS, 0, 0, 0, 0, 0])[1];
  return (
    <svg role="img" aria-label={`The way up of flight ${flight.id}: ${flight.marks.map(({ name }) => name.toLowerCase()).join(", ")}.`} viewBox={`0 0 ${wide} ${height}`} className={cn("apogee-profile block h-auto w-full", className)}>
      <defs>
        <linearGradient id={`${id}fade`} x1="0" x2="1"><stop offset="0" stopColor="white" stopOpacity="0" /><stop offset="0.06" stopColor="white" /><stop offset="0.94" stopColor="white" /><stop offset="1" stopColor="white" stopOpacity="0" /></linearGradient>
        <mask id={`${id}edge`}><rect width={wide} height={height} fill={`url(#${id}fade)`} /></mask>
      </defs>
      <g mask={`url(#${id}edge)`}>
        {space && <path d={arc(100e3)} data-air="1" />}
        {[30e3, 12e3, 5e3].map((up) => <path key={up} d={arc(up)} data-air="1" />)}
        <path d={arc(0)} data-ground="" />
        {space && <text x={wide / 2} y={skin - 7}>100 km, and space</text>}
      </g>
      <path d={line} pathLength={1} data-way="" />
      {spots.map(({ at: [x, y], from, to, name }) => {
        const end = to === marks.length;
        return (
          <g key={name} data-mark={name === "Lost" ? "bad" : ""}>
            <circle cx={x} cy={y} r={end ? 5.5 : 4} />
            <text x={x + (from > 1 ? 11 : -11)} y={y + (end ? -9 : 5)} textAnchor={from > 1 ? "start" : "end"}>{from === to ? from : `${from}–${to}`}</text>
          </g>
        );
      })}
    </svg>
  );
}

/** All the way round, for one that made it: the world, and the ring it's on. */
export function Globe({ flight, className }: { flight: Flight; className?: string }) {
  const [low, high] = flight.orbit!;
  // Four hundred kilometres is nothing beside a world. It's drawn three times as high, or it couldn't be seen.
  const [near, far] = [low, high].map((up) => 40 * (1 + (3 * up) / RADIUS));
  return (
    <svg role="img" aria-label="Its orbit round the world" viewBox="-60 -60 120 120" className={cn("apogee-globe", className)}>
      <circle r="40" data-ground="" />
      <path d="M-40 0A40 40 0 0 0 40 0A40 15 0 0 1 -40 0Z" data-night="" />
      <ellipse rx={(near + far) / 2} ry={Math.sqrt(near * far)} cx={(near - far) / 2} data-way="" />
      <circle cx={near} r="2.6" data-ship="" />
    </svg>
  );
}

/** The same on a line of a list, as small as a word. */
export function Spark({ flight }: { flight: Flight }) {
  const points = climbOf(flight);
  if (points.length < 3) return <svg aria-hidden viewBox="0 0 88 32" className="apogee-spark"><path d="M4 28.5H84" data-ground="" /></svg>;
  const [far, high] = [Math.max(...points.map((point) => point[5])) || 1, Math.max(...points.map((point) => point[1]), 1e3)];
  return (
    <svg aria-hidden viewBox="0 0 88 32" className="apogee-spark" data-ended={flight.ended}>
      <path d="M4 28.5H84" data-ground="" />
      <path d={`M${points.filter((_, index) => index % 3 === 0 || index === points.length - 1).map((point) => `${tidy(5 + (point[5] / far) * 76)} ${tidy(28 - (point[1] / high) * 23)}`).join("L")}`} data-way="" />
    </svg>
  );
}

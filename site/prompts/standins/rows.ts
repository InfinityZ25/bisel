import { columns } from "@bisel/react";

const HOUR = 3_600_000;
export const APIARIES = ["Orchard", "Heath", "Lime avenue"];
/** A row of values for each, all over the same hours. Made once: the chart works out a lot from them. */
const weighed = new Map(
  APIARIES.map((place, which) => [
    place,
    {
      names: Array.from({ length: 40 }, (_, hive) => `${place} ${hive + 1}`),
      data: columns({ start: Date.UTC(2026, 3, 1), step: HOUR }, Array.from({ length: 40 }, (_, hive) => Float32Array.from({ length: 183 * 24 }, (_, hour) => 1.6 * Math.sin(hour / 300 + which) - (hive % 19 === 7 && hour > 1500 ? 1.4 : 0) + 0.4 * Math.sin(hour / 7 + hive)))),
    },
  ]),
);
export const hives = (place: string) => weighed.get(place)!;

export const GAUGES = Array.from({ length: 24 }, (_, gauge) => `Gauge ${gauge + 1}`);
const quarters = { start: Date.UTC(2026, 10, 1), step: HOUR / 4 };
const flood = (at: number, late: number) => [500, 1450, 1900].reduce((sum, from) => sum + Math.max(0, Math.sin(Math.min(1, Math.max(0, (at - from - late) / 260)) * Math.PI)), 0);
const water = {
  rain: columns(quarters, [Float32Array.from({ length: 2880 }, (_, at) => 6 * flood(at * 1, -120))]),
  levels: columns(quarters, GAUGES.map((_, gauge) => Float32Array.from({ length: 2880 }, (_, at) => flood(at, gauge * 7.4)))),
};
export const river = () => water;

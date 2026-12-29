import type { CrossFilter } from "@bisel/react";

const STATIONS = ["Harbour", "Saltmarsh", "Quay", "Junction", "Pinefold", "Loom"];
const LINES = ["1 Harbour", "2 Coast", "3 Loom", "4 Hill", "5 Marsh", "6 Orchard", "7 Valley"];
const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = Array.from({ length: 24 }, (_, hour) => `${hour}`);

export const minutes = (value: number, decimals = 1) => `${value.toFixed(decimals)} min`;
export const percent = (value: number) => `${Math.round(value)}%`;
export const kilometres = (value: number) => `${Math.round(value)} km`;

export const questions: [words: string, filters: Record<string, CrossFilter>][] = [
  ["Evening peak", { hour: { only: [17] } }],
  ["Ten min late", { late: { from: 10, to: Infinity } }],
];
/** What a filter lets through, in words. */
export function saying(column: string, filter: CrossFilter): string {
  if ("these" in filter) return "Drawn round";
  if ("only" in filter) return filter.only.map((each) => ({ line: LINES, weekday: WEEK, hour: HOURS, from: STATIONS, to: STATIONS })[column]?.[each]).join(", ");
  const say = { departed: (at: number) => new Date(at).toDateString(), late: minutes, full: percent, far: kilometres }[column] ?? String;
  return `${say(filter.from)} to ${say(filter.to)}`;
}

const COUNT = 40_000;
const some = (at: number, by: number) => Math.abs(Math.sin(at * by)) ** 1.5;
const column = (value: (at: number) => number) => Float64Array.from({ length: COUNT }, (_, at) => value(at));
const dayOf = (at: number) => Math.floor((at / COUNT) * 365);
const hour = column((at) => 5 + Math.floor(some(at, 7.3) * 18));
/** Invented journeys, a column for each thing that's known. What has names is a number for each: its place among them. */
const journeys = {
  hour: { values: hour, names: HOURS },
  departed: column((at) => Date.UTC(2026, 0, 1 + dayOf(at), hour[at])),
  line: { values: column((at) => (at * 5) % 7), names: LINES },
  weekday: { values: column((at) => (dayOf(at) + 3) % 7), names: WEEK },
  from: { values: column((at) => (at * 11) % 6), names: STATIONS },
  to: { values: column((at) => (at * 11 + 1 + (at % 5)) % 6), names: STATIONS },
  late: column((at) => 14 * some(at, 3.1) ** 3 + (hour[at] === 17 ? 5 : 0)),
  full: column((at) => 20 + 60 * some(at, 5.7) + (hour[at] === 17 ? 25 : 0)),
  far: column((at) => 4 + 70 * some(at, 9.1)),
};
export type Journeys = typeof journeys;
export const allJourneys = async () => journeys;

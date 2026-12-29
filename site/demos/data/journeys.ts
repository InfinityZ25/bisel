import type { CrossFilter } from "@bisel/react";

import { bell, seeded } from "./random.js";

const DAY = 86_400_000;
const YEAR = Date.UTC(2026, 0, 1);
const COUNT = 250_000;

export const STATIONS = ["Old Harbour", "Saltmarsh", "Lantern Quay", "Weir Junction", "Pinefold", "Upper Loom", "Candle Street", "Kettlebeck", "Larkhollow", "Tanner’s Row", "Fennick", "Stonewold", "Bramble End", "Quarry Halt", "High Orchard", "Summit"];
/** Where each line stops, in order. */
const ROUTES: [name: string, stops: number[], often: number][] = [
  ["1 Harbour", [0, 2, 6, 9, 10], 16],
  ["2 Coast", [0, 1, 2, 4], 9],
  ["3 Loom", [5, 6, 9, 3, 7], 15],
  ["4 Hill", [6, 8, 14, 15], 6],
  ["5 Marsh", [1, 4, 3, 13], 7],
  ["6 Orchard", [9, 12, 14, 8], 8],
  ["7 Valley", [7, 3, 11, 10, 13], 12],
  ["8 Cliff", [2, 1, 12], 5],
  ["9 Ring", [6, 10, 11, 12, 8, 5], 14],
  ["10 Quarry", [13, 11, 9], 5],
  ["11 Night", [0, 6, 3, 15], 3],
];
export const LINES = ROUTES.map(([name]) => name);
export const WEEK = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export const HOURS = Array.from({ length: 24 }, (_, hour) => `${hour}`);
const day = (month: number, date: number) => Date.UTC(2026, month - 1, date);

export const minutes = (value: number, decimals = 1) => `${value.toFixed(decimals).replace(/^-(?=0\.?0*$)/, "").replace("-", "−")} min`;
export const percent = (value: number) => `${Math.round(value)}%`;
export const kilometres = (value: number) => `${Math.round(value)} km`;

/** Things worth asking, each as the filters that answer it. */
export const questions: [words: string, filters: Record<string, CrossFilter>][] = [
  ["Storm week", { departed: { from: day(11, 9), to: day(11, 14) } }],
  ["Weekday evenings", { weekday: { only: [0, 1, 2, 3, 4] }, hour: { only: [16, 17, 18] } }],
  ["Line 7 before June", { line: { only: [6] }, departed: { from: day(1, 1), to: day(6, 1) } }],
  ["Weir Junction in February", { from: { only: [3] }, departed: { from: day(2, 1), to: day(2, 24) } }],
  ["No seats", { full: { from: 100, to: Infinity } }],
];

const NAMES: Record<string, string[]> = { line: LINES, weekday: WEEK, hour: HOURS.map((hour) => `${hour}:00`), from: STATIONS.map((name) => `From ${name}`), to: STATIONS.map((name) => `To ${name}`) };
const dayAndMonth = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
/** What a filter lets through, in words. */
export function saying(column: string, filter: CrossFilter): string {
  if ("these" in filter) return "Drawn round";
  if ("only" in filter) {
    const chosen = [...filter.only].sort((one, other) => one - other);
    const names = chosen.map((each, place) => (place ? NAMES[column][each].replace(/^(From|To) /, "") : NAMES[column][each]));
    const last = chosen[chosen.length - 1];
    if (chosen.length > 1 && last - chosen[0] === chosen.length - 1) return `${names[0]} to ${column === "hour" ? `${last}:59` : names[names.length - 1]}`;
    return names.length > 2 ? `${names[0]} and ${names.length - 1} more` : names.join(", ");
  }
  const { from, to } = filter;
  if (column === "departed") return `${dayAndMonth.format(from)} to ${dayAndMonth.format(to - 1)}`;
  const say = { late: (value: number) => minutes(value, value % 1 ? 1 : 0), full: percent, far: kilometres }[column] ?? String;
  return `${from === -Infinity ? `under ${say(to)}` : to === Infinity ? `over ${say(from)}` : `${say(from)} to ${say(to)}`} ${{ late: "late", full: "full" }[column] ?? ""}`.trim();
}

const pick = (random: () => number, weights: readonly number[]) => {
  let left = random() * weights.reduce((sum, each) => sum + each, 0);
  return Math.max(0, weights.findIndex((each) => (left -= each) < 0));
};
const WORKDAY = [1, 0, 0, 0, 1, 5, 14, 27, 24, 13, 10, 10, 12, 12, 12, 14, 21, 28, 22, 13, 9, 7, 5, 3];
const WEEKEND = [4, 2, 1, 0, 0, 1, 3, 5, 8, 12, 15, 16, 16, 15, 15, 14, 14, 13, 12, 10, 9, 8, 7, 6];

const make = () => ({
  departed: new Float64Array(COUNT), line: new Uint8Array(COUNT), weekday: new Uint8Array(COUNT), hour: new Uint8Array(COUNT), from: new Uint8Array(COUNT), to: new Uint8Array(COUNT),
  /** Minutes late, how much of the seats is taken in per cent, and how far it went. */
  late: new Float32Array(COUNT), full: new Float32Array(COUNT), far: new Float32Array(COUNT),
});
type Made = ReturnType<typeof make>;

/** A quarter of a million journeys on a railway that nobody has built, a year of them. Made a few at a time, so the page can be used meanwhile. */
function journeys(): Promise<Made> {
  const all = make();
  const random = seeded(1825);
  const near = bell(random);
  const often = ROUTES.map(([, , each]) => each);
  // Not every day is as busy, nor goes as well.
  const busy = Array.from({ length: 365 }, (_, date) => ((date + 3) % 7 > 4 ? 0.62 : 1) * (0.9 + 0.2 * random()) * (date > 194 && date < 236 ? 0.72 : 1));
  const rough = Array.from({ length: 365 }, () => Math.max(0, near() * 1.6));
  // Told from the crowd, one thing at a time: a storm, a new timetable, a signal, and too few carriages at six.
  const STORM = [312, 313, 314, 315, 316];
  const until = busy.map(((sum) => (each: number) => (sum += each))(0));
  let date = 0;
  // In the order they left, as a railway would write them down.
  const one = (index: number) => {
    while (date < 364 && until[date] < ((index + 0.5) / COUNT) * until[364]) date += 1;
    const weekday = (date + 3) % 7;
    const hour = pick(random, weekday > 4 ? WEEKEND : WORKDAY);
    const line = hour < 5 || (hour > 22 && random() < 0.6) ? 10 : pick(random, often);
    const stops = ROUTES[line][1];
    const first = Math.floor(random() * stops.length);
    const last = (first + 1 + Math.floor(random() ** 1.4 * (stops.length - 1))) % stops.length;
    const peak = weekday < 5 ? Math.exp(-(((hour - 7.6) / 1.4) ** 2)) + 1.05 * Math.exp(-(((hour - 17.4) / 1.7) ** 2)) : 0.35 * Math.exp(-(((hour - 13) / 4) ** 2));
    const seats = Math.abs(24 + 58 * peak + near() * 42 + (line === 2 ? 16 * peak : 0) - (line === 10 ? 12 : 0) - 2) + 2;
    // Past a full train it gets hard to get on.
    const full = seats > 110 ? 110 + (seats - 110) * 0.55 : seats;
    let mean = 1.7 + rough[date] - (line === 10 ? 0.7 : 0);
    if (STORM.includes(date) && [1, 4, 7].includes(line)) mean += [9, 26, 34, 24, 8][STORM.indexOf(date)];
    else if (STORM.includes(date)) mean += 2.5;
    if (line === 2 && weekday < 5 && hour >= 16 && hour < 19) mean += 10;
    if (line === 6 && date < 151) mean += 5.5;
    const [from, to] = [stops[first], stops[last]];
    if (date > 31 && date < 54 && (from === 3 || to === 3)) mean += 14;
    if (full > 92) mean += (full - 92) * 0.2;
    all.departed[index] = YEAR + date * DAY + hour * 3_600_000 + Math.floor(random() * 60) * 60_000;
    all.line[index] = line;
    all.weekday[index] = weekday;
    all.hour[index] = hour;
    all.from[index] = from;
    all.to[index] = to;
    const late = near() * 2.6 - 0.2 - Math.log(1 - random() * 0.9995) * mean;
    // They leave a little early now and then, and after an hour and a half another train is sent.
    all.late[index] = late < -2.5 ? -2.5 + (late + 2.5) * 0.35 : late > 90 ? 90 + (late - 90) * 0.25 : late;
    all.full[index] = full;
    all.far[index] = Math.max(2, Math.abs(last - first) * (line === 1 || line === 3 ? 19 : 11) + near() * 7 + ((from * 7 + to * 3) % 9));
  };
  return new Promise((done) => {
    let next = 0;
    const some = () => {
      for (const end = Math.min(COUNT, next + 15_000); next < end; next += 1) one(next);
      if (next < COUNT) setTimeout(some, 4);
      else done(all);
    };
    some();
  });
}
/** By column, and what's a number and has a name with its names. */
const named = (all: Made) => ({ ...all, line: { values: all.line, names: LINES }, weekday: { values: all.weekday, names: WEEK }, hour: { values: all.hour, names: HOURS }, from: { values: all.from, names: STATIONS }, to: { values: all.to, names: STATIONS } });
export type Journeys = ReturnType<typeof named>;
let made: Promise<Journeys> | null = null;
export const allJourneys = () => (made ??= journeys().then(named));

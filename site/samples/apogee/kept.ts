import { useSyncExternalStore } from "react";

import type { Pace } from "./run.js";
import { rocketOf, rockets, type RocketId } from "./rockets.js";
import { reasons, type Flight } from "./report.js";

/* What it remembers from one visit to the next. Whatever's in there that it doesn't recognise, it leaves out. */

export type Kept = { flights: Flight[]; /** How many there have ever been. */ count: number; rocket: RocketId; cargo: Partial<Record<RocketId, number>>; /** The most each has had to orbit, in kilograms. */ best: Partial<Record<RocketId, number>>; /** How fast the count goes, and how fast the second stage does. */ pace: Pace; aloft: Pace };

const KEY = "bisel-apogee";
const VERSION = 2;
const MOST = 30;
const nothing: Kept = { flights: [], count: 0, rocket: "thimble", cargo: {}, best: {}, pace: 4, aloft: 16 };

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const areNumbers = (value: unknown, many: number) => Array.isArray(value) && value.length === many && value.every(isNumber);
const numbers = ["id", "time", "cargo", "seed", "strain", "felt", "holds", "left", "battery", "wind"] as const;
const isFlight = (value: unknown): value is Flight => {
  const it = value as Flight;
  return (
    Boolean(it) && typeof it === "object" && numbers.every((name) => isNumber(it[name])) && rockets.some(({ id }) => id === it.rocket) && Array.isArray(it.overruled) &&
    Array.isArray(it.points) && it.points.every((point) => areNumbers(point, 7)) && Array.isArray(it.marks) && it.marks.every((mark) => typeof mark?.name === "string" && isNumber(mark.time)) &&
    (it.ended === "scrubbed" || (it.ended === "orbit" && areNumbers(it.orbit, 2)) || (it.ended === "lost" && Object.hasOwn(reasons, String(it.cause))))
  );
};

export function readKept(text: string | null): Kept {
  try {
    const said = JSON.parse(text ?? "") as Partial<Kept> & { version?: number };
    if (said?.version !== VERSION) return nothing;
    const flights = Array.isArray(said.flights) ? said.flights.filter(isFlight).slice(0, MOST) : [];
    /** As much as there is of it, and no more than each can lift. */
    const loads = (of: Kept["cargo"] | undefined) => Object.fromEntries(rockets.flatMap(({ id, cargo: [least, , most] }) => (isNumber(of?.[id]) ? [[id, Math.min(most, Math.max(least, of[id]))]] : [])));
    const pace = (value: unknown, other: Pace) => ([1, 4, 16] as const).find((each) => each === value) ?? other;
    return { flights, count: Math.max(flights.length, isNumber(said.count) ? said.count : 0), rocket: rocketOf(String(said.rocket)).id, cargo: loads(said.cargo), best: loads(said.best), pace: pace(said.pace, 4), aloft: pace(said.aloft, 16) };
  } catch {
    return nothing;
  }
}

let kept: Kept | null = null;
const listeners = new Set<() => void>();
export const getKept = (): Kept => {
  if (kept) return kept;
  try {
    kept = readKept(localStorage.getItem(KEY));
  } catch {
    kept = nothing;
  }
  return kept;
};
export function keep(part: Partial<Kept>) {
  kept = { ...getKept(), ...part };
  try {
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, ...kept }));
  } catch {
    // Full, or not allowed. It's remembered for as long as the page is open.
  }
  listeners.forEach((listener) => listener());
}
export function keepFlight(flight: Flight) {
  const { flights, count, best } = getKept();
  keep({ flights: [flight, ...flights].slice(0, MOST), count: count + 1, best: flight.ended === "orbit" ? { ...best, [flight.rocket]: Math.max(flight.cargo, best[flight.rocket] ?? 0) } : best });
}

const watch = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
export const useKept = () => useSyncExternalStore(watch, getKept, () => nothing);

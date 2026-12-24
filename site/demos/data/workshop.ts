import { bell, seeded } from "./random.js";

const MINUTE = 60_000;
/** Ten weeks from a Monday, by the minute. */
export const OPENED = Date.UTC(2026, 8, 7);
export const COUNT = 70 * 1440;

const kinds: [name: string, many: number, idle: number, busy: number][] = [["Band saw", 6, 24, 27], ["Planer", 5, 26, 24], ["Lathe", 6, 23, 20], ["Router", 5, 25, 30], ["Extractor", 4, 28, 22], ["Sander", 6, 22, 24], ["Kiln fan", 4, 36, 14], ["Compressor", 4, 33, 21]];
export const machines = kinds.flatMap(([name, many]) => Array.from({ length: many }, (_, index) => `${name} ${index + 1}`));

/**
 * How warm the main bearing of each machine is, in degrees. They warm up as
 * they work and cool down at night: all but one, whose bearing is wearing out,
 * so for the last three weeks it has been a little warmer each day, and never
 * quite cold in the morning.
 */
export function warmth(machine: number): Float32Array {
  const random = seeded(4099 + machine * 7919);
  const noise = bell(random);
  let left = machine;
  const [, , idle, busy] = kinds.find(([, many]) => (left -= many) < 0)!;
  const rest = idle + random() * 4;
  const work = busy * (0.75 + random() * 0.4);
  const starts = 6.7 + random() * 0.8;
  const ends = 16.3 + random() * 1.2;
  const worn = machines[machine] === "Band saw 4";
  const out = new Float32Array(COUNT);
  let warm = rest;
  let load = 0;
  let flutter = 0;
  for (let index = 0; index < COUNT; index += 1) {
    const day = Math.floor(index / 1440);
    const clock = (index % 1440) / 60;
    if (index % 23 === 0) load = day % 7 < 5 && clock > starts && clock < ends && !(clock > 12 && clock < 12.7) ? 0.45 + random() * 0.75 : day % 7 === 5 && clock > 8 && clock < 12 && machine % 3 === 0 ? 0.4 : 0;
    const room = 2.4 * Math.sin(((clock - 9) / 24) * 2 * Math.PI) - 0.045 * day;
    const wear = worn ? Math.max(0, day - 47 + clock / 24) * 0.92 : 0;
    const goal = rest + room + load * work + wear;
    // It cools more slowly than it warms.
    warm += (goal - warm) / (goal > warm ? 38 : worn ? 95 + wear * 16 : 95);
    flutter += (noise() * 0.9 - flutter) / 4;
    out[index] = warm + flutter * (0.4 + load);
  }
  return out;
}
export const minutes = { start: OPENED, step: MINUTE };

/** All of them, a few at a time, so the page goes on answering while they're made. */
export async function allWarmth(stopped: () => boolean): Promise<Float32Array[] | null> {
  const all: Float32Array[] = [];
  for (let machine = 0; machine < machines.length; machine += 1) {
    if (machine % 4 === 0) await new Promise((resolve) => setTimeout(resolve));
    if (stopped()) return null;
    all.push(warmth(machine));
  }
  return all;
}

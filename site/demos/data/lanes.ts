import { bell, once, seeded } from "./random.js";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const VISIT = ["Waits", "With a nurse", "Looked at", "On a ward"];
const START = Date.UTC(2026, 9, 5);
export const visitsFrom = START;
/** Six thousand visits to an emergency department in a week. Each waits, is seen, and goes home or stays; at eight in the evening on Wednesday the scanner breaks for five hours. */
export const visits = once(() => {
  const random = seeded(4711);
  const near = bell(random);
  const count = 6000;
  const busy = (hour: number) => 0.35 + 0.65 * Math.exp(-(((hour - 11) / 4.4) ** 2)) + 0.75 * Math.exp(-(((hour - 19) / 3.4) ** 2));
  const [lane, from, to, kind]: number[][] = [[], [], [], []];
  const [came, waited, stayed] = [new Float64Array(count), new Float64Array(count), new Float64Array(count)];
  const [down, up] = [START + 2 * DAY + 20 * HOUR, START + 3 * DAY + HOUR];
  for (let one = 0; one < count; one += 1) {
    let at = 0;
    do at = random() * 7 * 24; while (random() > busy(at % 24) / 1.6);
    came[one] = START + at * HOUR;
    let now = came[one];
    const add = (what: number, minutes: number) => {
      lane.push(one);
      from.push(now);
      now += Math.max(4, minutes) * MINUTE;
      to.push(now);
      kind.push(what);
    };
    const wait = 14 + 62 * busy(at % 24) * random() ** 1.6;
    // Whoever is waiting for a scan while there's none waits until there is.
    const stuck = came[one] > down - 40 * MINUTE && came[one] < up && random() < 0.72;
    add(0, stuck ? (up - came[one]) / MINUTE + random() * 70 : wait);
    waited[one] = now - came[one];
    add(1, 11 + near() * 6);
    add(2, 46 + near() * 34);
    if (random() < 0.17) add(3, 60 * (9 + random() * 34));
    stayed[one] = now - came[one];
  }
  return { spans: { lane: Uint32Array.from(lane), from: Float64Array.from(from), to: Float64Array.from(to), kind: Uint8Array.from(kind) }, count, came, waited, stayed, down, up };
});

export const TRADES = ["Ground", "Timber", "Roof", "Pipes and wires", "Inside"];
const DAYS = Date.UTC(2026, 2, 2);
type Job = [name: string, ...[kind: number, from: number, days: number][]];
const JOBS: Job[] = [
  ["Clear the site", [0, 0, 5]], ["Footings", [0, 5, 9]], ["Drains", [3, 9, 6]], ["Slab", [0, 16, 4]], ["Frame", [1, 22, 17]], ["Rafters", [1, 36, 9]],
  ["Slates", [2, 45, 12], [2, 61, 3]], ["Windows", [1, 49, 8]], ["Pipes", [3, 47, 11], [3, 82, 5]], ["Wires", [3, 53, 12], [3, 88, 4]],
  ["Lime plaster", [4, 66, 14]], ["Floors", [4, 81, 9]], ["Kitchen", [4, 90, 7]], ["Doors", [1, 88, 6]], ["Paint", [4, 95, 10]],
];
export const jobs = {
  names: JOBS.map(([name]) => name),
  spans: (() => {
    const all = JOBS.flatMap(([, ...parts], lane) => parts.map(([kind, from, days]) => ({ lane, kind, from: DAYS + from * DAY, to: DAYS + (from + days) * DAY })));
    return { lane: all.map(({ lane }) => lane), from: all.map(({ from }) => from), to: all.map(({ to }) => to), kind: all.map(({ kind }) => kind) };
  })(),
  marks: [{ at: DAYS + 45 * DAY, name: "Under a roof" }, { at: DAYS + 57 * DAY, to: DAYS + 61 * DAY, name: "Storm" }, { at: DAYS + 105 * DAY, name: "The keys" }],
};

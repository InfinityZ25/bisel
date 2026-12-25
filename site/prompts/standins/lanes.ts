const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const START = Date.UTC(2026, 9, 5);
export const VISIT = ["Waits", "Looked at"];
const count = 1000;
const down = START + 2.8 * DAY;
const up = START + 3 * DAY;
const lanes = Array.from({ length: count }, (_, lane) => lane);
const came = lanes.map((lane) => START + (lane / count) * 7 * DAY);
/** Whoever came while the scanner was broken waits until it works again. */
const waited = came.map((at, lane) => (at > down && at < up ? up - at : (0.2 + (lane % 7) / 10) * HOUR));
const stayed = waited.map((wait, lane) => wait + (1 + (lane % 5)) * HOUR);
/** A column for each: whose lane, from when to when, and which kind. Two stretches for everybody. */
const spans = { lane: lanes.flatMap((lane) => [lane, lane]), from: lanes.flatMap((lane) => [came[lane], came[lane] + waited[lane]]), to: lanes.flatMap((lane) => [came[lane] + waited[lane], came[lane] + stayed[lane]]), kind: lanes.flatMap(() => [0, 1]) };
export const visits = () => ({ spans, count, came, waited, stayed, down, up });
export const TRADES = ["Ground", "Timber", "Roof"];
export const jobs = {
  names: ["Footings", "Frame", "Slates"],
  // The slates stopped for a storm, so they have two.
  spans: { lane: [0, 1, 2, 2], from: [0, 9, 26, 42].map((day) => START + day * DAY), to: [9, 26, 38, 45].map((day) => START + day * DAY), kind: [0, 1, 2, 2] },
  marks: [{ at: START + 38 * DAY, to: START + 42 * DAY, name: "Storm" }],
};

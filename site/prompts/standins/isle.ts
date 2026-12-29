import type { AtlasArea, AtlasPoint } from "@bisel/react";

/** An invented island: each parish by its corners, x, y, x, y, and those that touch share theirs. */
const all: [name: string, people: number, outline: number[]][] = [
  ["Black Tarn", 190, [0, 40, 90, 0, 170, 60, 150, 140, 40, 150]], ["Eastness", 780, [90, 0, 240, 10, 280, 90, 170, 60]], ["Marrick", 620, [40, 150, 150, 140, 160, 230, 60, 250]],
  ["Old Town", 6900, [150, 140, 170, 60, 230, 76, 225, 150]], ["Quayside", 7800, [230, 76, 280, 90, 300, 160, 225, 150]], ["Southend", 4700, [150, 140, 225, 150, 300, 160, 260, 230, 160, 230]],
];
const areas = all.map(([name, , outline]): AtlasArea => ({ id: name, name, outline }));
export const isle = () => areas;
export const people = all.map(([, many]) => many);
/** Which share of each said yes. */
export const bridge = [0.31, 0.38, 0.35, 0.64, 0.61, 0.6];
export const HOURS = 6;
export const FALLEN = { x: 90, y: 90 };
/** Which share of the homes in each had no light, hour by hour. */
const hours = Array.from({ length: HOURS + 1 }, (_, hour) => [1, 0.6, 0.7, 0.5, 0.3, 0.2].map((share, at) => (hour ? Math.max(0, share - ((hour - 1) * (at + 1)) / 9) : 0)));
export const dark = () => hours;
export const stations: AtlasPoint[] = [{ name: "Tarn Head", x: 90, y: 90, size: 900, kind: 1 }, { name: "Quay Street", x: 255, y: 120, size: 9200, kind: 0 }];
/** A column for each thing that's known of a fox. */
const seen = { parish: { values: Uint8Array.from({ length: 6000 }, (_, fox) => (fox * 7) % 6), names: all.map(([name]) => name) }, hour: Float32Array.from({ length: 6000 }, (_, fox) => ((fox * 7) % 6 > 2 ? 22 + ((fox * 13) % 50) / 10 : 4 + ((fox * 17) % 40) / 10) % 24) };
export const foxes = () => seen;

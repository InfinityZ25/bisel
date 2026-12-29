import type { AtlasArea, AtlasPoint } from "@bisel/react";

import { parishes } from "./land.js";
import { bell, once, seeded } from "./random.js";

/* Skerrow, an island that isn't anywhere, with twenty-two parishes. The town is in the south-east, and nearly everybody lives there. */

type Parish = [name: string, x: number, y: number, people: number];
const PARISHES: Parish[] = [
  ["Northmoor", 250, 120, 410], ["Cape Hollin", 400, 78, 260], ["Ashrigg", 560, 130, 520], ["Whinfell", 160, 235, 380],
  ["Black Tarn", 330, 240, 190], ["Skelder", 480, 235, 340], ["Eastness", 650, 235, 780], ["Low Fen", 105, 360, 460],
  ["Marrick", 245, 360, 620], ["Thornhope", 395, 355, 540], ["Birkdale", 540, 345, 1_150], ["Saltby", 690, 350, 1_900],
  ["Westing", 150, 480, 700], ["Corran", 300, 480, 880], ["Millbeck", 430, 470, 1_480],
  ["Old Town", 545, 452, 6_900], ["Quayside", 618, 446, 7_800], ["Castlegate", 585, 508, 6_100], ["The Shambles", 652, 505, 5_600],
  ["Fairholm", 505, 530, 5_200], ["Southend", 590, 575, 4_700], ["Langness", 385, 580, 1_020],
];
const SEA: [number, number][] = [[250, -40], [400, -60], [570, -20], [90, 90], [700, 90], [30, 230], [800, 220], [-30, 380], [830, 370], [20, 540], [160, 620], [280, 660], [400, 720], [520, 690], [640, 690], [735, 600], [770, 480]];

export const people = PARISHES.map(([, , , many]) => many);
export const isle = once((): AtlasArea[] => {
  const outlines = parishes(PARISHES.map(([, x, y]) => [x, y] as const), SEA, 5);
  return PARISHES.map(([name], index) => ({ id: name, name, outline: outlines[index] }));
});

/** How many of every hundred said yes to a bridge to the mainland: the town did, and nobody else. */
export const bridge = PARISHES.map(([, x, y, many], index) => {
  const wobble = (((index * 0.618) % 1) - 0.5) * 11;
  return Math.round((many > 4000 ? 62 : 30 + Math.max(0, 14 - Math.hypot(x - 590, y - 500) / 24)) + wobble) / 100;
});

/** The night a line came down on Black Tarn: which share of the homes had no light, hour by hour. */
export const FALLEN = { x: 352, y: 262 };
export const HOURS = 9;
export const dark = once(() => {
  const crews = PARISHES.map(([, x, y, many]) => 1.6 + 6.4 * (1 - Math.min(1, many / 5000)) * (1 - Math.hypot(x - 590, y - 500) / 900) + (((x * 7 + y * 3) % 10) / 10) * 1.2);
  return Array.from({ length: HOURS + 1 }, (_, hour) => PARISHES.map(([, x, y], index) => {
    const near = Math.max(0, 1 - Math.hypot(x - FALLEN.x, y - FALLEN.y) / 430);
    if (hour === 0) return 0;
    const back = hour <= 1 ? 1 : Math.max(0, 1 - (hour - 1) / crews[index]);
    return Math.round(near ** 0.7 * back * 100) / 100;
  }));
});
/** Where the power comes through, and how many homes hang on each. */
export const stations: AtlasPoint[] = [
  { name: "Tarn Head", x: 352, y: 262, size: 900, kind: 1 }, { name: "Quay Street", x: 610, y: 462, size: 9_200, kind: 0 }, { name: "Castle Hill", x: 578, y: 520, size: 7_400, kind: 0 },
  { name: "Millbeck Lane", x: 438, y: 486, size: 2_600, kind: 0 }, { name: "Ness Road", x: 668, y: 330, size: 2_100, kind: 0 }, { name: "Marrick Cross", x: 232, y: 372, size: 1_300, kind: 0 }, { name: "Ashrigg", x: 548, y: 150, size: 800, kind: 0 },
];

/** Foxes seen in a year: in the town at night, in the hills at dawn. */
export const foxes = once(() => {
  const random = seeded(77);
  const near = bell(random);
  const where = PARISHES.map(([, , , many]) => 260 + many ** 0.78 * 1.7);
  const all = where.reduce((sum, each) => sum + each, 0);
  const count = 24_000;
  const [parish, hour, month] = [new Uint8Array(count), new Float32Array(count), new Uint8Array(count)];
  for (let fox = 0; fox < count; fox += 1) {
    let left = random() * all;
    let at = 0;
    while (left > where[at] && at < where.length - 1) left -= where[at++];
    parish[fox] = at;
    const town = PARISHES[at][3] > 4000;
    const later = town ? 23.4 + near() * 4.6 : random() < 0.62 ? 6 + near() * 2.6 : 19.5 + near() * 3.2;
    hour[fox] = (later + 24) % 24;
    // Cubs come out in May, and are heard of until August.
    month[fox] = Math.floor(random() < 0.45 ? (5.6 + near() * 2.6 + 12) % 12 : random() * 12);
  }
  return { parish: { values: parish, names: PARISHES.map(([name]) => name) }, hour, month: { values: month, names: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] } };
});

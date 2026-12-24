import { bell, once, seeded } from "./random.js";

const DAY = 86_400_000;
const MINUTE = 60_000;
/** The first of January of a year that begins on a Thursday. */
export const YEAR = Date.UTC(2026, 0, 1);
const weekdayOf = (day: number) => (day + 4) % 7;
const hump = (at: number, middle: number, wide: number) => Math.exp(-(((at - middle) / wide) ** 2));

/** The hours of a clock nobody changes, by the names people give them. */
export const hours = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:00`);
const HOLIDAYS = new Set([0, 5, 92, 95, 120, 226, 304, 341, 358, 359]);
/** What a small town draws in kilowatts, an hour to a row and a day to a column. People go by the clock on the wall, which goes forward on the last Sunday of March and back on the last of October. */
export const electricity = once(() => {
  const random = seeded(31);
  const near = bell(random);
  const values = new Float32Array(24 * 365);
  let warmth = 0;
  for (let day = 0; day < 365; day += 1) {
    const winter = 0.5 + 0.5 * Math.cos(((day - 18) / 365) * 2 * Math.PI);
    warmth = warmth * 0.86 + near() * 0.16;
    const cold = Math.max(0, winter + warmth);
    const summer = day >= 87 && day < 297 ? 1 : 0;
    const weekday = weekdayOf(day);
    const rest = weekday === 0 || weekday === 6 || HOLIDAYS.has(day);
    // The works in the valley shut for two weeks in August, and everybody's away.
    const shut = day >= 215 && day < 229;
    const dusk = 21 - winter * 4.4;
    for (let hour = 0; hour < 24; hour += 1) {
      const wall = hour + summer;
      const morning = rest ? hump(wall, 10.2, 2.6) * 170 : hump(wall, 7.6, 1.5) * 260;
      const work = rest || shut ? 0 : (1 / (1 + Math.exp(-(wall - 7.4) * 2.2)) - 1 / (1 + Math.exp(-(wall - 17.2) * 1.8))) * 210;
      const evening = hump(wall, 19.6, 2.1) * (rest ? 250 : 300) * (0.62 + winter * 0.5);
      const lights = (hour >= dusk && wall < 23.4 ? 1 : 0) * 95;
      const heat = cold * 230 * (0.72 + 0.28 * hump(wall, 7, 3.4));
      values[hour * 365 + day] = (180 + morning + work + evening + lights + heat) * (shut ? 0.8 : 1) * (1 + near() * 0.07);
    }
  }
  // The night of the storm the line came down.
  for (let hour = 3; hour < 14; hour += 1) values[hour * 365 + 318] = hour < 11 ? 0 : 160;
  return values;
});

const GROWS: [family: string[], likes: number][] = [
  [["Reed", "Water mint", "Marsh marigold", "Yellow flag", "Purple loosestrife", "Bogbean", "Tufted sedge"], 0],
  [["Thyme", "Quaking grass", "Cowslip", "Salad burnet", "Rock rose", "Carline thistle", "Lady’s bedstraw", "Horseshoe vetch"], 1],
  [["Wood anemone", "Dog’s mercury", "Bluebell", "Ramsons", "Wood sorrel", "Yellow archangel"], 2],
  [["Heather", "Bilberry", "Tormentil", "Mat grass", "Heath bedstraw", "Sheep’s sorrel"], 3],
  [["White clover", "Ryegrass", "Dandelion", "Daisy", "Creeping buttercup", "Yarrow", "Ribwort"], 4],
];
/** Sixty-four meadows and how much of each is covered by which of thirty-four plants, in the order someone walked them. */
export const meadows = once(() => {
  const random = seeded(553);
  const near = bell(random);
  const plants = GROWS.flatMap(([names, likes]) => names.map((name) => ({ name, likes }))).map((plant) => ({ plant, by: random() })).sort((one, other) => one.by - other.by).map(({ plant }) => plant);
  const fields = Array.from({ length: 64 }, (_, index) => {
    const ground = Math.floor(random() * 5);
    // One in five lies between two grounds.
    return { name: `Meadow ${index + 1}`, ground, also: random() < 0.2 ? Math.floor(random() * 5) : ground };
  });
  const values = new Float32Array(fields.length * plants.length);
  fields.forEach((field, row) => plants.forEach((plant, column) => {
    const at = plant.likes === field.ground ? 1 : plant.likes === field.also ? 0.6 : 0.07;
    values[row * plants.length + column] = Math.max(0, Math.round((at * (34 + near() * 34) + near() * 5) * (random() < 0.12 ? 0.2 : 1)));
  }));
  return { fields: fields.map(({ name }) => name), plants: plants.map(({ name }) => name), values };
});

/** Those who joined a climbing hall in each of eighteen weeks, and what share of them came in every week since. NaN is what hasn't been yet. */
export const comers = once(() => {
  const random = seeded(96);
  const near = bell(random);
  const WEEKS = 18;
  const joined = Array.from({ length: WEEKS }, () => 40 + Math.round(random() * 70));
  const values = new Float32Array(WEEKS * WEEKS).fill(Number.NaN);
  for (let group = 0; group < WEEKS; group += 1)
    for (let week = 0; week < WEEKS - group; week += 1) {
      // From the ninth group on somebody climbs with them on the first four evenings.
      const helped = group >= 8;
      const stays = week === 0 ? 1 : (helped ? 0.42 : 0.2) + (helped ? 0.4 : 0.5) * Math.exp(-week / (helped ? 3.6 : 1.7));
      const flooded = group + week === 12 ? 0.22 : 1;
      const share = week === 0 ? 1 : Math.min(1, stays * flooded * (1 + near() * 0.09));
      values[group * WEEKS + week] = Math.round(share * joined[group]) / joined[group];
    }
  return { values, joined, weeks: WEEKS };
});

/** People who cycled over a bridge, for each day of a year. */
export const crossings = once(() => {
  const random = seeded(1204);
  const near = bell(random);
  let dry = 0.6;
  return Float32Array.from({ length: 365 }, (_, day) => {
    dry = dry * 0.62 + (random() < 0.34 ? 0.05 : 0.38);
    const warm = 0.5 - 0.5 * Math.cos(((day - 12) / 365) * 2 * Math.PI);
    const weekday = weekdayOf(day);
    const goes = HOLIDAYS.has(day) ? 0.4 : weekday === 0 ? 0.52 : weekday === 6 ? 0.68 : 1;
    // On the second Sunday of June it's shut to cars.
    if (day === 164) return 9120;
    return Math.round(Math.max(60, (900 + warm * 3600) * goes * (0.35 + dry * 0.72) * (1 + near() * 0.2)));
  });
});

export const ROAD = { posts: 480, minutes: 1440, start: Date.UTC(2026, 9, 7), step: MINUTE };
/** The posts along a road, a hundred metres apart. */
export const posts = Array.from({ length: ROAD.posts }, (_, post) => `km ${post / 10}`);
/**
 * Seconds lost in each kilometre of a road, by the minute through a day, from
 * 480 posts: nearly seven hundred thousand figures. Where it's full, people
 * brake because the one in front did, and that runs back up the road against
 * the traffic at the pace of a bicycle.
 */
export const road = once(() => {
  const random = seeded(8086);
  const near = bell(random);
  const { posts, minutes } = ROAD;
  const values = new Float32Array(posts * minutes);
  for (let index = 0; index < values.length; index += 1) values[index] = 2 + random() * 6;
  const slow = (post: number, minute: number, by: number) => {
    if (post >= 0 && post < posts && minute >= 0 && minute < minutes) values[post * minutes + minute] += by;
  };
  // Where it narrows, or something lies on it: from when, until when, and how bad.
  const jams = [
    { post: 372, from: 396, to: 590, bad: 1.5, every: 9 },
    { post: 214, from: 414, to: 566, bad: 1.1, every: 12 },
    { post: 452, from: 420, to: 520, bad: 0.8, every: 10 },
    { post: 398, from: 716, to: 832, bad: 0.7, every: 16 },
    { post: 288, from: 975, to: 1090, bad: 1.9, every: 7 },
    { post: 440, from: 985, to: 1168, bad: 1.4, every: 10 },
    { post: 126, from: 1000, to: 1132, bad: 1.2, every: 9 },
  ];
  for (const { post, from, to, bad, every } of jams) {
    const full = (minute: number) => Math.max(0, Math.min(1, (minute - from) / 24, (to - minute) / 30));
    for (let minute = from; minute < to; minute += 1) for (let back = 0; back < 130; back += 1) slow(post - back, minute, 34 * bad * full(minute) * Math.max(0, 1 - back / (26 + 100 * full(minute))));
    for (let start = from + 6; start < to; start += every * (0.6 + random() * 0.8)) {
      const strong = bad * full(start) * (90 + random() * 190);
      const lives = 34 + random() * 78;
      const pace = 2.5 + near() * 0.35;
      const wide = 1.2 + random() * 1.7;
      for (let back = 0; back < lives * pace; back += 1) {
        // It grows as it goes back, and dies where the road is empty again.
        const gone = back / pace;
        const now = strong * Math.min(1, 0.35 + gone / 14) * Math.min(1, (lives - gone) / 12);
        const at = start + gone + Math.sin(back / 17 + start) * 0.8;
        for (let off = -6; off <= 6; off += 1) slow(post - back, Math.round(at) + off, now * hump(Math.round(at) + off, at, wide));
      }
    }
  }
  return values;
});
export { DAY };

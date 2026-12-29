import { columns } from "@bisel/react";

import { bell, once, seeded } from "./random.js";

const HOUR = 3_600_000;
const HIVES = 40;

/** Where the hives stand. */
export const APIARIES = ["Orchard", "Heath", "Lime avenue", "Mill bank", "Quarry"];
const SPRING = Date.UTC(2026, 3, 1);
const HOURS = 183 * 24;

/** What there is to bring home: when it's best, for how many days, and how many kilos a day. */
const BLOOM = [
  [[24, 8, 2.6], [74, 9, 0.9], [92, 7, 0.8]],
  [[30, 9, 0.8], [79, 9, 1.1], [140, 11, 2.3]],
  [[27, 8, 1], [81, 8, 3], [118, 8, 0.5]],
  [[22, 9, 1.3], [58, 9, 1.4], [98, 10, 0.9]],
  [[36, 10, 1], [66, 8, 1.2], [122, 12, 1.1]],
];
/** Days on which nobody flies, for all of them. */
const wet = once(() => {
  const near = bell(seeded(77));
  let drift = 0.1;
  return Float32Array.from({ length: HOURS }, (_, hour) => {
    drift += near() * 0.055 - (drift - 0.1) * 0.011;
    return Math.min(1, Math.max(0, drift * 1.5)) + (hour > 47 * 24 && hour < 52.5 * 24 ? Math.min(1, (hour - 47 * 24) / 20) : 0);
  });
});

const hivesOf = APIARIES.map((place, which) => once(() => {
  const random = seeded(903 + which * 37);
  const near = bell(random);
  const rain = wet();
  const names = Array.from({ length: HIVES }, (_, index) => `${place} ${index + 1}`);
  const taken = (100 + which * 2) * 24;
  const values = names.map((_, index) => {
    const strong = 0.65 + 0.6 * random();
    // Which of them it happens to is told by where they stand, so that every place has some.
    const swarm = index % 7 === 3 ? Math.floor(43 + random() * 40) * 24 + 11 : -1;
    const lost = index % 19 === 7 ? (62 + random() * 34) * 24 : Number.POSITIVE_INFINITY;
    const robbed = index % 23 === 16 ? (124 + random() * 34) * 24 : -1;
    const silent = index % 13 === 9 ? Math.floor((20 + random() * 130) * 24) : -1;
    const back = silent + (2 + random() * 7) * 24;
    let wander = 0;
    return Float32Array.from({ length: HOURS }, (_, hour) => {
      wander += near() * 0.1 - wander * 0.03;
      const day = hour / 24;
      if ((hour >= silent && hour < back && silent > 0) || (hour >= taken && hour < taken + 26)) return Number.NaN;
      let power = strong;
      let more = 0;
      // Half of them leave at noon with their fill of honey, and those that stay are few for weeks.
      if (swarm > 0 && hour >= swarm) {
        power *= 1 - 0.75 * Math.exp((swarm - hour) / 520);
        if (hour < swarm + 24) more -= 2.7;
      }
      // Without a queen there are fewer every day, and they eat what there is.
      if (hour > lost) {
        const gone = Math.min(1, (hour - lost) / 500);
        power *= 1 - gone;
        more -= gone * 0.75;
      }
      if (robbed > 0 && hour > robbed && hour < robbed + 150) more -= 2.6 * Math.sin(((hour - robbed) / 150) * Math.PI);
      const found = BLOOM[which].reduce((sum, [best, long, kilos]) => sum + kilos * Math.exp(-(((day - best) / long) ** 2)), 0) * Math.max(0, 1 - rain[hour] * 1.15);
      return found * power - 0.24 - 0.1 * rain[hour] + wander * (0.25 + found * 0.45) + more;
    });
  });
  return { names, data: columns({ start: SPRING, step: HOUR }, values) };
}));
/** Hives on scales: what each has gained or lost in the 24 hours before, by the hour, from April to September. */
export const hives = (place: string) => hivesOf[Math.max(0, APIARIES.indexOf(place))]();

/** From the spring down to the sea. */
export const GAUGES = ["Spring", "Goat ford", "Upper bridge", "Larch wood", "Two streams", "Old smithy", "Chapel", "Narrows", "Saw mill", "Stone bridge", "Orchard bend", "Wash house", "Weir, above", "Weir, below", "Ferry", "Long meadow", "Water meadows", "Town bridge", "Tannery", "Allotments", "Railway bridge", "Lock", "Marsh", "Harbour"];
const QUARTER = HOUR / 4;
const NOVEMBER = Date.UTC(2026, 10, 1);
const QUARTERS = 30 * 96;

/** A river in a wet November, every quarter of an hour: the rain in the hills, and how high the water is over its usual at each gauge. */
export const river = once(() => {
  const random = seeded(4242);
  const near = bell(random);
  const showers = [[3.1, 5, 2.2], [8.4, 9, 5.5], [9.6, 4, 2.6], [15.2, 3, 1.6], [19.3, 14, 7.4], [20.6, 7, 4.5], [26.1, 4, 2.4]].map(([day, hours, strong]) => ({ from: day * 96, long: hours * 4, strong }));
  const rain = Float32Array.from({ length: QUARTERS }, (_, at) => Math.max(0, showers.reduce((sum, { from, long, strong }) => (at >= from && at < from + long ? sum + strong * Math.sin(((at - from) / long) * Math.PI) * (0.7 + 0.6 * random()) : sum), 0)));
  const levels = GAUGES.map((_, place) => {
    // Further down it comes later, rises more slowly and stays for longer.
    const late = place * 7.4;
    const [quick, slow] = [5 + place * 2.1, 26 + place * 7];
    const deep = (0.4 + 0.06 * Math.min(10, place)) * (0.052 + 0.02 * Math.sin(place * 1.7) - place * 0.0004);
    let [filling, high] = [0, 0];
    // The meadows by the weir are let under water when it gets too high, and take most of what comes over. Further down there's more room for the rest.
    const kept = place > 12 ? 1.12 - (place - 13) * 0.021 : Number.POSITIVE_INFINITY;
    return Float32Array.from({ length: QUARTERS }, (_, at) => {
      const before = Math.floor(at - late);
      filling += (before >= 0 ? rain[before] : 0) - filling / slow;
      high += (filling * deep * (20 / slow) - high) / quick;
      const tide = place > 20 ? (place - 20) * 0.075 * (1 + Math.sin((at / 49.7) * Math.PI * 2)) : 0;
      const over = Math.max(0, high * 2.1 - kept);
      return Math.max(0, high * 2.1 - over * 0.88 + tide + near() * 0.012);
    });
  });
  return { rain: columns({ start: NOVEMBER, step: QUARTER }, [rain]), levels: columns({ start: NOVEMBER, step: QUARTER }, levels) };
});

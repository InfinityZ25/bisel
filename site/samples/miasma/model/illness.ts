/*
 * What happened, and what would go on happening. Only this file knows why
 * anybody fell ill. Everything the app shows is worked out from what they could
 * tell somebody: where they live, what they feel, when it began and where
 * they'd been.
 */
import { seeded } from "../../../demos/data/random.js";

import { DAY, DAYS, DRINK, FLOE, FOUNTAIN, HOUR, NOW, pull, residents, SCHOOL, START, venues, wards } from "./place.js";

export const SYMPTOMS = ["Cramps", "Fever", "Tiredness", "Rash", "Vomiting", "Headache", "Aches", "Cough"];
const bits = (...names: string[]) => names.reduce((mask, name) => mask | (1 << SYMPTOMS.indexOf(name)), 0);
export const signature = { ice: bits("Cramps", "Fever"), kitchen: bits("Vomiting", "Headache") };

/** How far back people are asked where they've been. */
export const WINDOW = 5 * DAY;
export type Visit = { venue: number; at: number };
export type Person = {
  ward: number;
  mask: number;
  /** When it began, and when anybody heard of it. */
  ill: number;
  heard: number;
  better: number;
  age: number;
  /** Where they'd been in the five days before, the first first. */
  visits: Visit[];
  /** Where it was caught, and when. -1 is at home, or nobody knows. */
  where: number;
  caught: number;
  cause: "ice" | "kitchen" | "other";
  /** Of the kitchen's, who it was caught from, by their place among all. */
  after: number;
};

const make = () => {
  const random = seeded(17_071);
  const normal = () => Math.sqrt(-2 * Math.log(1 - random())) * Math.cos(2 * Math.PI * random());
  const lognormal = (median: number, spread: number) => median * Math.exp(normal() * spread);
  const poisson = (mean: number) => {
    let [count, left] = [-1, 1];
    const least = Math.exp(-mean);
    do {
      count += 1;
      left *= random();
    } while (left > least);
    return count;
  };
  /** One of many by their weights, from a list that adds up. */
  const drawer = (weights: readonly number[]) => {
    let all = 0;
    const sums = weights.map((weight) => (all += weight));
    return () => {
      const at = random() * all;
      let [low, high] = [0, sums.length - 1];
      while (low < high) {
        const middle = (low + high) >> 1;
        if (sums[middle] < at) low = middle + 1;
        else high = middle;
      }
      return low;
    };
  };
  const homeOf = venues.map((venue) => drawer(residents.map((people, ward) => people * pull(venue, ward))));
  const outFrom = wards.map((_, ward) => drawer(venues.map((venue, index) => (index === FOUNTAIN || index === SCHOOL ? 0 : pull(venue, ward)))));
  /** Whether somebody from there has drunk at the fountain in five days. Most of the town has. */
  const drinks = { harbour: 0.82, middle: 0.63, fell: 0.4 };
  /** Where somebody goes in the days before a moment, when nothing's the matter. */
  const strolls = (ward: number, until: number): Visit[] => {
    const all: Visit[] = [];
    const hour = () => (random() < 0.4 ? 12 + random() * 3 : 17 + random() * 6);
    for (let day = 0; day < WINDOW / DAY; day += 1)
      for (let each = poisson(1.05); each > 0; each -= 1) all.push({ venue: outFrom[ward](), at: Math.floor((until - day * DAY) / DAY) * DAY + hour() * HOUR });
    if (random() < drinks[wards[ward].part]) all.push({ venue: FOUNTAIN, at: until - random() * WINDOW });
    return all.filter(({ at }) => at < until && at >= until - WINDOW && at >= START - 2 * DAY);
  };
  const late = (ward: number, ill: number) => ill + (wards[ward].part === "fell" ? 52 + random() * 26 : 5 + random() * 20) * HOUR;
  const people: Person[] = [];
  const add = (person: Omit<Person, "heard" | "visits" | "better"> & { days: number }, went: Visit[]) => {
    const { days, ...rest } = person;
    // Nobody remembers everything. One in twelve doesn't mention the place that matters.
    const told = random() < 0.083 ? [] : went;
    people.push({ ...rest, heard: late(person.ward, person.ill), better: person.ill + lognormal(days, 0.3) * DAY, visits: [...strolls(person.ward, person.ill), ...told].sort((one, other) => one.at - other.at) });
    return people.length - 1;
  };
  const among = (choices: readonly (readonly [number, number])[]) => {
    let left = random();
    for (const [mask, share] of choices) if ((left -= share) < 0) return mask;
    return choices[0][0];
  };

  // The ice. The cistern has had a crack since the first Tuesday, and what's brought on a Tuesday and a Friday is gone two days later.
  const iced = venues.flatMap(({ from }, index) => (from.some(({ supplier }) => supplier === FLOE) ? [index] : []));
  for (let day = 1; day < DAYS; day += 1) {
    const [weekday, delivery] = [(day % 7), 6 * HOUR];
    if (weekday !== 1 && weekday !== 4) continue;
    for (const venue of iced) {
      const risk = venues[venue].kind === DRINK ? 0.074 : 0.068;
      for (let each = poisson(venues[venue].people * 2 * risk); each > 0; each -= 1) {
        const evening = random() < 0.5 ? 0 : DAY;
        const caught = START + day * DAY + evening + (random() < 0.35 ? 12 + random() * 3 : 17 + random() * 6) * HOUR;
        if (caught < START + day * DAY + delivery) continue;
        const ward = homeOf[venue]();
        const ill = caught + Math.min(112, Math.max(30, lognormal(61, 0.2))) * HOUR;
        const mask = among([[bits("Cramps", "Fever"), 0.5], [bits("Cramps", "Fever", "Tiredness"), 0.24], [bits("Cramps", "Fever", "Rash"), 0.13], [bits("Cramps", "Fever", "Tiredness", "Rash"), 0.06], [bits("Cramps"), 0.04], [bits("Fever"), 0.03]]);
        add({ ward, mask, ill, days: 6, age: Math.round(18 + random() ** 1.4 * 62), where: venue, caught, cause: "ice", after: -1 }, [{ venue, at: caught }]);
      }
    }
  }
  // The school's kitchen, once, on the first Saturday, when there was a lunch for the lanterns. After that they give it to each other.
  const [lunch, home] = [START + 5 * DAY + 12.5 * HOUR, venues[SCHOOL].ward];
  const sick = () => among([[bits("Vomiting", "Headache"), 0.58], [bits("Vomiting", "Headache", "Tiredness"), 0.22], [bits("Vomiting", "Headache", "Aches"), 0.13], [bits("Vomiting"), 0.07]]);
  let ring = Array.from({ length: 92 }, () => add({ ward: random() < 0.86 ? home : homeOf[SCHOOL](), mask: sick(), ill: lunch + lognormal(27, 0.3) * HOUR, days: 2.5, age: Math.round(6 + random() * 11), where: SCHOOL, caught: lunch, cause: "kitchen", after: -1 }, [{ venue: SCHOOL, at: lunch }]));
  while (ring.length) {
    const next: number[] = [];
    for (const from of ring)
      for (let each = poisson(0.7); each > 0; each -= 1) {
        const caught = people[from].ill + (8 + random() * 34) * HOUR;
        const ill = caught + lognormal(27, 0.3) * HOUR;
        if (ill > START + DAYS * DAY) continue;
        // Half of it's at school, among those who go there. The rest is at home.
        const school = random() < 0.45 && people[from].ward === home;
        const at = Math.floor(caught / DAY) * DAY + 10 * HOUR;
        next.push(add({ ward: random() < 0.9 ? people[from].ward : homeOf[SCHOOL](), mask: sick(), ill, days: 2.5, age: Math.round(school ? 6 + random() * 11 : 3 + random() * 55), where: school ? SCHOOL : -1, caught, cause: "kitchen", after: from }, school && at < ill ? [{ venue: SCHOOL, at }] : []));
      }
    ring = next;
  }
  // And what there always is.
  const anybody = drawer(residents);
  for (let day = 0; day < DAYS; day += 1)
    for (let each = poisson(7); each > 0; each -= 1) {
      const ill = START + (day + random()) * DAY;
      let mask = 0;
      for (let symptom = 0; symptom < SYMPTOMS.length; symptom += 1) if (random() < (symptom === 7 ? 0.5 : 0.15)) mask |= 1 << symptom;
      add({ ward: anybody(), mask: mask || bits("Cough"), ill, days: 4, age: Math.round(2 + random() * 80), where: -1, caught: ill, cause: "other", after: -1 }, []);
    }

  const order = people.map((_, index) => index).sort((one, other) => people[one].ill - people[other].ill);
  const place = new Map(order.map((index, now) => [index, now]));
  const all = order.map((index) => ({ ...people[index], after: people[index].after < 0 ? -1 : place.get(people[index].after)! }));
  const known = all.filter(({ heard }) => heard <= NOW);
  /** Eighteen hundred who aren't ill, from the same wards, asked about the same days. Without them nothing means anything. */
  const well = Array.from({ length: 1800 }, () => {
    const like = known[Math.floor(random() * known.length)];
    return { ward: like.ward, visits: strolls(like.ward, like.ill) };
  });
  return { all, known, well, iced };
};
let made: ReturnType<typeof make> | undefined;
/** Everybody who falls ill in the three weeks, those that are known of by now, and those who were asked and aren't ill. */
export const illness = () => (made ??= make());

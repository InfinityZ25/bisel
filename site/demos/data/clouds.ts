import { bell, once, seeded } from "./random.js";

const TREES = ["Larch", "Hazel", "Rowan", "Alder", "Willow", "Juniper", "Elder", "Maple", "Birch", "Aspen", "Linden", "Holly"];
const WAYS = ["Street", "Lane", "Row", "Hill", "Terrace", "Yard", "Quay", "Rise"];
export const ENERGY = ["A", "B", "C", "D", "E", "F", "G"];

/** Two hundred thousand homes in a region that isn't on any map. */
export const homes = once(() => {
  const COUNT = 200_000;
  const random = seeded(2024);
  const near = bell(random);
  const [area, price, built, walk] = [0, 1, 2, 3].map(() => new Float32Array(COUNT));
  const [sea, lift, energy] = [0, 1, 2].map(() => new Uint8Array(COUNT));
  for (let index = 0; index < COUNT; index += 1) {
    // Flats that were all built from the same three plans, sixty years ago.
    const block = random() < 0.13;
    const old = !block && random() < 0.3;
    built[index] = Math.round(block ? 1961 + random() * 15 : old ? 1880 + random() * 55 : 1950 + 74 * random() ** 0.8);
    area[index] = block ? [48, 61, 74][Math.floor(random() ** 0.8 * 3)] + near() * 0.9 : Math.max(18, Math.exp(4.52 + near() * 1.05 + (random() < 0.12 ? 0.35 : 0)));
    sea[index] = Number(!block && random() < 0.052);
    // Nobody built a railway along the cliffs, and nobody a house there before there were cars.
    walk[index] = Math.max(1, Math.round(sea[index] ? 24 + 40 * random() : 4 + 46 * random() ** 1.8));
    if (sea[index] && random() < 0.8) built[index] = Math.round(1968 + 56 * random());
    lift[index] = Number(block || random() < 0.28);
    const age = 2026 - built[index];
    energy[index] = Math.min(6, Math.max(0, Math.round(age / 17 + near() * 2 - (random() < 0.2 ? 2.5 : 0))));
    const metre = 3050 - walk[index] * 19 - energy[index] * 95 + (old && !sea[index] ? 260 : 0) - (block ? 620 : 0) + near() * 1050;
    // By the water a metre costs twice as much, and the first ones more.
    price[index] = Math.max(24_000, metre * area[index] ** 0.94 * 1.28 * (sea[index] ? 2.5 + near() * 0.3 : 1) + near() * 16_000);
  }
  return { area, price, built, walk, sea, lift, energy };
});
/** Every one has a door. */
export const address = (index: number) => `${1 + ((index * 7919) % 140)} ${TREES[index % 12]} ${WAYS[(index * 31) % 8]}`;

export const STARS = ["Still burning hydrogen", "Giants", "White dwarfs"];
/** A cluster of stars, by colour and by how much light each gives. */
export const stars = once(() => {
  const COUNT = 46_000;
  const random = seeded(1911);
  const near = bell(random);
  const [colour, light] = [new Float32Array(COUNT), new Float32Array(COUNT)];
  const kind = new Uint8Array(COUNT);
  for (let index = 0; index < COUNT; index += 1) {
    const which = random();
    // Some only happen to stand in the same part of the sky.
    if (random() < 0.012) {
      colour[index] = 0.35 + near() * 0.6 + random();
      light[index] = 10 ** (2.6 - 4.4 * random() + near());
    } else if (which < 0.9) {
      const mass = random() ** 0.42;
      colour[index] = -0.22 + 1.95 * mass + near() * (0.07 + 0.09 * mass) + (random() < 0.25 ? 0.05 : 0);
      light[index] = 10 ** (3.7 - 7.6 * mass + 1.1 * Math.sin(mass * Math.PI * 2) * 0.35 + near() * 0.42 + (random() < 0.2 ? 0.3 : 0));
    } else if (which < 0.965) {
      const up = random();
      kind[index] = 1;
      colour[index] = up < 0.35 ? 1.04 + near() * 0.16 : 0.9 + 0.72 * up ** 1.6 + near() * 0.13;
      light[index] = 10 ** (up < 0.35 ? 1.72 + near() * 0.3 : 0.55 + 2.75 * up + near() * 0.45);
    } else {
      kind[index] = 2;
      const cold = random() ** 0.7;
      colour[index] = -0.24 + 0.9 * cold + near() * 0.1;
      light[index] = 10 ** (-1.35 - 2 * cold + near() * 0.4);
    }
  }
  return { colour, light, kind };
});
export const starName = (index: number) => `Star ${(index * 48_271 + 1009) % 99_991}`;

export const USES = ["To eat", "To bake", "For cider"];
const FIRST = ["Amber", "Old", "Winter", "Miller’s", "Golden", "Green", "Scarlet", "Lady", "Parson’s", "Striped", "Little", "Honey", "Frost", "Copper", "Saint", "Late", "River", "Bitter", "Crooked", "Widow’s"];
const LAST = ["Russet", "Pearmain", "Seedling", "Codlin", "Pippin", "Beauty", "Orange", "Nonesuch", "Keeper", "Costard", "Reinette", "Redstreak"];
/** Ninety-six apples: how sweet, how sour, and how much one weighs. */
export const apples = once(() => {
  const random = seeded(96);
  const near = bell(random);
  const taken = new Set<string>();
  const all = Array.from({ length: 96 }, (_, index) => {
    let name = "";
    do name = `${FIRST[Math.floor(random() * FIRST.length)]} ${LAST[Math.floor(random() * LAST.length)]}`;
    while (taken.has(name));
    taken.add(name);
    const use = index % 10 < 6 ? 0 : index % 10 < 8 ? 1 : 2;
    return {
      name, use,
      sweet: [12.8, 10.6, 14.6][use] + near() * [4.2, 3.6, 4.4][use],
      sour: Math.max(1.2, [5.2, 11.4, 3.6][use] + near() * [5.4, 6.4, 4.6][use]),
      weight: Math.max(38, [155, 235, 72][use] + near() * [70, 90, 32][use]),
      keeps: Math.round(Math.max(1, [14, 20, 9][use] + near() * 13)),
    };
  });
  return { names: all.map(({ name }) => name), use: all.map(({ use }) => use), sweet: all.map(({ sweet }) => sweet), sour: all.map(({ sour }) => sour), weight: all.map(({ weight }) => weight), keeps: all.map(({ keeps }) => keeps) };
});

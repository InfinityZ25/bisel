/** Somewhere between -1 and 1, and never the same twice in a row. */
const wobble = (at: number, by: number) => (Math.sin(at * by) + Math.sin(at * by * 2.7)) / 2;

/** Invented homes. A column for each figure, all in the same order: the third home is the third in every one. */
const column = (value: (home: number) => number) => Float32Array.from({ length: 20_000 }, (_, home) => value(home));
const area = column((home) => 95 + 60 * wobble(home, 12.9));
const built = column((home) => 1960 + Math.round(55 * wobble(home, 4.1)));
const walk = column((home) => 16 + Math.round(14 * wobble(home, 7.7)));
const sea = column((home) => Number(home % 19 === 0));
const price = column((home) => area[home] * (3400 - walk[home] * 25 + 700 * wobble(home, 5.3)) * (sea[home] ? 2.1 : 1));
const forSale = { area, price, built, walk, sea, lift: column((home) => Number(home % 3 === 0)), energy: column((home) => Math.min(6, Math.floor((2026 - built[home]) / 18))) };
export const homes = () => forSale;
export const ENERGY = ["A", "B", "C", "D", "E", "F", "G"];
export const address = (index: number) => `Home ${index + 1}`;

export const STARS = ["Still burning hydrogen", "Giants", "White dwarfs"];
/** `kind` is which of STARS each one is, by its place. */
const sky = Array.from({ length: 6000 }, (_, star) => {
  const kind = star % 20 < 17 ? 0 : star % 20 < 19 ? 1 : 2;
  const colour = [0.75 + 0.95 * wobble(star, 9.1), 1.3 + 0.3 * wobble(star, 9.1), 0.2 + 0.4 * wobble(star, 9.1)][kind];
  return { kind, colour, light: 10 ** ([2.9 - 3.2 * colour, 0.6 + 1.2 * colour, -1.6 - colour][kind] + 0.35 * wobble(star, 3.3)) };
});
const seen = { colour: sky.map(({ colour }) => colour), light: sky.map(({ light }) => light), kind: sky.map(({ kind }) => kind) };
export const stars = () => seen;
export const starName = (index: number) => `Star ${index + 1}`;

export const USES = ["To eat", "To bake", "For cider"];
/** `use` is which of USES each one is, by its place. */
const picked = Array.from({ length: 60 }, (_, apple) => {
  const use = apple % 10 < 6 ? 0 : apple % 10 < 8 ? 1 : 2;
  return { name: `Apple ${apple + 1}`, use, sweet: [12.8, 10.6, 14.6][use] + 2 * wobble(apple, 2.3), sour: [5.2, 11.4, 3.6][use] + 2.4 * wobble(apple, 5.9), weight: [155, 235, 72][use] + 30 * wobble(apple, 7.1), keeps: [14, 20, 9][use] };
});
const orchard = { names: picked.map(({ name }) => name), use: picked.map(({ use }) => use), sweet: picked.map(({ sweet }) => sweet), sour: picked.map(({ sour }) => sour), weight: picked.map(({ weight }) => weight), keeps: picked.map(({ keeps }) => keeps) };
export const apples = () => orchard;

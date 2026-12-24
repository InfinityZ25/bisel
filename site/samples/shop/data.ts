/* The shop's own facts: what a lamp can be made of, what each choice costs, and the lamps already drawn. All of it is made up. */
export type ShadeId = "cone" | "drum" | "dome" | "globe";
export type WoodId = "ash" | "cherry" | "walnut";
export type Lamp = { shade: ShadeId; colour: string; cord: string; wood: WoodId; height: number };

/** The day it always is here. A Monday. */
export const TODAY = "2027-03-01";
/** Eleven working days after it: a Tuesday. */
export const SOONEST = "2027-03-16";
export const LATEST = "2027-04-30";
export const ORDER = "0412";

export const BASE = 148;
export const HEIGHTS = { min: 44, max: 64, included: 50, each: 2 };
export const DELIVERY = 14;
export const FREE_FROM = 300;

export type Shade = { id: ShadeId; name: string; made: string; adds: number; hours: number; work: string; how: string };
export const shades: Shade[] = [
  { id: "cone", name: "Cone", made: "Linen", adds: 0, hours: 2, work: "Sewing the shade", how: "Linen, stretched over a steel ring and hemmed by hand." },
  { id: "drum", name: "Drum", made: "Linen", adds: 12, hours: 2.5, work: "Sewing the shade", how: "Linen, rolled over two steel rings and hemmed by hand." },
  { id: "dome", name: "Dome", made: "Enamelled steel", adds: 26, hours: 3, work: "Spinning the shade", how: "One disc of steel, pressed over a form as it spins, then enamelled." },
  { id: "globe", name: "Globe", made: "Opal glass", adds: 32, hours: 3.5, work: "Blowing the globe", how: "Two layers of glass, white inside and coloured outside." },
];

/** Beside its own colour, how it looks with a light behind it: near the bulb, further away, and at the edge. */
export type Colour = { id: string; name: string; shade: string; core: string; mid: string; edge: string };
export const colours: Colour[] = [
  { id: "natural", name: "Natural", shade: "#e4d9c2", core: "#fff4d8", mid: "#f5dcaa", edge: "#d9b277" },
  { id: "ochre", name: "Ochre", shade: "#d19b3d", core: "#ffeab0", mid: "#f4c05c", edge: "#c8842a" },
  { id: "clay", name: "Clay", shade: "#bf674b", core: "#ffd9b5", mid: "#ee986b", edge: "#b5532f" },
  { id: "moss", name: "Moss", shade: "#76834f", core: "#f6f1b8", mid: "#bcbd69", edge: "#6d7738" },
  { id: "harbour", name: "Harbour", shade: "#4b6c86", core: "#ecf1de", mid: "#93b0b6", edge: "#41657f" },
  { id: "soot", name: "Soot", shade: "#403d39", core: "#d8b27a", mid: "#806343", edge: "#3b342c" },
];
export const cords = [
  { id: "flax", name: "Flax", colour: "#cbb88f" },
  { id: "rust", name: "Rust", colour: "#ab5231" },
  { id: "mustard", name: "Mustard", colour: "#c7982d" },
  { id: "bottle", name: "Bottle green", colour: "#40604b" },
  { id: "black", name: "Black", colour: "#33312e" },
];
export type Wood = { id: WoodId; name: string; adds: number; base: string; light: string; dark: string };
export const woods: Wood[] = [
  { id: "ash", name: "Ash", adds: 0, base: "#d8bc90", light: "#efdcb9", dark: "#a88555" },
  { id: "cherry", name: "Cherry", adds: 18, base: "#ab683f", light: "#cf9163", dark: "#6f3b1f" },
  { id: "walnut", name: "Walnut", adds: 34, base: "#6d4c36", light: "#957055", dark: "#3c2719" },
];

const by = <T extends { id: string }>(list: T[]) => (id: string) => list.find((each) => each.id === id) ?? list[0];
export const shadeOf = by(shades);
export const colourOf = by(colours);
export const cordOf = by(cords);
export const woodOf = by(woods);

export const tall = (height: number) => Math.max(0, height - HEIGHTS.included) * HEIGHTS.each;
export const priceOf = (lamp: Lamp) => BASE + shadeOf(lamp.shade).adds + woodOf(lamp.wood).adds + tall(lamp.height);
export const money = (amount: number) => `$${amount.toLocaleString("en-US")}`;

/** The ones she has made before, to start from. */
export const collection: (Lamp & { id: string; name: string; about: string })[] = [
  { id: "marea", name: "Marea", about: "For a hall table. It fills the wall behind it.", shade: "drum", colour: "clay", cord: "flax", wood: "walnut", height: 54 },
  { id: "bruma", name: "Bruma", about: "Even light all round, for a landing or a low shelf.", shade: "globe", colour: "natural", cord: "mustard", wood: "ash", height: 50 },
  { id: "cala", name: "Cala", about: "All its light goes down. The one for a desk.", shade: "dome", colour: "harbour", cord: "rust", wood: "ash", height: 48 },
  { id: "duna", name: "Duna", about: "The first one she made, and still the one most people buy.", shade: "cone", colour: "ochre", cord: "black", wood: "cherry", height: 52 },
  { id: "pinar", name: "Pinar", about: "Tall enough to read under from a deep chair.", shade: "cone", colour: "moss", cord: "bottle", wood: "walnut", height: 62 },
  { id: "carbon", name: "Carbón", about: "Dark linen keeps the light close to the lamp.", shade: "drum", colour: "soot", cord: "rust", wood: "cherry", height: 50 },
];
export const first: Lamp = collection[0];

const same = (one: Lamp, other: Lamp) => one.shade === other.shade && one.colour === other.colour && one.cord === other.cord && one.wood === other.wood && one.height === other.height;
export const keyOf = (lamp: Lamp) => `${lamp.shade}-${lamp.colour}-${lamp.cord}-${lamp.wood}-${lamp.height}`;
/** Its own name if it has one: "Marea", or "Clay drum". */
export const nameOf = (lamp: Lamp) => collection.find((each) => same(each, lamp))?.name ?? `${colourOf(lamp.colour).name} ${shadeOf(lamp.shade).name.toLowerCase()}`;
export const describe = (lamp: Lamp) => `${colourOf(lamp.colour).name} ${shadeOf(lamp.shade).made.toLowerCase()}, ${woodOf(lamp.wood).name.toLowerCase()}, ${cordOf(lamp.cord).name.toLowerCase()} cord, ${lamp.height} cm`;

export const steps = (lamp: Lamp) => [
  { title: "Turning the stem", hours: 2 + (lamp.height > 56 ? 0.5 : 0), how: `One piece of ${woodOf(lamp.wood).name.toLowerCase()}, foot and all, from a board dried for three years.` },
  { title: "Sanding and oil", hours: 1.5, how: "Four grits, then two coats of linseed oil with a night between them." },
  { title: shadeOf(lamp.shade).work, hours: shadeOf(lamp.shade).hours, how: shadeOf(lamp.shade).how },
  { title: "Wiring", hours: 1, how: "Brass fittings, 2.4 metres of woven cord, and an evening switched on before it’s packed." },
];

export const questions = [
  { title: "How long does it take?", content: "Eleven working days. Ines makes four lamps a week and starts yours the morning after you order. You choose the day it arrives." },
  { title: "Which bulb does it take?", content: "Any E27 bulb up to 8 watts. There’s one in the box: 2700 K, and it dims from the cord." },
  { title: "Can I change the shade later?", content: "Yes. One brass nut holds it, and every shade fits every stem. A new one costs $48 more than the price shown beside it here." },
  { title: "What if I don’t like it?", content: "Send it back within 30 days, in its box. You pay the post, and the rest comes back to you the day it reaches us. If it arrived broken, we pay for everything." },
  { title: "Will the wood change colour?", content: "A little. Ash turns to honey, cherry gets darker in its first summer, and walnut gets lighter. Turn the lamp now and then and it changes evenly." },
];

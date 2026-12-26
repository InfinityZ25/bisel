import { chance, type Chance } from "../chance.js";
import { FAR, makeGround, type Ground, type Shape } from "./land.js";
import { unit, type Vec } from "./maths.js";
import { PAINT, type Paint } from "./paints.js";

/*
 * Everywhere there is to go. Four of them are real, and what's said of those is
 * true. Behind them come the ones round other suns, and there's always one more:
 * each is worked out from its number, and is the same whoever gets there.
 */

/** Something to pick up, where it lies, what it turns out to be, and how it's made. */
export type Find = { id: string; name: string; x: number; says: string; form: number; paint: Paint };
/** One of the balls in the sky: what sort, and its colours. */
export type Ball = { /** 0 is grey and cratered, 1 dust, 2 ice, 3 haze, 4 all bands, and 5 has seas. */ kind: number; seed: number; ring: boolean; /** How much air there is round it, from 0 to 1. */ air: number; skin: readonly [Vec, Vec, Vec] };
export type Light = { sun: Vec; bright: number; tone: Vec; over: Vec; under: Vec; nadir: Vec; exposure: number; stars: number };
/** What's over your head: its colour low down and high up, how much of the stars it hides, how soon hills go under in it, and clouds. */
export type Air = { low: Vec; high: Vec; much: number; thick: number; clouds: number };
export type Look = {
  /** The ground where it's dark and where it's light, and the lines across it. */
  soil: readonly [Vec, Vec, Vec];
  /** How many lines, how much they glow, how wet it looks, and how much it lies in layers. */
  how: readonly [number, number, number, number];
  light: Light;
  air: Air | null;
  ball: Ball;
  /** What hangs in the sky there, and half of what it takes of it. */
  beside: { ball: Ball; way: Vec; wide: number } | null;
  /** A second sun. */
  twin: Vec | null;
  leaf: Vec;
  bloom: Vec;
};
export type Stone = { x: number; y: number; wide: number };
/** Somebody small. */
export type Friend = { x: number; hue: number; ears: number };
export type World = {
  /** How far along it is. The Moon is 0. */
  index: number;
  id: string;
  name: string;
  /** Where you are, for the top of the window. */
  place: string;
  /** What it's like, before you've been there and as you step out. */
  about: string;
  first: string;
  /** What you weigh. */
  weighs: string;
  /** Metres a second, every second, and how much air holds you up, from 0 to 1. */
  pull: number;
  air: number;
  /** For how many years what's asleep there has been. */
  slept: string;
  shape: Shape;
  ground: Ground;
  rise: number;
  probe: number;
  finds: readonly Find[];
  crystals: readonly { x: number; y: number }[];
  /** Holes in the ground that something comes out of. */
  vents: readonly number[];
  /** What hangs in the air there, to stand on. */
  stones: readonly Stone[];
  rover: number | null;
  /** There's enough air to fly in. */
  wings: boolean;
  friend: Friend | null;
  /** Things that grow: how many of each sort. */
  grows: readonly [caps: number, coils: number, spires: number];
  look: Look;
};

const GREY: Ball = { kind: 0, seed: 0, ring: false, air: 0, skin: [[0, 0, 0], [0, 0, 0], [0, 0, 0]] };
const RUST: Ball = { kind: 1, seed: 3, ring: false, air: 0.35, skin: [[0.17, 0.07, 0.04], [0.5, 0.21, 0.09], [0.75, 0.5, 0.36]] };
const ICE: Ball = { kind: 2, seed: 8, ring: false, air: 0, skin: [[0.5, 0.47, 0.42], [0.78, 0.8, 0.82], [0.3, 0.13, 0.07]] };
const SMOKE: Ball = { kind: 3, seed: 5, ring: false, air: 1, skin: [[0.62, 0.34, 0.09], [0.78, 0.5, 0.17], [0.5, 0.42, 0.7]] };
/** The large ones that two of them go round. */
const STRIPED: Ball = { kind: 4, seed: 2, ring: false, air: 0.12, skin: [[0.42, 0.24, 0.14], [0.8, 0.7, 0.56], [0.66, 0.26, 0.13]] };
const RINGED: Ball = { kind: 4, seed: 11, ring: true, air: 0.12, skin: [[0.6, 0.47, 0.28], [0.82, 0.71, 0.48], [0.72, 0.58, 0.38]] };
/** What nobody has seen yet. */
export const UNKNOWN: Ball = { kind: 1, seed: 40, ring: false, air: 0.6, skin: [[0.004, 0.005, 0.008], [0.012, 0.014, 0.02], [0.3, 0.36, 0.5]] };

const EMPTY: Light = { sun: unit([-0.75, 0.36, 0.45]), bright: 1, tone: [2.5, 2.4, 2.2], over: [0.01, 0.01, 0.012], under: [0.16, 0.155, 0.145], nadir: [0, -1, 0], exposure: 1.15, stars: 1 };
const none = { vents: [], stones: [], rover: null, wings: false, friend: null, grows: [0, 0, 0] } as const;
const bare = { twin: null, leaf: [0, 0, 0], bloom: [0, 0, 0] } as const satisfies Partial<Look>;

type Own = Omit<World, "ground" | "crystals" | "rise" | "place"> & { place?: string };
const real: Own[] = [
  {
    ...none, index: 0, id: "moon", name: "The Moon", place: "On the Moon", about: "Grey, quiet and close. Everybody starts here.", first: "You’re standing on the Moon.", weighs: "You weigh a sixth of what you do at home.", pull: 1.62, air: 0, slept: "forty-one years", probe: -47,
    shape: { seed: 20, rise: 33, many: 150, rolls: 1, hills: 34, holes: [[-31, -1, 6.5], [58, 1.5, 9], [-66, -6, 11], [16, -26, 9], [-22, -44, 17], [52, -62, 26], [-78, -84, 34]] },
    finds: [
      { id: "white", name: "A white one", x: 23, says: "It’s nearly as old as the Moon itself.", form: 3, paint: PAINT.pale },
      { id: "mixed", name: "A lumpy one", x: 45, says: "Bits of other rocks, stuck together when something hit them.", form: 8, paint: PAINT.rock },
      { id: "orange", name: "Orange soil", x: 58, says: "Tiny beads of glass, out of a volcano.", form: 5, paint: PAINT.soil },
      { id: "lava", name: "A dark one", x: -23, says: "This was lava once, long before there were dinosaurs.", form: 11, paint: PAINT.rubber },
      { id: "glass", name: "A green one", x: -31, says: "A fountain of lava, frozen into glass.", form: 6, paint: PAINT.green },
    ],
    look: { ...bare, soil: [[0.225, 0.216, 0.204], [0.225, 0.216, 0.204], [0, 0, 0]], how: [0, 0, 0, 0], light: EMPTY, air: null, ball: GREY, beside: null },
  },
  {
    ...none, index: 1, id: "mars", name: "Mars", about: "Red, cold and dusty. Somebody left a rover there.", first: "You’re standing on Mars.", weighs: "It holds you twice as hard as the Moon did.", pull: 3.72, air: 0.02, slept: "twenty-six years", probe: 49, rover: 20.5,
    shape: { seed: 31, rise: -34, many: 70, rolls: 1.15, hills: 12, mesas: 24, dunes: 0.7, holes: [[-58, -2, 8], [62, -3, 9], [24, -34, 13], [-28, -52, 21]] },
    finds: [
      { id: "beads", name: "Little grey balls", x: 24, says: "Water made these, a very long time ago.", form: 9, paint: PAINT.rubber },
      { id: "rust", name: "A red one", x: 37, says: "It’s rusty. There’s iron in nearly all of it.", form: 5, paint: PAINT.soil },
      { id: "pebble", name: "A round pebble", x: 62, says: "A river rolled it smooth. There were rivers here once.", form: 2, paint: PAINT.rock },
      { id: "chalk", name: "A white one", x: -23, says: "Water left it in a crack, and then dried up.", form: 3, paint: PAINT.pale },
      { id: "iron", name: "A heavy one", x: -56, says: "It’s all iron, and it fell out of the sky.", form: 13, paint: PAINT.metal },
    ],
    look: {
      ...bare, soil: [[0.27, 0.105, 0.048], [0.4, 0.172, 0.078], [0, 0, 0]], how: [0, 0, 0, 1], ball: RUST, beside: null,
      light: { ...EMPTY, sun: unit([-0.7, 0.42, 0.5]), tone: [2.3, 1.95, 1.6], over: [0.3, 0.2, 0.14], under: [0.17, 0.085, 0.05], exposure: 1.1, stars: 0.1 },
      air: { low: [0.62, 0.41, 0.26], high: [0.24, 0.15, 0.115], much: 0.94, thick: 0.0042, clouds: 0.12 },
    },
  },
  {
    ...none, index: 2, id: "europa", name: "Europa", about: "All ice, and a sea underneath that nobody’s seen.", first: "You’re standing on Europa.", weighs: "The big one is Jupiter. This is one of its moons.", pull: 1.31, air: 0, slept: "nineteen years", probe: -44, vents: [22, -24, -60],
    shape: { seed: 44, rise: 36, many: 14, rolls: 0.7, hills: 9, ridges: 2.1, holes: [[60, -4, 7]] },
    finds: [
      { id: "clear", name: "A clear one", x: 28, says: "Ice, and as hard as rock. It’s a hundred and sixty below.", form: 7, paint: PAINT.frost },
      { id: "brown", name: "Brown ice", x: 50, says: "The sea came up through a crack, and left its salt.", form: 5, paint: PAINT.soil },
      { id: "blue", name: "A blue one", x: 64, says: "Pressed so hard that there’s no air left in it.", form: 12, paint: PAINT.teal },
      { id: "salt", name: "A white one", x: -31, says: "Salt, out of the sea below. There’s more water there than at home.", form: 3, paint: PAINT.pale },
      { id: "yellow", name: "A yellow one", x: -53, says: "It blew here from the moon next door, which is full of volcanoes.", form: 10, paint: PAINT.yellow },
    ],
    look: {
      ...bare, soil: [[0.4, 0.44, 0.49], [0.66, 0.7, 0.74], [0.27, 0.105, 0.05]], how: [0.85, 0, 0.75, 0], ball: ICE, beside: { ball: STRIPED, way: unit([0.4, 0.3, -1]), wide: 0.2 },
      light: { ...EMPTY, tone: [1.5, 1.5, 1.5], over: [0.02, 0.02, 0.03], under: [0.2, 0.22, 0.25], exposure: 1.05 }, air: null,
    },
  },
  {
    ...none, index: 3, id: "titan", name: "Titan", about: "Orange air, as thick as soup. You can fly there.", first: "You’re standing on Titan.", weighs: "With air like this and hardly any weight, people have wings.", pull: 1.35, air: 0.75, slept: "fifty-three years", probe: 45, wings: true,
    shape: { seed: 52, rise: -32, many: 8, rolls: 0.9, hills: 20, dunes: 2.4, holes: [[25, -17, 13], [-40, -26, 17], [66, -12, 10]] },
    finds: [
      { id: "round", name: "A round pebble", x: 23, says: "It looks like stone. It’s ice, and a river rolled it.", form: 2, paint: PAINT.pale },
      { id: "sand", name: "Black sand", x: 36, says: "It fell out of the sky, as smoke.", form: 9, paint: PAINT.rubber },
      { id: "wet", name: "A wet one", x: 60, says: "That isn’t water. It’s what people cook with.", form: 6, paint: PAINT.teal },
      { id: "tar", name: "A sticky one", x: -22, says: "It’s a kind of tar. It rains here, and this comes with it.", form: 11, paint: PAINT.soil },
      { id: "ice", name: "A pale one", x: -54, says: "Water, frozen as hard as rock. The hills are made of it.", form: 7, paint: PAINT.frost },
    ],
    look: {
      ...bare, soil: [[0.075, 0.042, 0.018], [0.2, 0.115, 0.045], [0, 0, 0]], how: [0, 0, 0.15, 0], ball: SMOKE, beside: { ball: RINGED, way: unit([0.5, 0.42, -1]), wide: 0.13 },
      light: { ...EMPTY, sun: unit([-0.6, 0.62, 0.5]), tone: [1.5, 0.95, 0.42], over: [0.46, 0.27, 0.09], under: [0.13, 0.075, 0.03], exposure: 1.2, stars: 0 },
      air: { low: [0.72, 0.4, 0.12], high: [0.4, 0.2, 0.055], much: 1, thick: 0.0105, clouds: 0.25 },
    },
  },
];
/** How many of them are round our own sun. */
export const OURS = real.length;

/* ---- The others ---- */
const NAMES = ["Pippin", "Thistle", "Umber", "Fennel", "Saffron", "Bramble", "Quince", "Juniper", "Mallow", "Sorrel", "Tansy", "Cobble", "Yarrow", "Clove", "Bracken", "Medlar", "Nettle", "Damson", "Teasel", "Larkspur", "Burdock", "Tamarind", "Hazel", "Rhubarb"];
const AGAIN = ["", " Two", " Three", " Four", " Five", " Six", " Seven", " Eight", " Nine"];
const YEARS = ["a hundred and three years", "longer than anyone remembers", "sixty-two years", "two hundred years", "eleven years", "ninety-nine years"];
/** What's found there. Nobody knows more about it than this. */
const THINGS: readonly (readonly [name: string, says: string])[] = [
  ["A warm one", "It’s been humming to itself since you picked it up."], ["A striped one", "A stripe for every year. Nobody’s counted them all."], ["A light one", "It weighs less than the glove you’re holding it in."],
  ["A round one", "Something small lived in it, and has moved out."], ["A spotted one", "The spots go away when you look, and come back when you don’t."], ["A singing one", "Hold it to your helmet. It only knows the one tune."],
  ["Half of something", "The other half must be somewhere."], ["A soft one", "It’s a stone, and it’s asleep."], ["A cold one", "It snows inside it, very slowly."],
  ["A sleepy one", "It’s warmer on the side that was facing the sun."], ["A bright one", "It drank light all day, and now it’s giving it back."], ["A magnet", "It only sticks to other stones that are the same colour."],
  ["A hollow one", "Shake it. Something in there shakes back."], ["A flat one", "It would skip across a pond nine times."], ["A shy one", "It turned over while you weren’t looking."],
  ["An egg, perhaps", "Or a very good stone."], ["A heavy one", "As small as a plum, and it takes two hands."], ["A smooth one", "Somebody has carried it about for years."],
  ["A sweet one", "It smells of pears. You’ll have to trust Wren on that."], ["A square one", "All by itself. Nobody cut it."], ["A twin", "There’s another just like it on the next world."],
  ["A glass one", "You can see the sky through it, and it’s another sky."], ["A ticking one", "It’s a little slow."], ["A gold one", "It isn’t gold. It’s better at being shiny."],
];
const LOOKS: readonly Paint[] = [PAINT.pale, PAINT.green, PAINT.teal, PAINT.yellow, PAINT.red, PAINT.frost, PAINT.soil, PAINT.brass, PAINT.rubber, PAINT.stripe];

/*
 * What each of them is painted in, as a screen says it: the ground where it's
 * dark and where it's light, the lines across it, the sky low down and high up,
 * what grows, and what that has at the top. Chosen, not drawn from a hat: a
 * ground and a sky that anyone would hang on a wall. On a night one the lines
 * and what grows are what there is to see by. What comes after the last of them
 * is the first again, turned a little on the wheel.
 */
const PAINTS: readonly { word: string; night?: true; is: readonly [dark: string, light: string, line: string, low: string, high: string, leaf: string, bloom: string] }[] = [
  { word: "Violet", is: ["#6f5a92", "#ab93c4", "#d8c2ea", "#ffd9bb", "#8ba4d4", "#3e7468", "#ff8d63"] },
  { word: "Dark green", night: true, is: ["#1c4440", "#397263", "#ff4f9e", "#43235c", "#0b0a1f", "#4d2a62", "#ff63ae"] },
  { word: "Red", is: ["#963f2b", "#cf7a5a", "#e9a98c", "#ffe6bd", "#79b2ae", "#2f5a60", "#ffd257"] },
  { word: "Blue", is: ["#3d6a99", "#86aecb", "#cfe4ee", "#fbecd6", "#e59d8b", "#b9603f", "#fff0ae"] },
  { word: "Plum", night: true, is: ["#43264f", "#6d4378", "#ffb54d", "#12304f", "#050a1a", "#285363", "#ffc873"] },
  { word: "Golden", is: ["#b58a35", "#e2c481", "#f6e6bd", "#ffeadb", "#c793b4", "#64883b", "#dc5877"] },
  { word: "Green", is: ["#2f7a72", "#7bbbab", "#c9ebdf", "#fff1d2", "#eeb277", "#814a75", "#ff8069"] },
  { word: "Midnight blue", night: true, is: ["#283052", "#475787", "#4ceeae", "#163c3c", "#060f16", "#1d6354", "#80ffca"] },
];
/** As much light as that is, turned so far round the wheel, from 0 to 1. */
function tint(hex: string, turn: number, much = 1): Vec {
  const [r, g, b] = [1, 3, 5].map((from) => (parseInt(hex.slice(from, from + 2), 16) / 255) ** 2.2 * much);
  const [c, s] = [Math.cos(turn * Math.PI * 2), Math.sin(turn * Math.PI * 2) / Math.sqrt(3)];
  const third = (1 - c) / 3;
  const [same, on, off] = [c + third, third - s, third + s];
  return [r * same + g * on + b * off, r * off + g * same + b * on, r * on + g * off + b * same].map((part) => Math.max(0.002, part)) as Vec;
}
type Trait = "stones" | "vents" | "wings" | "rover";
const FIRSTS: readonly (readonly Trait[])[] = [["stones"], ["vents"], ["wings"], ["rover"], ["stones", "vents"], ["wings", "stones"]];
const abouts: Record<Trait, string> = { stones: "with stones that hang in the air", vents: "and the ground blows you about", wings: "with air you can fly in", rover: "and somebody left a rover there" };
const weights: Record<Trait, string> = { stones: "Some of the stones haven’t come down yet.", vents: "Stand on what bubbles, and see.", wings: "The air’s thick here. You’ve got wings again.", rover: "There’s a rover asleep, over on the right." };

function star(index: number): Own {
  const at = index - OURS;
  const luck = chance(9001 + at * 77);
  const name = `${NAMES[at % NAMES.length]}${AGAIN[Math.min(AGAIN.length - 1, Math.floor(at / NAMES.length))]}`;
  const traits = FIRSTS[at] ?? [luck.of(["stones", "wings", "rover"] as const), ...(luck.happens(0.6) ? (["vents"] as const) : [])];
  const has = (trait: Trait) => traits.includes(trait);
  const way = luck.happens(0.5) ? 1 : -1;
  const rise = way * luck.between(30, 36);
  const probe = -way * luck.between(44, 50);
  const { word: called, night = false, is } = PAINTS[at % PAINTS.length];
  const turn = Math.floor(at / PAINTS.length) * 0.13;
  // Turned, they aren't the colour that was said of them any more.
  const word = turn ? (night ? "Dark" : "Bright") : called;
  const [dark, pale, line, low, high, leaf, bloom] = is.map((hex) => tint(hex, turn));
  const more = ([r, g, b]: Vec, much: number): Vec => [r * much, g * much, b * much];
  const near = tint(PAINTS[(at + 3) % PAINTS.length].is[1], turn);
  const breeze = has("wings");
  const pull = breeze ? luck.between(1.2, 1.6) : has("stones") ? luck.between(1.3, 1.8) : luck.between(1.6, 2.9);
  const spots = [way * 23, way * 48, way * 63, -way * 25, -way * 59];
  const first = Math.floor(luck.between(0, THINGS.length));
  const slope = luck.of(["ridges", "mesas", "dunes"] as const);
  const light = night ? 0.26 : 1;
  const air: Air = { low: more(low, night ? 0.8 : 0.62), high: more(high, night ? 1 : 0.62), much: night ? 0.55 : 0.86, thick: night ? 0.0042 : 0.005, clouds: luck.between(0.05, 0.4) };
  const neighbour: Ball = { kind: luck.of([1, 4, 4, 5]), seed: 20 + at, ring: luck.happens(0.45), air: 0.3, skin: [more(near, 0.4), more(near, 0.95), more(bloom, 0.6)] };
  return {
    index, id: `star-${at + 1}`, name, about: `${word}, ${abouts[traits[0]]}.`, first: `You’re standing on ${name}.`, weighs: weights[traits[0]], pull, air: breeze ? 0.7 : 0.05, slept: YEARS[at % YEARS.length], probe,
    shape: { seed: 60 + at, rise, many: slope === "dunes" ? 10 : 60, rolls: luck.between(0.8, 1.4), hills: luck.between(14, 40), holes: [[-way * 34, -22, 10], [way * 56, -40, 18]], [slope]: slope === "mesas" ? luck.between(14, 30) : luck.between(1, 2.2) },
    finds: spots.map((x, spot) => {
      const [called, says] = THINGS[(first + spot * 5) % THINGS.length];
      return { id: `star-${at + 1}-${spot + 1}`, name: called, x, says, form: 2 + Math.floor(luck.between(0, 12)), paint: LOOKS[(first + spot * 3) % LOOKS.length] };
    }),
    vents: has("vents") ? [way * 19.5, -way * 34, -way * 54] : [],
    stones: has("stones") ? [...stairs(luck, way, 39), ...stairs(luck, -way, 21)] : [],
    rover: has("rover") ? 20.5 : null,
    wings: breeze,
    friend: { x: -way * luck.between(20, 23), hue: (0.08 + at * 0.382) % 1, ears: at % 3 },
    grows: [Math.floor(luck.between(10, 26)), Math.floor(luck.between(8, 22)), Math.floor(luck.between(4, 14))],
    look: {
      soil: [more(dark, night ? 0.9 : 0.72), more(pale, night ? 0.8 : 0.66), more(line, night ? 0.75 : 0.7)], how: [night ? 0.8 : 0.3, night ? 1 : 0, slope === "ridges" ? 0.4 : 0.05, slope === "mesas" ? 0.8 : 0],
      light: { ...EMPTY, sun: unit([-0.7, luck.between(0.35, 0.6), 0.5]), tone: [2.3 * light, 2.15 * light, 2 * light], over: more(night ? low : high, night ? 1 : 0.42), under: more(pale, night ? 0.3 : 0.26), exposure: night ? 1.4 : 1.1, stars: night ? 1 : 0.4 },
      air, ball: { kind: 5, seed: 30 + at, ring: luck.happens(0.35), air: 0.8, skin: [more(night ? low : high, night ? 0.5 : 0.24), more(pale, 0.8), more(low, night ? 1.5 : 0.8)] },
      beside: { ball: neighbour, way: unit([luck.between(0.25, 0.5), luck.between(0.22, 0.36), -1]), wide: luck.between(0.1, 0.22) },
      twin: luck.happens(0.4) ? unit([-0.42, 0.34, -1]) : null, leaf, bloom: more(bloom, 0.85),
    },
  };
}
/** Stones to go up by, each a jump from the one before. */
function stairs(luck: Chance, way: number, from: number): Stone[] {
  let [x, y] = [from, 2.1];
  return Array.from({ length: 5 }, () => {
    const stone = { x: way * x, y, wide: luck.between(2.2, 3.2) };
    x += luck.between(3.4, 4.3);
    y += luck.between(1.5, 2.1);
    return stone;
  });
}

/** Where the crystals are. */
function strew({ index, finds, vents, stones, wings, rise, probe, ground }: Omit<World, "crystals">): World["crystals"] {
  const luck = chance(400 + index);
  const all: { x: number; y: number }[] = [];
  const clear = (x: number) => Math.abs(x) < FAR - 2 && [rise, probe, ...finds.map((find) => find.x)].every((other) => Math.abs(other - x) > 1.1);
  for (const way of [-1, 1]) for (let x = 11.5; x < 70; x += luck.between(7.5, 10.5)) {
    const kind = luck();
    // Some to walk through, some to jump for, and some that take more than a jump.
    const some = kind < 0.42 ? [0, 1, 2, 3].map((each) => [each * 1.15, 1]) : kind < 0.75 ? [0, 1, 2, 3, 4].map((each) => [each * 1.1, 1.3 + 1.9 * Math.sin((each / 4) * Math.PI)]) : [0, 1, 2].map((each) => [each * 0.9, (wings ? luck.between(6, 11) : 4.6) + (each % 2) * 0.8]);
    for (const [off, y] of some) if (clear(way * (x + off))) all.push({ x: way * (x + off), y: y + ground(way * (x + off)) });
  }
  for (const x of vents) for (let each = 0; each < 5; each += 1) all.push({ x, y: ground(x) + 3.6 + each * 1.5 });
  return all.concat(stones.flatMap(({ x, y, wide }) => [-0.25, 0.25].map((off) => ({ x: x + off * wide, y: y + 1 }))));
}

const made = new Map<number, World>();
/** Any of them, by how far along it is. */
export function worldOf(index: number): World {
  const before = made.get(index);
  if (before) return before;
  const own = real[index] ?? star(Math.max(OURS, Math.floor(index)));
  const ground = makeGround(own.shape);
  // Those that hang in the air hang so high over the ground that's under them.
  const stones = own.stones.map((stone) => ({ ...stone, y: stone.y + Math.max(ground(stone.x - stone.wide / 2), ground(stone.x), ground(stone.x + stone.wide / 2)) }));
  const there = { place: `On ${own.name}`, ...own, ground, rise: own.shape.rise, stones };
  const world: World = { ...there, crystals: strew(there) };
  made.set(index, world);
  return world;
}
export const MOON = worldOf(0);
/** By name, for an address: "mars", or "star-3". */
export function worldBy(id: string): World | null {
  const own = real.find((each) => each.id === id);
  if (own) return worldOf(own.index);
  const at = Number(/^star-(\d{1,3})$/.exec(id)?.[1]);
  return at ? worldOf(OURS + at - 1) : null;
}
/** Everything there is to pick up on as many of them as anyone knows. */
export const findsOn = (known: number) => new Set(Array.from({ length: known }, (_, index) => worldOf(index).finds.map(({ id }) => id)).flat());

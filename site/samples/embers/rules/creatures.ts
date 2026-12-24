/* What comes out of the dark: how much it can take, and what it does in what order. */
import { below, type Dice } from "./dice.js";

export type Move = {
  name: string;
  /** How hard, and how many times. */
  hits?: readonly [hard: number, times: number];
  /** Ice it puts round itself. Hits have to go through it, and burn doesn't. */
  shell?: number;
  /** Harder with every hit from now on. */
  might?: number;
  /** Frost cards it puts on your ashes. */
  frost?: number;
  /** Warmth you'll be short of next turn. */
  chill?: number;
  /** It takes your kindling away. */
  steals?: true;
  /** It gets back what it takes from you. */
  drinks?: true;
  /** It puts out what burns on it, and shakes off the smoke. */
  douses?: true;
  sleeps?: true;
};

/** As much of a creature as deciding what's next takes. */
type Self = { life: number; most: number; step: number; angry: boolean };

export type Creature = {
  name: string;
  /** For the almanac. */
  words: string;
  /** What it does, in the order it does it. */
  habit: string;
  life: readonly [least: number, most: number];
  rank: "easy" | "common" | "hard" | "last";
  moves: Record<string, Move>;
  /** What it does on which of its turns. */
  next: (self: Self, dice: Dice) => string;
};

const inTurn = (...names: string[]) => ({ step }: Self) => names[step % names.length];

const all = {
  hare: {
    name: "Snow hare", words: "Harmless in summer, by all accounts.", habit: "Kicks twice, kicks twice, then bolts straight at you.",
    life: [28, 32], rank: "easy", moves: { kick: { name: "Kicks", hits: [4, 2] }, bolt: { name: "Bolts at you", hits: [11, 1] } }, next: inTurn("kick", "kick", "bolt"),
  },
  crow: {
    name: "Coal crow", words: "Collects shiny things. You are carrying the shiniest.", habit: "Takes your kindling, caws up frost, then swoops.",
    life: [19, 22], rank: "easy", moves: { peck: { name: "Pecks, and takes your kindling", hits: [5, 1], steals: true }, caw: { name: "Caws up frost", frost: 1 }, swoop: { name: "Swoops", hits: [8, 1] } }, next: inTurn("peck", "swoop", "caw"),
  },
  drift: {
    name: "Drift", words: "It was over there a moment ago.", habit: "Packs itself in ice, then comes down on you. Burn gets through the ice.",
    life: [38, 42], rank: "easy", moves: { pack: { name: "Packs itself in ice", shell: 10, hits: [6, 1] }, slide: { name: "Comes down on you", hits: [14, 1] } }, next: inTurn("pack", "slide"),
  },
  wolf: {
    name: "Lean wolf", words: "It has had a worse winter than you have.", habit: "Howls to begin with, and is harder to hold off with every howl.",
    life: [50, 55], rank: "common", moves: { howl: { name: "Howls", might: 2, shell: 6 }, bite: { name: "Bites", hits: [11, 1] }, worry: { name: "Doesn’t let go", hits: [4, 3] } }, next: inTurn("howl", "bite", "worry"),
  },
  rime: {
    name: "Rime", words: "What the cold looks like when it stands up.", habit: "Fills your ashes with frost, and throws what it’s made of.",
    life: [48, 53], rank: "common", moves: { freeze: { name: "Breathes on your cards", frost: 2, hits: [7, 1] }, spear: { name: "Throws an icicle", hits: [15, 1] }, splinter: { name: "Splinters", hits: [3, 4] } }, next: inTurn("freeze", "spear", "splinter"),
  },
  moth: {
    name: "Lamp moth", words: "It only wants to be near you. That’s the trouble.", habit: "Drinks the light and gets better on it, then sheds dust that costs you warmth.",
    life: [46, 50], rank: "common", moves: { drink: { name: "Drinks the light", hits: [11, 1], drinks: true }, dust: { name: "Sheds cold dust", chill: 1, hits: [7, 1] }, beat: { name: "Beats its wings", hits: [5, 2] } }, next: inTurn("beat", "drink", "dust"),
  },
  stag: {
    name: "Hollow stag", words: "You can see the trees through it.", habit: "Stamps, lowers its head, and then you had better be behind something.",
    life: [82, 88], rank: "hard", moves: { stamp: { name: "Stamps", hits: [6, 2] }, lower: { name: "Lowers its head", shell: 12, might: 2 }, charge: { name: "Charges", hits: [22, 1] } }, next: inTurn("stamp", "lower", "charge"),
  },
  bear: {
    name: "The sleeper", words: "Let sleeping bears lie. You’re standing on this one.", habit: "Asleep for three turns, or until something hits it. Burn and smoke don’t wake it.",
    life: [94, 100], rank: "hard", moves: { sleep: { name: "Sleeps", sleeps: true }, wake: { name: "Gets up", might: 2, shell: 8 }, swipe: { name: "Swipes", hits: [14, 1] }, maul: { name: "Mauls", hits: [7, 2] } },
    next: ({ step, angry }) => (angry ? ["wake", "swipe", "maul"][Math.min(step, 1 + ((step + 1) % 2))] : step < 3 ? "sleep" : "wake"),
  },
  night: {
    name: "The Long Night", words: "It has all the time in the world, and you have one coal.", habit: "Dims you, freezes you, and closes in. At half its life it puts everything out and starts to hurry.",
    life: [170, 170], rank: "last", moves: {
      dusk: { name: "Dims you", chill: 1, hits: [8, 1] }, cold: { name: "Reaches in", hits: [15, 1], frost: 1 }, stars: { name: "Lets the stars fall", hits: [4, 4] },
      midnight: { name: "Strikes midnight", douses: true, might: 2, shell: 14 }, close: { name: "Closes in", hits: [21, 1] },
    },
    next: ({ step, angry }) => (angry ? ["midnight", "close", "stars", "cold"][step === 0 ? 0 : 1 + ((step - 1) % 3)] : ["dusk", "cold", "stars"][step % 3]),
  },
} satisfies Record<string, Creature>;

export type CreatureName = keyof typeof all;
export const creatures: Record<CreatureName, Creature> = all;
export const creatureNames = Object.keys(all) as CreatureName[];

/** Who comes together, by how far into the winter it is. */
export const meetings: Record<Creature["rank"], CreatureName[][]> = {
  easy: [["hare"], ["crow", "crow"], ["drift"]],
  common: [["wolf"], ["rime"], ["moth"], ["hare", "crow"], ["drift", "crow"], ["hare", "hare"]],
  hard: [["stag"], ["bear"]],
  last: [["night"]],
};
export const lifeOf = (name: CreatureName, dice: Dice) => creatures[name].life[0] + below(dice, "foes", creatures[name].life[1] - creatures[name].life[0] + 1);

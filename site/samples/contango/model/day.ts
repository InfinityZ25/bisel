import { bell, chance, hash, luck } from "./chance.js";
import { families } from "./names.js";
import { newsOf, type News } from "./news.js";

/*
 * A day before anybody trades in it: how wild it's going to be, what will be
 * in the news, how busy each part of it is, and where the market as a whole
 * and each family of it are pulled. Everything else follows from that.
 */

/** From eight to half past four, in seconds. */
export const SECONDS = 30_600;
export const OPENS = 8 * 3600;
const DAY = 86_400_000;
/** The first day is a Monday. */
const FIRST = Date.UTC(2027, 2, 1);

/** When a day begins, at midnight, nights and weekends counted. Days before the first are below zero. */
export const midnightOf = (day: number) => FIRST + (Math.floor(day / 5) * 7 + (((day % 5) + 5) % 5)) * DAY;
/** The moment, in milliseconds, of a second of a day. */
export const momentOf = (day: number, second: number) => midnightOf(day) + (OPENS + second) * 1000;
/** The other way: which second of that day it is. */
export const secondOf = (day: number, moment: number) => (moment - midnightOf(day)) / 1000 - OPENS;

const two = (value: number) => String(value).padStart(2, "0");
/** What a clock on the wall says. */
export function sayTime(second: number, exact = false): string {
  const at = OPENS + Math.floor(second);
  return `${two(Math.floor(at / 3600))}:${two(Math.floor(at / 60) % 60)}${exact ? `:${two(at % 60)}` : ""}`;
}
const dates = new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
const shorts = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const sayDay = (day: number, short = false) => (short ? shorts : dates).format(midnightOf(day));

export const weekdayOf = (day: number) => sayDay(day).split(" ")[0].replace(",", "");

/** What part of the day it is. Harrowmark is the next town, and has a market of its own. */
export const parts: readonly { name: string; /** Where there's little room. */ brief?: string; from: number }[] = [
  { name: "The open", from: 0 },
  { name: "Morning", from: 3600 },
  { name: "Lunch", from: 4 * 3600 },
  { name: "Harrowmark opens", brief: "Harrowmark", from: 6 * 3600 },
  { name: "Afternoon", from: 6.75 * 3600 },
  { name: "The close", from: 8 * 3600 },
];
export const partOf = (second: number) => parts.findLast(({ from }) => second >= from)!.name;

export type Day = {
  seed: number;
  index: number;
  /** How wild it is, against an ordinary one, and in a word. */
  wild: number;
  mood: "Calm" | "Ordinary" | "Brisk" | "Wild";
  news: News[];
  /** How much is going on in each second, 1 on average, and the root of it, which is how much prices move. */
  busy: Float32Array;
  moves: Float32Array;
  /** Where everything together has been pulled by each second, and each family beside that, as a logarithm. */
  market: Float32Array;
  kin: Float32Array[];
};

/** How busy a second is, whatever the day: crowded first thing, empty at lunch, livelier when the neighbours open, and a rush to the door. */
const usual = (() => {
  const busy = new Float32Array(SECONDS + 1);
  let sum = 0;
  for (let at = 0; at <= SECONDS; at += 1) {
    const lunch = Math.exp(-(((at - 17_000) / 2600) ** 2));
    busy[at] = (0.72 + 2.1 * Math.exp(-at / 1100) + 0.75 * Math.exp(-Math.max(0, at - 21_600) / 1500) * (at >= 21_600 ? 1 : 0) + 1.5 * Math.exp(-(SECONDS - at) / 1000)) * (1 - 0.5 * lunch);
    sum += busy[at];
  }
  return busy.map((value) => (value * SECONDS) / sum);
})();
const moves = usual.map(Math.sqrt);

/** What a piece of news has done so many seconds after it came: most of it in two minutes, a little too much, and some of that given back. */
export const shapeOf = (since: number) => (since <= 0 ? 0 : 1.22 * (1 - Math.exp(-since / 70)) - 0.22 * (1 - Math.exp(-since / 900)));
/** After this it's in the price. */
export const FADED = 4200;

const made = new Map<string, Day>();
export function dayOf(seed: number, index: number): Day {
  const key = `${seed}|${index}`;
  const known = made.get(key);
  if (known) return known;
  // Calm days follow calm ones: three days of luck go into each.
  const swing = [0, 1, 2].reduce((sum, back) => sum + (chance(seed, index - back + 5000, 3) - 0.5) * [1.5, 1, 0.6][back], 0);
  const wild = Math.min(2.4, Math.max(0.55, Math.exp(swing * 0.85)));
  const news = newsOf(seed, index, wild);
  const random = luck(hash(seed, index, 11));
  /** A pull that wanders, with a mind of its own for an hour or so at a time. */
  const pull = (much: number, felt: (news: News) => boolean) => {
    const path = new Float32Array(SECONDS + 1);
    const step = (much * wild) / Math.sqrt(SECONDS);
    const mine = news.filter(felt);
    let [at, lean] = [bell(random) * much * wild * 0.35, 0];
    let storm = 1;
    path[0] = at;
    for (let second = 1; second <= SECONDS; second += 1) {
      lean = lean * 0.9994 + bell(random) * 0.0005;
      storm += (1 - storm) * 0.0009;
      at += step * (bell(random) * storm * moves[second] * 0.8 + lean);
      for (const item of mine) {
        const since = second - item.at;
        if (since <= 0 || since > FADED) continue;
        if (since === 1) storm = 2.4;
        at += item.worth * (shapeOf(since) - shapeOf(since - 1));
      }
      path[second] = at;
    }
    return path;
  };
  const market = pull(0.0068, (item) => item.about === "all");
  const kin = families.map((_, family) => pull(family === 7 ? 0.0022 : 0.0062, (item) => typeof item.about === "object" && "family" in item.about && item.about.family === family));
  const day: Day = { seed, index, wild, mood: wild < 0.78 ? "Calm" : wild < 1.15 ? "Ordinary" : wild < 1.6 ? "Brisk" : "Wild", news, busy: usual, moves, market, kin };
  if (made.size > 24) made.clear();
  made.set(key, day);
  return day;
}

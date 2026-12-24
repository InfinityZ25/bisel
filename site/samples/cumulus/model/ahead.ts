/* What's coming, and what to do about it: the next change, what to wear, the warnings and the good hours. */
import { DAY, midnight, moonAt, sunAt } from "./heavens.js";
import { towns, type Town } from "./island.js";
import { max, min, ramp } from "./maths.js";
import { clock, dayName, degrees, list, momentName, roughly, speed, whole, whenSaid, windUnits, type Units } from "./say.js";
import { airAt, burns, fallenBetween, snowAt, usual, type Air } from "./weather.js";

/** How far ahead the rail goes. */
export const AHEAD = 48;
const QUARTER = 0.25;
const quarters = (from: number, hours: number) => Array.from({ length: Math.round(hours / QUARTER) + 1 }, (_, index) => from + index * QUARTER);
/** Enough to feel. */
const WET = 0.1;
const isWet = (air: Air) => air.rain > WET;

/** The first hour after one when it's begun to rain for more than a moment, or stopped. */
function turns(town: Town, at: number, hours: number): number | undefined {
  const wet = isWet(airAt(town, at));
  return quarters(at, hours).find((hour) => isWet(airAt(town, hour)) !== wet && (isWet(airAt(town, hour + 0.5)) !== wet || (!wet && fallenBetween(town, hour, hour + 0.5) > 0.12)));
}
/** One line about what happens next. */
export function nextChange(town: Town, at: number, now: number): string {
  const wet = isWet(airAt(town, at));
  const change = turns(town, at, AHEAD);
  if (change === undefined) return wet ? "And it goes on for two days." : "Dry for the next two days.";
  const when = midnight(change) === midnight(at) ? clock(change, 5) : whenSaid(change, now);
  if (wet) return `${airAt(town, at).white > 0.5 ? "Snowing" : "Wet"} until ${when}.`;
  return `Dry until ${when}, then ${airAt(town, change + 0.5).white > 0.5 ? "snow" : "rain"}.`;
}

/** What to put on, for whoever goes out now and comes home in the evening. One sentence, and it has to be a good one. */
export function wear(town: Town, at: number): string {
  const hours = quarters(at, 9).filter((_, index) => index % 2 === 0);
  const airs = hours.map((hour) => airAt(town, hour));
  const cold = min(...airs.map((air) => air.feels));
  const warm = max(...airs.map((air) => air.feels));
  const gust = max(...airs.map((air) => air.gust));
  const snow = max(snowAt(town, at), snowAt(town, at + 9));
  const burn = max(...hours.map((hour, index) => burns(hour, airs[index])));
  const things =
    cold < -9 ? ["Everything you own", "a hat on top of that"]
    : cold < -3 ? ["Your thickest coat", "a scarf", "gloves"]
    : cold < 3 ? ["A proper coat", "a scarf"]
    : cold < 8 ? ["A coat you can do up"]
    : cold < 13 ? (warm > 18 && airs[8].feels > airs[0].feels + 4 ? ["A jumper now, shirt sleeves by the afternoon"] : ["A jumper", "a jacket over it"])
    : cold < 18 ? ["Shirt sleeves", "something for when the sun goes"]
    : warm < 28 ? ["As little as is decent"]
    : ["Linen", "a hat with a brim", "no hurry"];
  if (snow > 2) return `${list([...things, "boots"])}: there ${snow < 2.5 ? "are 2 cm" : `are ${whole(snow)} cm`} lying.`;
  // The first that's worth a hood. Snow may come before it, and can be shaken off.
  const rains = quarters(at, 9).find((hour) => airAt(town, hour).white < 0.5 && isWet(airAt(town, hour)) && fallenBetween(town, hour, hour + 0.5) > 0.1);
  if (rains !== undefined) {
    const when = rains === at ? "it’s wet already" : `it rains from about ${roughly(rains)}`;
    return gust > 58 ? `${list([...things, "a hood"])}: ${when}, and it’s no day for an umbrella.` : `${list([...things, "an umbrella"])}: ${when}.`;
  }
  if (gust > 62) return `${list([...things, "nothing that can take off"])}.`;
  if (burn > 5.5) return `${list([...things, "something on your nose"])}.`;
  return `${list(things)}.`;
}

export type WarningKind = "gale" | "thunder" | "snow" | "ice" | "rain" | "fog" | "heat";
export type Warning = { id: string; kind: WarningKind; level: "warn" | "bad"; name: string; from: number; to: number; /** What it is, in figures. */ about: string; /** What to do. */ advice: string };
/**
 * What's worth one. A warning that's there every other morning is wallpaper, so
 * these are what a town sees now and then: about one morning in seven has
 * something on the glass, and one in a month something red. And each is
 * measured against what they're used to there: a night of frost by the sea is
 * any night in the mountains, and what's a gale inland is washing day on a
 * skerry.
 */
const kinds: Record<WarningKind, { much: (air: Air, town: Town, at: number) => number; from: number; bad: number; /** Hours it has to last. */ long?: number; names: [string, string]; about: (worst: Air, units: Units) => string; advice: string }> = {
  gale: { much: ({ gust }, { open }) => gust / (1 + 0.75 * max(0, open - 1)), from: 86, bad: 100, names: ["Gale", "Storm"], about: ({ gust }, units) => `Gusts of ${speed(gust, units)} ${windUnits[units.wind][0]}`, advice: "Bring in whatever can fly, and close the shutters." },
  thunder: { much: (air) => air.strikes, from: 3, bad: 5.2, long: 1.5, names: ["Thunder", "Violent thunder"], about: ({ strikes }) => `Up to ${whole(strikes)} strikes a minute`, advice: "Come in off the hill, and unplug what you’d miss." },
  snow: { much: ({ rain, white }, { high }) => (rain * white) / (1 + high / 400), from: 3.8, bad: 5.2, names: ["Snow", "Heavy snow"], about: ({ rain, white }) => `Up to ${whole(rain * white * 1.05)} cm an hour`, advice: "Leave early or not at all." },
  ice: { much: ({ temp }, town, at) => (temp < -4 ? usual(town, at) - temp : 0), from: 8, bad: 9.6, long: 2, names: ["Hard frost", "Bitter cold"], about: ({ temp }, units) => `Down to ${degrees(temp, units)}`, advice: "Leave a tap running, and look in on next door." },
  rain: { much: ({ rain, white }, { high }) => (rain * (1 - white)) / (1 + high / 1800), from: 7.2, bad: 9, names: ["Heavy rain", "Torrential rain"], about: ({ rain }) => `${whole(rain)} mm an hour at its worst`, advice: "Clear the gutters while you still can." },
  fog: { much: ({ fog }, { damp }) => fog * (1.15 - 0.2 * damp), from: 0.85, bad: 2, long: 1.5, names: ["Fog", "Fog"], about: ({ fog }) => `You’ll see about ${fog > 0.88 ? 50 : 150} metres`, advice: "Lamps on, and slowly." },
  heat: { much: ({ temp }, town, at) => (temp > 27 ? temp - usual(town, at) : 0), from: 8, bad: 10, long: 2, names: ["Heat", "Fierce heat"], about: ({ temp }, units) => `Up to ${degrees(temp, units)}`, advice: "Shade, water, and everything slowly." },
};

/** Everything worth a warning in the two days after an hour, the soonest first. */
export function warningsFor(town: Town, now: number, units: Units): Warning[] {
  const found: Warning[] = [];
  // From the hour, so that a warning keeps its name from one minute to the next.
  const start = Math.floor(now);
  const line = quarters(start, AHEAD).map((at) => ({ at, air: airAt(town, at) }));
  for (const kind of Object.keys(kinds) as WarningKind[]) {
    const { much, from, bad, long = 0.75, names, about, advice } = kinds[kind];
    let open = null as { from: number; to: number; most: number; worst: Air } | null;
    const close = () => {
      // Shorter than this it's over before anyone has read it. Two of a kind with a lull between them are one.
      if (open && open.to - open.from >= long) {
        const level = open.most >= bad ? "bad" : "warn";
        found.push({ id: `${town.id}-${kind}-${midnight(open.from) / DAY}`, kind, level, name: names[Number(level === "bad")], from: open.from, to: open.to, about: about(open.worst, units), advice });
      }
      open = null;
    };
    for (const { at, air } of line) {
      const value = much(air, town, at);
      if (value >= from) open = { from: open?.from ?? at, to: at + QUARTER, most: max(open?.most ?? 0, value), worst: open && open.most > value ? open.worst : air };
      else if (open && at - open.to > 3) close();
    }
    close();
  }
  const seen = new Set<string>();
  return found.filter(({ id }) => !seen.has(id) && seen.add(id)).sort((one, other) => one.from - other.from);
}
export const warningTime = ({ from, to }: Pick<Warning, "from" | "to">, now: number) => (from <= now ? `Until ${dayName(to, now) === "Today" ? clock(to, 5) : whenSaid(to, now)}` : `${momentName(from, now)} to ${clock(to, 5)}`);

export type Errand = {
  id: string;
  /** "Good for …" */
  name: string;
  /** How many hours in a row it takes. */
  hours: number;
  /** How good an hour is for it, from 0 to 1. */
  good: (air: Air, at: number) => number;
  none: string;
};
const light = (at: number) => ramp(sunAt(at).high, -1, 5);
const dry = (air: Air) => ramp(air.rain, 0.12, 0.01);
export const errands: Errand[] = [
  { id: "washing", name: "the washing", hours: 4, good: (air, at) => dry(air) * light(at) * ramp(air.wind, 3, 14) * ramp(air.gust, 66, 44) * ramp(air.temp, 1, 9) * (0.55 + 0.45 * (1 - air.cover)) * (1 - air.fog), none: "Not in the next two days. Put a rack by the stove." },
  { id: "walk", name: "a walk", hours: 2, good: (air, at) => dry(air) * light(at) * ramp(air.feels, -6, 9) * ramp(air.feels, 33, 25) * ramp(air.gust, 72, 34) * (0.6 + 0.4 * (1 - air.cover)) * (1 - 0.7 * air.fog), none: "Not in the next two days. The stairs count." },
  { id: "kite", name: "a kite", hours: 1.5, good: (air, at) => dry(air) * light(at) * ramp(air.wind, 11, 20) * ramp(air.wind, 46, 34) * (1 - air.fog) * Number(air.strikes < 0.2), none: "Not in the next two days: too much wind, too little, or too wet." },
  { id: "stars", name: "the stars", hours: 2, good: (air, at) => { const moon = moonAt(at); return dry(air) * ramp(sunAt(at).high, -9, -15) * ramp(air.cover, 0.5, 0.16) * (1 - 0.6 * air.veil) * (1 - air.fog) * (1 - 0.45 * moon.lit * ramp(moon.high, -2, 12)); }, none: "Not in the next two nights. They’ll still be there." },
  { id: "paint", name: "painting the shed", hours: 6, good: (air, at) => dry(air) * ramp(sunAt(at).high, -3, 2) * ramp(air.temp, 5, 11) * ramp(air.gust, 60, 34) * (1 - air.fog), none: "Not in the next two days. The shed has waited this long." },
];
export type Stretch = { from: number; to: number; much: number };
/** The best stretch for an errand, or null when none is good enough. */
export function bestHours(town: Town, errand: Errand, now: number): Stretch | null {
  const line = quarters(Math.ceil(now * 4) / 4, AHEAD).map((at) => ({ at, good: errand.good(airAt(town, at), at) }));
  const long = Math.round(errand.hours / QUARTER);
  let best: Stretch | null = null;
  for (let index = 0; index + long < line.length; index++) {
    // As good as its worst quarter of an hour, or nearly: one shower is enough for the washing.
    const part = line.slice(index, index + long);
    const worst = min(...part.map(({ good }) => good));
    if (worst < 0.12) continue;
    const much = 0.65 * worst + 0.35 * (part.reduce((sum, { good }) => sum + good, 0) / long);
    // Sooner is better, all else being equal.
    if (much > 0.22 && (!best || much > best.much + 0.02)) best = { from: line[index].at, to: line[index + long].at, much };
  }
  if (!best) return null;
  // It's longer than it needs to be for as long as it stays that good.
  while (best.to - best.from < 10) {
    const next = line.find(({ at }) => at === best!.to + QUARTER);
    if (!next || next.good < best.much * 0.85) break;
    best.to = next.at;
  }
  return best;
}

/** The town with the most to look at just now, for someone who hasn't chosen one. */
export function liveliest(at: number): Town {
  const worth = (town: Town) => {
    const air = airAt(town, at);
    const { high } = sunAt(at);
    // Clouds with holes in them, a low sun, a little rain, thunder far off: not a grey lid, and not nothing.
    return 1 - Math.abs(air.cover - 0.42) * 1.6 + ramp(high, 24, 4) * ramp(high, -5, 0) * (1 - air.cover) + 0.4 * ramp(air.strikes, 0.3, 2) + 0.35 * ramp(air.rain, 0, 1) * (1 - air.cover) - air.fog * 0.5 + Number(town.view !== "plain") * 0.1;
  };
  return towns.reduce((best, town) => (worth(town) > worth(best) ? town : best));
}

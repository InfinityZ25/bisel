/* The weather in a town: what's overhead, and what the place makes of it. */
import { DAY, midnight, sunAt, yearShare } from "./heavens.js";
import type { Town } from "./island.js";
import { around, atan2, between, cos, exp, floor, hypot, max, min, mix, PI, rad, ramp, sin, TURN, wander } from "./maths.js";
import { lowsAt, overhead } from "./systems.js";

/** Everything about the air at one hour. Each is a plain number, so that between two hours is just in between. */
export type Air = {
  temp: number;
  /** What it feels like, with the wind and the damp in it. */
  feels: number;
  dew: number;
  pressure: number;
  /** Hectopascals more than three hours before. */
  trend: number;
  /** Kilometres an hour: the steady wind, and what it does at its worst. */
  wind: number;
  gust: number;
  /** Where it's going, in kilometres an hour towards the east and the south. */
  u: number;
  v: number;
  cover: number;
  veil: number;
  tall: number;
  /** Millimetres of water an hour, however it falls. */
  rain: number;
  /** How much of that is snow, from 0 to 1. */
  white: number;
  fog: number;
  strikes: number;
  /** Kilometres to the lightning. */
  far: number;
  /** Shares of where in the system it is. */
  ahead: number;
  mildly: number;
  front: number;
  behind: number;
};

/** How warm the time of year is, from 0 in late January to 1 in late July. */
export const summer = (at: number) => 0.5 + 0.5 * cos(TURN * (yearShare(at) - 0.565));

/** The day's own swing, from -1 a little after sunrise to 1 in mid-afternoon. */
function swing(at: number) {
  const hour = around(at, DAY);
  const low = 6.4 - 1.6 * (summer(at) - 0.5) * 2;
  const high = 14.8;
  return hour >= low && hour < high ? -cos((PI * (hour - low)) / (high - low)) : cos((PI * around(hour - high, DAY)) / (DAY - (high - low)));
}

/** Degrees the land has at sea level, before the weather has its say. */
const season = (town: Town, at: number) => 11.2 + (summer(at) - 0.5) * (14 + 8 * town.inland) - 0.4 * town.inland;

/** What a day at that time of year is like there, taken all in all. */
export const usual = (town: Town, at: number) => season(town, at) - town.high * 0.0063;

function reckon(town: Town, at: number): Omit<Air, "trend"> {
  const sun = sunAt(at).high;
  const sunny = max(0, sin(sun * rad));
  const warm = summer(at);
  const warmth = ramp(sunny, 0.2, 0.85) * (0.35 + 0.65 * warm) * (0.5 + 0.5 * town.inland) * ramp(swing(at), -0.4, 0.7);
  const over = overhead(lowsAt(at), town.x, town.y, at, warmth);

  // On a fair afternoon the sea sends a little of its own.
  const breeze = town.tides ? 11 * ramp(sunny, 0.35, 0.9) * (1 - over.cover) : 0;
  const [u, v] = [(over.u * town.open) - breeze * 0.4, (over.v * town.open) - breeze];
  const wind = min(118, hypot(u, v) * (0.92 + 0.16 * wander(at * 1.7, town.x)));
  const gust = wind * (1.28 + 0.34 * max(over.front, over.behind * over.tall, over.strikes / 5) + 0.1 * warmth) + 3;

  // Cloud is a lid by day and a blanket by night, so it takes from both ends of the swing.
  const swings = (2.1 + 4.6 * (0.35 + 0.65 * warm) * (0.72 + 0.5 * town.inland)) * (1 - 0.68 * over.cover) * (1 - 0.35 * ramp(wind, 15, 60));
  const wet = ramp(over.rain, 0, 5);
  const climb = town.high * 0.0063;
  const temp = season(town, at) + swing(at) * swings + over.mild * (0.8 + 0.35 * town.inland) - climb - 1.8 * wet;
  const dew = min(temp, season(town, at) - climb * 0.9 - 5.4 + 6.2 * over.moist + over.mild * 0.6 - 1.2 * (1 - over.moist) * swing(at));

  // Fog wants a clear, still night and somewhere low to lie. By the sea it comes in with mild air.
  const calm = ramp(wind, 15, 5);
  const early = ramp(sunny, 0.42, 0.08) * ramp(swing(at), 0.35, -0.45);
  const lies = calm * early * (1 - over.cover * 0.7) * ramp(wander(floor(at / DAY + 0.5) + 0.5, town.y) + town.damp * 0.62, 0.62, 1.02);
  const drifts = town.tides ? over.mildly * ramp(wind, 34, 12) * town.damp : 0;
  const fog = between(max(lies * (0.4 + 0.6 * town.damp), drifts), 0, 1) * (1 - 0.6 * wet);

  const damp = exp((17.62 * dew) / (243.12 + dew));
  const feels = temp + 0.33 * 6.112 * damp - 0.7 * (wind / 3.6) * 0.62 - 3.6 + 1.6 * sunny * (1 - over.cover);
  return { temp, feels, dew, pressure: over.pressure, wind, gust, u, v, cover: max(over.cover, fog * 0.5), veil: over.veil, tall: over.tall, rain: over.rain, white: ramp(temp, 1.9, 0.2), fog, /* Cold air has less to be angry with. */ strikes: over.strikes * mix(0.25, 1, ramp(temp + climb, -4, 13)), far: over.far, ahead: over.ahead, mildly: over.mildly, front: over.front, behind: over.behind };
}

const names = ["temp", "feels", "dew", "pressure", "trend", "wind", "gust", "u", "v", "cover", "veil", "tall", "rain", "white", "fog", "strikes", "far", "ahead", "mildly", "front", "behind"] as const satisfies readonly (keyof Air)[];
/** Quarters of an hour in a day. It's worked out for those, and in between it's in between. */
const PARTS = 96;

/** A town's day: a line of figures for each quarter of an hour, and what has come down and lies there. */
type Page = { airs: Air[]; /** Millimetres since midnight, by quarters. */ fallen: Float32Array; /** Centimetres of snow on the ground. */ lying: Float32Array };
const books = new Map<string, Map<number, Page>>();
/** A book doesn't grow for ever: someone who looks at a year of days keeps the last forty. */
const KEPT = 40;

const settles = (lying: number, air: Pick<Air, "temp" | "rain" | "white">, hours: number) => max(0, lying + (air.rain * air.white * 1.05 - max(0, air.temp - 0.4) * 0.22 - air.rain * (1 - air.white) * 0.25 - lying * 0.004) * hours);

function pageOf(town: Town, day: number): Page {
  let book = books.get(town.id);
  if (!book) books.set(town.id, (book = new Map()));
  let page = book.get(day);
  if (page) return page;
  const start = day * DAY;
  // The snow that was there already: the four days before, an hour at a time.
  let snow = book.get(day - 1)?.lying[PARTS] ?? -1;
  if (snow < 0) {
    snow = 0;
    for (let hour = -96; hour < 0; hour++) snow = settles(snow, reckon(town, start + hour), 1);
  }
  const airs: Air[] = [];
  const [fallen, lying] = [new Float32Array(PARTS + 1), new Float32Array(PARTS + 1)];
  lying[0] = snow;
  const before = Array.from({ length: 12 }, (_, part) => reckon(town, start + (part - 12) / 4).pressure);
  for (let part = 0; part <= PARTS; part++) {
    const air = reckon(town, start + part / 4) as Air;
    air.trend = air.pressure - (part < 12 ? before[part] : airs[part - 12].pressure);
    airs.push(air);
    if (part === PARTS) break;
    fallen[part + 1] = fallen[part] + air.rain / 4;
    lying[part + 1] = settles(lying[part], air, 0.25);
  }
  page = { airs, fallen, lying };
  if (book.size >= KEPT) book.delete(book.keys().next().value!);
  book.set(day, page);
  return page;
}

/** The air in a town at any hour. */
export function airAt(town: Town, at: number): Air {
  const day = floor(at / DAY);
  const { airs } = pageOf(town, day);
  const part = (at - day * DAY) * 4;
  const [one, other, share] = [airs[floor(part)], airs[min(PARTS, floor(part) + 1)], part % 1];
  const air = {} as Air;
  for (const name of names) air[name] = mix(one[name], other[name], share);
  return air;
}
const within = (row: Float32Array, at: number) => mix(row[floor(at)], row[min(PARTS, floor(at) + 1)], at % 1);
/** Centimetres of snow on the ground. */
export const snowAt = (town: Town, at: number) => within(pageOf(town, floor(at / DAY)).lying, around(at, DAY) * 4);
/** Millimetres that have come down between two hours. */
export function fallenBetween(town: Town, from: number, to: number): number {
  if (to <= from) return 0;
  let all = 0;
  for (let day = floor(from / DAY); day <= floor(to / DAY); day++) {
    const { fallen } = pageOf(town, day);
    all += (day === floor(to / DAY) ? within(fallen, around(to, DAY) * 4) : fallen[PARTS]) - (day === floor(from / DAY) ? within(fallen, around(from, DAY) * 4) : 0);
  }
  return max(0, all);
}

/** Where the wind comes from, in degrees round the compass from north. */
export const windFrom = ({ u, v }: Pick<Air, "u" | "v">) => around(atan2(-u, v) / rad, 360);
const points = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
export const pointOf = (degrees: number) => points[floor(around(degrees + 22.5, 360) / 45)];
const forces: [below: number, name: string][] = [[2, "Calm"], [6, "Light air"], [12, "Light breeze"], [20, "Gentle breeze"], [29, "Moderate breeze"], [39, "Fresh breeze"], [50, "Strong breeze"], [62, "Near gale"], [75, "Gale"], [89, "Severe gale"], [103, "Storm"], [118, "Violent storm"]];
/** Beaufort's number for a wind, and his name for it. */
export const forceOf = (wind: number): [number: number, name: string] => {
  const force = forces.findIndex(([below]) => wind < below);
  return force < 0 ? [12, "Hurricane"] : [force, forces[force][1]];
};
/** From 0 to 11: how soon the sun burns. */
export const burns = (at: number, air: Pick<Air, "cover">) => 10 * max(0, sin(sunAt(at).high * rad)) ** 2.3 * (1 - 0.72 * air.cover ** 2);
/** How much of the light of an open sky there is, from 0 to 1. */
export const daylightIn = (at: number, air: Pick<Air, "cover" | "fog">) => ramp(sunAt(at).high, -8, 24) * (1 - 0.45 * air.cover) * (1 - 0.3 * air.fog);

export type Day = { start: number; least: number; most: number; rain: number; snow: number; gust: number; /** The hour that stands for it: the one most like the rest of the daylight. */ typical: number; air: Air };
/** A day in a few figures. */
export function dayOf(town: Town, at: number): Day {
  const start = midnight(at);
  const { airs, fallen } = pageOf(town, start / DAY);
  let [least, most, gust, snow] = [99, -99, 0, 0];
  for (const air of airs) {
    least = min(least, air.temp);
    most = max(most, air.temp);
    gust = max(gust, air.gust);
    snow += (air.rain * air.white) / 4;
  }
  // By day, and not so late in winter that the sun's already going.
  const light = Array.from({ length: 8 }, (_, index) => start + 9 + index).filter((hour) => sunAt(hour).high > 9);
  const mean = (name: "cover" | "rain") => light.reduce((sum, hour) => sum + airAt(town, hour)[name], 0) / light.length;
  const [cover, rain] = [mean("cover"), mean("rain")];
  const off = (hour: number) => {
    const air = airAt(town, hour);
    return Math.abs(air.cover - cover) + Math.abs(ramp(air.rain, 0, 2.5) - ramp(rain, 0, 1.6)) * 0.8;
  };
  const typical = light.reduce((best, hour) => (off(hour) < off(best) ? hour : best));
  return { start, least, most, rain: fallen[PARTS], snow, gust, typical, air: airAt(town, typical) };
}
/** How much water there is in the air against what it could hold, from 0 to 1. */
export const damp = ({ temp, dew }: Pick<Air, "temp" | "dew">) => {
  const holds = (degrees: number) => exp((17.62 * degrees) / (243.12 + degrees));
  return min(1, holds(dew) / holds(temp));
};
/** Kilometres you can see. */
export const seesFar = (air: Pick<Air, "temp" | "dew" | "rain" | "white" | "fog">) => {
  const clear = 52 * (1 - 0.72 * ramp(damp(air), 0.45, 1) ** 2) / (1 + air.rain * (0.7 + 3.4 * air.white));
  return max(0.05, exp(mix(Math.log(clear), Math.log(0.06), ramp(air.fog, 0.08, 0.85))));
};
/** Minutes until it burns someone who's pale and stays out, or null when it won't. */
export const burnsIn = (burn: number) => (burn < 2.5 ? null : 200 / burn);

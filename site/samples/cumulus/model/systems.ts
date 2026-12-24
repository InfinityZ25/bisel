/*
 * What comes over the island. Depressions cross the map from the west one after
 * another, each with a warm front, the mild air behind it and a cold front to
 * finish, and between them there's a ridge. Everything else is read off that:
 * the wind from the slope of the pressure, the rain from how far the front is.
 * It depends on the date and nothing else, so tomorrow comes true.
 */
import { abs, dice, exp, floor, hypot, max, min, patches, ramp, wander } from "./maths.js";
import { wetness } from "./island.js";

/** Hours from one depression to the next, on average. */
const EVERY = 47;

export type Low = {
  /** Where its middle is at an hour, in kilometres on the map. */
  x: number; y: number;
  /** Hectopascals below the rest. */
  deep: number;
  /** Kilometres to where the wind is strongest. */
  reach: number;
  /** From 0 to 1: it grows, lives and fills. */
  life: number;
  /** Which one it is, so that each has its own ways. */
  key: number;
  speed: number;
};

/** The ones that could matter at an hour. */
export function lowsAt(at: number): Low[] {
  const now = floor(at / EVERY);
  const lows: Low[] = [];
  for (let key = now - 3; key <= now + 2; key++) {
    const strong = dice(key, 11);
    // One in six never comes to anything, and the weather holds.
    if (strong < 0.17) continue;
    const speed = 23 + dice(key, 12) * 15;
    const past = at - (key + 0.15 + dice(key, 13) * 0.7) * EVERY;
    const life = ramp(past, -46, -18) * ramp(past, 52, 22);
    if (life <= 0) continue;
    // Nearly all of them pass to the north, which leaves the island in the mild air.
    const [middle, climbs] = [-90 + dice(key, 14) * 250, -0.16 + dice(key, 15) * 0.2];
    lows.push({ x: WIDTH / 2 + past * speed, y: middle + past * speed * climbs, deep: 5 + strong ** 1.5 * 27, reach: 200 + dice(key, 16) * 120, life, key, speed });
  }
  return lows;
}
const WIDTH = 640;

/** How far ahead of it the warm front lies, this far south of the middle, and how far behind it the cold one. */
const warmAt = (south: number) => 34 + 0.62 * max(0, south) + 0.12 * max(0, -south);
const coldAt = (south: number) => (south > 0 ? -6 - 0.42 * south : warmAt(south) - 14);
/** Fronts are strongest near the middle, and don't go on for ever. */
const strengthAt = (low: Low, south: number) => ramp(south, -230, -40) * ramp(south, low.reach * 2.4, low.reach * 1.1) * low.life * (0.35 + 0.65 * min(1, low.deep / 20));

const pressureOf = (lows: Low[], x: number, y: number, at: number) => {
  let pressure = 1019 + (wander(at / 130, 31) - 0.5) * 16 + (patches((x - at * 9) / 420, (y + at * 3) / 360, 32) - 0.5) * 17;
  for (const low of lows) {
    const [dx, dy] = [x - low.x, y - low.y];
    pressure -= low.deep * low.life * exp(-(dx * dx + dy * dy) / (2 * low.reach * low.reach * 1.5));
    // Along the cold front lies a trough. It's what makes the wind turn all at once.
    const past = (dx - coldAt(dy)) / 64;
    pressure -= 3 * strengthAt(low, dy) * exp(-past * past);
  }
  return pressure;
};

export type Overhead = {
  pressure: number;
  /** Kilometres an hour towards the east and towards the south, over open sea. */
  u: number; v: number;
  /** Low and middling cloud, how much of the sky it covers. */
  cover: number;
  /** High, thin cloud. */
  veil: number;
  /** How tall the clouds stand, from a layer at 0 to an anvil at 1. */
  tall: number;
  /** Millimetres an hour. */
  rain: number;
  /** Degrees this air is warmer than the season. */
  mild: number;
  /** How damp the air is, from 0 to 1. */
  moist: number;
  /** Lightning, strikes a minute, and the kilometres to the nearest. */
  strikes: number; far: number;
  /** Shares of the ways of the weather, for words: ahead of the warm front, in the mild air, on the cold front, behind it. */
  ahead: number; mildly: number; front: number; behind: number;
};

/** How hard a slope of one hectopascal in a kilometre blows. */
const BLOWS = 560;

/** The weather over a place, whatever the place is. `warmth` is how warm the season and the hour make the ground, from 0 to 1. */
export function overhead(lows: Low[], x: number, y: number, at: number, warmth: number): Overhead {
  const pressure = pressureOf(lows, x, y, at);
  const [east, south] = [(pressureOf(lows, x + 12, y, at) - pressure) / 12, (pressureOf(lows, x, y + 12, at) - pressure) / 12];
  // Round the low against the clock, and a little inwards.
  const u = BLOWS * (south - 0.34 * east);
  const v = BLOWS * (-east - 0.34 * south);

  // Showers and gaps are patches that go along with the wind.
  const [along, down] = [x - at * 33, y - at * 4];
  const cells = patches(along / 30, down / 26, 41) * 0.65 + patches(along / 13, down / 13, 42) * 0.35;
  const wide = patches(along / 190, down / 150, 43);

  // Between systems: high pressure clears it, and the afternoon makes its own small clouds.
  const grey = ramp(patches((x - at * 21) / 260, (y - at * 6) / 210, 44), 0.5, 0.72) * ramp(pressure, 1034, 1016);
  let clear = (1 - (0.1 + 0.3 * wide) * (0.4 + 0.6 * cells) - 0.32 * (0.35 + 0.65 * warmth) * ramp(cells, 0.38, 0.72)) * (1 - 0.86 * grey);
  let veil = 0.55 * ramp(wide, 0.42, 0.8);
  let [tall, mild, moist, strikes, far] = [0.12 + 0.3 * ramp(cells, 0.4, 0.75) * (0.4 + 0.6 * warmth), (wander(at / 58, 45) - 0.5) * 6.5, 0.4 + 0.3 * wide, 0, 40];
  // A grey sky with nothing behind it still lets a little go.
  let rain = 0.8 * ramp(grey, 0.7, 1) * ramp(cells, 0.5, 0.75);
  let [ahead, mildly, front, behind] = [0, 0, 0, 0];

  for (const low of lows) {
    const [dx, dy] = [x - low.x, y - low.y];
    const much = strengthAt(low, dy);
    if (much < 0.01) continue;
    const early = dx - warmAt(dy);
    const late = coldAt(dy) - dx;
    // Ahead of it the sky comes down in steps: veils, a grey sheet, and then the rain.
    veil = max(veil, much * ramp(early, 620, 330) * ramp(early, 30, 160));
    const sheet = much * ramp(early, 330, 110) * ramp(early, -70, -10);
    const steady = much * ramp(early, 175, 60) * ramp(early, -34, 0);
    // The mild air: low cloud and drizzle, with breaks far from the middle.
    const sector = much * ramp(early, 26, -30) * ramp(late, 26, -14);
    const line = much * exp(-(((late - 8) / 24) ** 2));
    const after = much * ramp(late, 26, 90) * ramp(late, 620, 300);
    clear *= (1 - 0.97 * sheet) * (1 - sector * (0.62 + 0.36 * cells)) * (1 - line) * (1 - after * (0.18 + 0.7 * ramp(cells, 0.42, 0.7)));
    const heavy = 0.45 + low.deep / 34;
    rain += steady * heavy * (0.4 + 2 * cells) + sector * 0.7 * ramp(cells, 0.52, 0.8) + line * heavy * (2.4 + 5.5 * cells) + after * heavy * 5 * ramp(cells, 0.58, 0.82);
    tall = max(tall, line * 0.95, after * (0.35 + 0.6 * ramp(cells, 0.5, 0.8)));
    mild += -1.2 * much * ramp(early, 260, 60) * ramp(early, -10, 20) + 4.4 * sector - 3.4 * much * ramp(late, 0, 60) * ramp(late, 900, 380);
    moist += 0.42 * max(sheet, sector, line) - 0.1 * after;
    // It only thunders where the cold front is sharp. One in three has it in it, and in summer nearly all of them.
    const angry = ramp(dice(low.key, 17) + warmth * 0.55 + low.deep / 90, 0.72, 0.98) * much * (0.55 + 0.45 * ramp(cells, 0.3, 0.6));
    const from = abs(late - 6);
    if (angry > 0.15 && from < 46) {
      strikes = max(strikes, angry * 5 * ramp(from, 46, 8));
      far = min(far, 1.6 + from * 0.34 + dice(floor(at * 6), low.key) * 2.4);
    }
    [ahead, mildly, front, behind] = [max(ahead, sheet), max(mildly, sector), max(front, line), max(behind, after)];
  }

  // Hot afternoons over land blow themselves up now and then.
  const boils = ramp(warmth, 0.74, 0.96) * ramp(pressure, 1021, 1012) * ramp(cells, 0.62, 0.8);
  rain += boils * 9;
  tall = max(tall, boils);
  clear *= 1 - 0.8 * boils;
  if (boils > 0.35) [strikes, far] = [max(strikes, boils * 4), min(far, 2 + (1 - boils) * 9)];

  rain *= wetness(x, y);
  const cover = max(0, min(1, 1 - clear));
  return { pressure, u, v, cover: max(cover, ramp(rain, 0.05, 0.8) * 0.82), veil, tall, rain: rain < 0.06 ? 0 : rain, mild, moist: min(1, moist), strikes, far, ahead, mildly, front, behind };
}
export const windAt = (over: Pick<Overhead, "u" | "v">) => hypot(over.u, over.v);

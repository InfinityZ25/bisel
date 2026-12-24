import { bell, chance, hash, luck } from "./chance.js";
import { FADED, SECONDS, shapeOf, type Day } from "./day.js";
import type { Instrument } from "./names.js";

/*
 * One thing being traded for one day, a second at a time: an order book with
 * everybody's orders waiting in it, and the traders who put them there and take
 * them away. Nobody sets the price. It's wherever the last two met.
 *
 * All of it comes from the day and the seed, so a lane can be run again from
 * the start, or from where it was kept, and it's the same to the last lot.
 */

/** Everybody who trades here, by their manner. */
export const traders = [
  { name: "The crowd", manner: "Small lots, either way, all day. Nobody in particular." },
  { name: "The clerk", manner: "Has a list, and works through it: the same size, on the same side, every so many seconds. Count, and you’ll know when." },
  { name: "The hare", manner: "Buys what’s going up because it’s going up. Leaves the same way." },
  { name: "The bookkeeper", manner: "Knows what it’s worth and takes whoever is wrong. Seldom late." },
  { name: "The patient one", manner: "One very large order at a round price, and all day to wait. Prices stop there." },
  { name: "The shy one", manner: "Shows a large order too, and takes it away as you come near." },
  { name: "The iceberg", manner: "Shows a little at a time. When it’s taken there’s as much again, for longer than you’d think." },
  { name: "The mender", manner: "Buys and sells at once, for the difference. Goes home when there’s news." },
] as const;
export const CROWD = 0, CLERK = 1, HARE = 2, KEEPER = 3, PATIENT = 4, SHY = 5, BERG = 6;

/** Prices whose orders are known, round where it's trading. A power of two, so a price finds its place with one operation. */
export const REACH = 512;
const MASK = REACH - 1;
const NEAR = 190;
/** How many trades are remembered. */
export const TAPE = 512;
const WALLS = 6;
/** Seconds in a bar, the shortest there is. */
export const BAR = 10;
export const BARS = SECONDS / BAR;
/** How often it's written down how everything stands, to come back to. */
export const KEPT = 900;

export type Kept = { t: number; luck: number; numbers: Float64Array; depth: Int32Array; walls: Int32Array; recent: Int32Array };

export type Lane = {
  readonly instrument: Instrument;
  readonly day: Day;
  /** Seconds gone. */
  readonly t: number;
  /** In ticks: the last price, and the best there is on either side. */
  readonly last: number;
  readonly bid: number;
  readonly ask: number;
  /** What it opened and closed at, before today. */
  readonly before: number;
  readonly traded: number;
  /** How many wait at a price. Bids up to `bid`, offers from `ask`, and nothing in between. */
  sizeAt: (tick: number) => number;
  /** How large an ordinary order is, and how many usually wait at one price. */
  readonly usual: number;
  readonly deep: number;
  /** The trades, one after another in a ring. `count` is how many there have been. */
  readonly tape: { readonly count: number; at: Float32Array; tick: Int32Array; size: Int32Array; /** Who took it, and in the top bit whether they bought. */ who: Uint8Array };
  /** What happened in every ten seconds, in ticks. */
  readonly bars: { open: Int32Array; high: Int32Array; low: Int32Array; close: Int32Array; volume: Float32Array };
  step: () => void;
  keep: () => Kept;
  back: (kept: Kept) => void;
  /** Kept every quarter of an hour, by number. */
  readonly shelf: Kept[];
};

const L = 0, TREND = 1, STORM = 2, BID = 3, ASK = 4, LAST = 5, LOW = 6, HIGH = 7, TRADED = 8, COUNT = 9;

type Errand = { from: number; to: number; side: 1 | -1; every: number; clip: number };

export function createLane(instrument: Instrument, day: Day, before: number, record?: Pick<Lane, "bars" | "shelf">): Lane {
  const own = hash(day.seed, day.index * 97 + 13, instrument.index);
  const random = luck(own);
  const { tick, wild, market: follows, kin: close } = instrument;
  const [all, family] = [day.market, day.kin[instrument.family]];
  const mean = instrument.traded / SECONDS;
  const grain = Math.max(1, instrument.lot / 10);
  const by = 1 / grain;
  const lots = (value: number) => (value * by < 1.5 ? grain : ((value * by + 0.5) | 0) * grain);
  /** A trade or so a second when it's busy: whoever trades more trades larger. */
  const often = Math.min(2.2, 0.5 + mean ** 0.25 * 0.16);
  const usual = lots((mean / often) * 0.62);
  const deep = lots(mean * 11);
  // What's its own is what's left of an ordinary day's going once the rest has had its part.
  const alone = Math.sqrt(Math.max(wild * wild * 0.3, wild * wild - (follows * 0.0068) ** 2 - (close * 0.0062) ** 2)) * day.wild;
  const jitter = alone / Math.sqrt(SECONDS);
  const felt = day.news.filter((item) => typeof item.about === "object" && "one" in item.about && item.about.one === instrument.index);
  const errands: Errand[] = Array.from({ length: Math.floor(chance(own, 1) * 4) }, (_, index) => {
    const from = 600 + chance(own, 2, index) * (SECONDS - 6000);
    return { from, to: from + 900 + chance(own, 3, index) * 4200, side: chance(own, 4, index) < 0.5 ? -1 : 1, every: 9 + Math.floor(chance(own, 5, index) * 26), clip: lots(usual * (1.6 + chance(own, 6, index) * 2.4)) };
  });

  const depth = new Int32Array(REACH);
  const walls = new Int32Array(WALLS * 5);
  const recent = new Int32Array(32);
  const n = new Float64Array(10);
  const tape = { count: 0, at: new Float32Array(TAPE), tick: new Int32Array(TAPE), size: new Int32Array(TAPE), who: new Uint8Array(TAPE) };
  const bars = record?.bars ?? { open: new Int32Array(BARS), high: new Int32Array(BARS), low: new Int32Array(BARS), close: new Int32Array(BARS), volume: new Float32Array(BARS) };
  const shelf = record?.shelf ?? [];
  let t = 0;

  /** How many the mender and everyone behind him would have at a price, so far from the best. It changes slowly, and each price has its own idea. */
  const wanted = (level: number, away: number) => {
    const slow = Math.floor((t + (level & 63) * 41) / 420);
    const mind = chance(level, slow, own);
    let many = deep * (0.3 + 0.7 * Math.min(1, away / 5)) * (0.28 + 1.5 * mind * mind) * (1 / (1 + (away / 70) ** 2) + 0.12);
    if (level % 50 === 0) many *= 2.6;
    else if (level % 10 === 0) many *= 1.7;
    if (away < 12 && n[STORM] > 1.5) many /= n[STORM] * 0.8;
    return many;
  };
  const fill = (level: number, away: number) => void (depth[level & MASK] = lots(wanted(level, away)));
  /** Prices come into sight as it moves. */
  const see = () => {
    while (n[HIGH] < n[ASK] + NEAR) fill((n[HIGH] += 1), n[HIGH] - n[ASK]);
    n[LOW] = Math.max(n[LOW], n[HIGH] - MASK);
    while (n[LOW] > n[BID] - NEAR) fill((n[LOW] -= 1), n[BID] - n[LOW]);
    n[HIGH] = Math.min(n[HIGH], n[LOW] + MASK);
  };

  /** How many large orders are standing. */
  let standing = 0;
  const wallAt = (level: number) => {
    for (let at = 0; at < walls.length; at += 5) if (walls[at] === level && walls[at + 1] > 0) return at;
    return -1;
  };
  const print = (level: number, size: number, side: number, who: number, part: number) => {
    const at = tape.count % TAPE;
    tape.at[at] = t - 1 + part;
    tape.tick[at] = level;
    tape.size[at] = size;
    tape.who[at] = who | (side > 0 ? 128 : 0);
    tape.count += 1;
    n[COUNT] = tape.count;
    n[LAST] = level;
    n[TRADED] += size;
    const bar = Math.floor((t - 1) / BAR);
    if (!bars.volume[bar] || fresh) {
      fresh = false;
      bars.volume[bar] = 0;
    }
    bars.volume[bar] += size;
    if (level > bars.high[bar]) bars.high[bar] = level;
    if (level < bars.low[bar]) bars.low[bar] = level;
  };
  let fresh = false;
  /** Somebody takes what's there, and what they don't get here they get at the next price. */
  const take = (side: number, size: number, who: number, part: number) => {
    for (let levels = 0; size > 0 && levels < 6; levels += 1) {
      const level = side > 0 ? n[ASK] : n[BID];
      const place = level & MASK;
      const got = Math.min(size, depth[place]);
      if (got > 0) {
        print(level, got, side, who, part);
        depth[place] -= got;
        size -= got;
        const wall = standing ? wallAt(level) : -1;
        if (wall >= 0) {
          walls[wall + 1] -= got;
          // Taken, and there's as much again.
          if (walls[wall + 3] === BERG && walls[wall + 1] > 0 && depth[place] < usual * 3) depth[place] += Math.min(walls[wall + 1], lots(usual * 5));
        }
      }
      if (depth[place] <= 0) {
        depth[place] = 0;
        if (side > 0) n[ASK] += 1;
        else n[BID] -= 1;
        while (depth[(side > 0 ? n[ASK] : n[BID]) & MASK] <= 0) fill(side > 0 ? n[ASK] : n[BID], 0);
      }
    }
  };

  const build = () => {
    if (random() > 0.0042 * (0.5 + day.wild * 0.5)) return;
    for (let at = 0; at < walls.length; at += 5) {
      if (walls[at + 1] > 0) continue;
      const side = random() < 0.5 ? -1 : 1;
      const about = (side > 0 ? n[ASK] : n[BID]) + side * (4 + random() * 40);
      const level = random() < 0.75 ? Math.round(about / 10) * 10 : Math.round(about / 5) * 5;
      if ((side > 0 ? level <= n[ASK] : level >= n[BID]) || wallAt(level) >= 0) return;
      const luckily = random();
      const who = luckily < 0.5 ? PATIENT : luckily < 0.8 ? SHY : BERG;
      const size = lots(deep * (who === BERG ? 9 + random() * 14 : 6 + random() ** 2 * 20));
      walls.set([level, size, t + 240 + random() * 2600, who, side], at);
      standing += 1;
      if (who !== BERG) depth[level & MASK] += size;
      return;
    }
  };
  const mind = () => {
    standing = 0;
    for (let at = 0; at < walls.length; at += 5) {
      if (walls[at + 1] <= 0) continue;
      const [level, left, until, who, side] = [walls[at], walls[at + 1], walls[at + 2], walls[at + 3], walls[at + 4]];
      const away = side > 0 ? level - n[ASK] : n[BID] - level;
      const gone = away < 0 || t > until || away > NEAR - 10;
      if (!gone && !(who === SHY && away <= 3 && random() < 0.3)) {
        standing += 1;
        continue;
      }
      walls[at + 1] = 0;
      if (away >= 0 && who !== BERG) depth[level & MASK] = Math.max(grain, depth[level & MASK] - left);
    }
  };

  // The night: everybody has slept on it.
  n[L] = Math.log(before * tick) + follows * all[0] + close * family[0] + bell(random) * wild * 0.28;
  n[STORM] = 1.25;
  {
    const first = Math.round(Math.exp(n[L]) / tick);
    [n[BID], n[ASK], n[LAST], n[LOW], n[HIGH]] = [first - 1, first, first, first, first - 1];
    recent.fill(first);
    see();
  }

  const step = () => {
    if (t >= SECONDS) return;
    t += 1;
    const slot = Math.floor((t - 1) / BAR);
    if ((t - 1) % BAR === 0) {
      bars.open[slot] = bars.high[slot] = bars.low[slot] = bars.close[slot] = n[LAST];
      fresh = true;
      bars.volume[slot] = 0;
    }
    const busy = day.busy[t];
    n[STORM] += (1 - n[STORM]) * 0.0014;
    n[TREND] = n[TREND] * 0.9993 + bell(random) * 0.0005;
    n[L] += follows * (all[t] - all[t - 1]) + close * (family[t] - family[t - 1]) + jitter * (bell(random) * day.moves[t] * n[STORM] * 0.8 + n[TREND]);
    for (let index = 0; index < felt.length; index += 1) {
      const since = t - felt[index].at;
      if (since <= 0 || since > FADED) continue;
      if (since === 1) n[STORM] = Math.min(4.2, 1.6 + (Math.abs(felt[index].worth) / wild) * 0.9);
      n[L] += felt[index].worth * (shapeOf(since) - shapeOf(since - 1));
    }
    const fair = Math.exp(n[L]) / tick;
    const gap = fair - (n[BID] + n[ASK]) / 2;

    // Who takes.
    const lively = often * busy * (0.4 + 0.6 * n[STORM]);
    for (let many = Math.floor(lively + random()), one = 0; one < many; one += 1) {
      const side = random() < 0.5 + Math.max(-0.32, Math.min(0.32, gap * 0.07)) ? 1 : -1;
      const large = random() < 0.012 ? 9 : 1;
      take(side, lots(-Math.log(1 - random() * 0.98) * usual * large), CROWD, (one + random()) / many);
    }
    for (const errand of errands) if (t >= errand.from && t < errand.to && Math.floor(t - errand.from) % errand.every === 0) take(errand.side, errand.clip, CLERK, 0.5);
    if (Math.abs(gap) > 1.1 && random() < 0.6) take(Math.sign(gap), lots(deep * 0.32 * Math.min(5, Math.abs(gap)) * (0.4 + random())), KEEPER, random());
    const ran = n[LAST] - recent[t & 31];
    recent[t & 31] = n[LAST];
    if (Math.abs(ran) > 4 && random() < 0.1) take(Math.sign(ran), lots(usual * (2 + random() * 4)), HARE, random());

    // Who waits. The mender closes the gap, unless he'd rather not be there.
    const wide = n[STORM] > 2.2 ? 3 : n[STORM] > 1.55 ? 2 : 1;
    const open = n[ASK] - n[BID] - wide;
    if (open > 0 && random() < 0.75) {
      // The further apart, the sooner somebody steps in.
      const up = gap > 0 || (gap === 0 && random() < 0.5);
      for (let steps = Math.ceil(open * 0.45); steps > 0; steps -= 1) depth[(up ? (n[BID] += 1) : (n[ASK] -= 1)) & MASK] = lots(deep * (0.15 + random() * 0.4));
    }
    if (Math.abs(gap) > 1.6) {
      // In the way of where it's going, orders are taken off.
      const place = (gap > 0 ? n[ASK] : n[BID]) & MASK;
      depth[place] = Math.max(grain, lots(depth[place] * 0.55));
    }
    // Near the best, orders come and go all the time. Further off, now and then.
    for (let one = 0; one < 7; one += 1) {
      const side = one & 1 ? 1 : -1;
      const near = one < 4;
      const away = near ? (one >> 1) + (t & 3) * 2 : 5 + Math.floor(random() * random() * 130);
      const level = side > 0 ? n[ASK] + away : n[BID] - away;
      const place = level & MASK;
      const wall = standing ? wallAt(level) : -1;
      const aim = wanted(level, away) + (wall >= 0 && walls[wall + 3] !== BERG ? walls[wall + 1] : 0);
      depth[place] = lots(depth[place] + (aim - depth[place]) * (near ? 0.36 : 0.7) * (0.5 + random()));
    }
    build();
    if (standing) mind();
    see();

    bars.close[slot] = n[LAST];
    if (t % KEPT === 0) shelf[t / KEPT] ??= keep();
  };

  const keep = (): Kept => ({ t, luck: random.at(), numbers: n.slice(), depth: depth.slice(), walls: walls.slice(), recent: recent.slice() });
  shelf[0] ??= keep();

  return {
    instrument, day, before, usual, deep, tape, bars, shelf,
    get t() { return t; },
    get last() { return n[LAST]; },
    get bid() { return n[BID]; },
    get ask() { return n[ASK]; },
    get traded() { return n[TRADED]; },
    sizeAt: (level) => (level > n[BID] && level < n[ASK]) || level < n[LOW] || level > n[HIGH] ? 0 : depth[level & MASK],
    step,
    keep,
    back(kept) {
      t = kept.t;
      random.back(kept.luck);
      n.set(kept.numbers);
      depth.set(kept.depth);
      walls.set(kept.walls);
      standing = WALLS;
      recent.set(kept.recent);
      tape.count = n[COUNT];
    },
  };
}

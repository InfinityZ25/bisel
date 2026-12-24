import { dayOf, SECONDS, type Day } from "./day.js";
import { BAR, createLane, KEPT, type Lane } from "./lane.js";
import { instruments, ticksOf } from "./names.js";

/*
 * All sixty of them on one day, and the clock they share. It goes at whatever
 * speed it's told, and it can be looked back at: any second of the day is run
 * again from the last quarter of an hour, exactly as it was.
 */

/** What one of them did in a day that's over, in ticks: opened, highest, lowest, closed, and how many changed hands. */
export type DayBar = [open: number, high: number, low: number, close: number, volume: number];

export type Market = {
  readonly day: Day;
  readonly lanes: readonly Lane[];
  /** Seconds gone since it opened. */
  readonly clock: number;
  /** The moment that's shown: now, or one that's looked back at. */
  readonly time: number;
  readonly looking: number | null;
  readonly over: boolean;
  /** Goes on by so many seconds. */
  advance: (seconds: number) => void;
  /** Runs up to where it should be, all of them side by side, for as long as it's given. Says how far it has got, from 0 to 1. */
  catchUp: (until: number, milliseconds: number) => number;
  /** Goes back to a moment, or to now. */
  look: (second: number | null) => void;
  /** One of them as it is at the moment that's shown. */
  laneAt: (index: number) => Lane;
  /** The same for a moment, on a lane of its own that nobody else is using. */
  replay: (index: number, second: number) => Lane;
  /** In ticks, at the moment that's shown: the last price, what it opened at, the ends of its day, how many have changed hands. */
  last: (index: number) => number;
  /** How much it's up or down today, as a share. */
  change: (index: number, second?: number) => number;
  dayBar: (index: number) => DayBar;
  /** Called after each second of one that's watched, until it's called back. */
  watch: (index: number, seen: (lane: Lane) => void) => () => void;
};

/** What everything closed at before the first day. */
export const firstCloses = () => instruments.map((instrument) => ticksOf(instrument, instrument.price));

export function createMarket(seed: number, index: number, closes: readonly number[] = firstCloses()): Market {
  const day = dayOf(seed, index);
  const lanes = instruments.map((instrument) => createLane(instrument, day, closes[instrument.index] ?? ticksOf(instrument, instrument.price)));
  const watchers = new Map<number, Set<(lane: Lane) => void>>();
  let clock = 0;
  let looking: number | null = null;
  /** Those that have been asked for at the moment that's looked at. */
  const again = new Map<number, Lane>();

  const step = (lane: Lane) => {
    lane.step();
    const seen = watchers.get(lane.instrument.index);
    if (seen) for (const each of [...seen]) each(lane);
  };
  /** Runs one again up to a moment, from the nearest place it was kept before that. */
  const run = (lane: Lane, second: number) => {
    const live = lanes[lane.instrument.index];
    const from = Math.min(Math.floor(second / KEPT), live.shelf.length - 1);
    if (lane.t > second || lane.t < from * KEPT) lane.back(live.shelf[from]);
    while (lane.t < second) lane.step();
    return lane;
  };
  const copyOf = (at: number) => {
    const { instrument, before, shelf } = lanes[at];
    // It writes in bars of its own: the day's are the day's.
    return createLane(instrument, day, before, { bars: { open: new Int32Array(SECONDS / BAR), high: new Int32Array(SECONDS / BAR), low: new Int32Array(SECONDS / BAR), close: new Int32Array(SECONDS / BAR), volume: new Float32Array(SECONDS / BAR) }, shelf });
  };
  /** The last ten seconds that were over by then. */
  const slotAt = (second: number) => Math.min(SECONDS / BAR, Math.floor(second / BAR)) - 1;
  const lastAt = (at: number, second: number) => {
    const slot = slotAt(second);
    return slot < 0 ? lanes[at].bars.open[0] || lanes[at].last : lanes[at].bars.close[slot];
  };

  const self: Market = {
    day,
    lanes,
    get clock() { return clock; },
    get time() { return looking ?? clock; },
    get looking() { return looking; },
    get over() { return clock >= SECONDS; },
    advance(seconds) {
      const to = Math.min(SECONDS, clock + seconds);
      // A second at a time, all of them, so what follows from one another does.
      for (let next = Math.floor(clock); next <= to; next += 1) {
        for (let at = 0; at < lanes.length; at += 1) {
          // Each has its own part of the second, or everything would move at once and then nothing.
          if (lanes[at].t < Math.min(next, to - (next >= SECONDS ? 0 : at / lanes.length))) step(lanes[at]);
        }
      }
      clock = to;
    },
    catchUp(until, milliseconds) {
      const goal = Math.min(SECONDS, until);
      const ends = performance.now() + milliseconds;
      while (clock < goal && performance.now() < ends) {
        const to = Math.min(goal, Math.floor(clock) + 60);
        for (const lane of lanes) while (lane.t < Math.floor(to)) step(lane);
        clock = to;
      }
      return goal ? clock / goal : 1;
    },
    look(second) {
      looking = second === null ? null : Math.max(0, Math.min(clock, second));
      if (looking === null) again.clear();
    },
    laneAt(at) {
      if (looking === null) return lanes[at];
      let lane = again.get(at);
      if (!lane) again.set(at, (lane = copyOf(at)));
      return run(lane, Math.floor(looking));
    },
    replay: (at, second) => run(copyOf(at), Math.floor(Math.min(second, lanes[at].t))),
    last: (at) => (looking === null ? lanes[at].last : lastAt(at, looking)),
    change: (at, second) => (second === undefined ? self.last(at) : lastAt(at, second)) / lanes[at].before - 1,
    dayBar(at) {
      const { bars, last } = lanes[at];
      const end = Math.max(1, looking === null ? Math.ceil(lanes[at].t / BAR) : slotAt(looking) + 1);
      let [high, low, volume] = [bars.high[0] || last, bars.low[0] || last, 0];
      for (let slot = 0; slot < end; slot += 1) {
        if (bars.high[slot] > high) high = bars.high[slot];
        if (bars.low[slot] && bars.low[slot] < low) low = bars.low[slot];
        volume += bars.volume[slot];
      }
      return [bars.open[0] || last, high, low, self.last(at), volume];
    },
    watch(at, seen) {
      const all = watchers.get(at) ?? new Set();
      watchers.set(at, all.add(seen));
      return () => {
        all.delete(seen);
        if (!all.size) watchers.delete(at);
      };
    },
  };
  return self;
}

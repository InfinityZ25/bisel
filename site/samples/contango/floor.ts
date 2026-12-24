import { askMove } from "./canvas.js";
import { drawBeats, nudge } from "./beat.js";
import { worthOf, type Account, type Fill, type Order } from "./model/account.js";
import { createBroker, type Broker } from "./model/broker.js";
import { SECONDS } from "./model/day.js";
import type { Rows } from "./model/before.js";
import { dayRows, type Past } from "./model/feed.js";
import { createMarket, firstCloses, type Market } from "./model/market.js";
import { instrumentOf, instruments, ticksOf } from "./model/names.js";
import { dress } from "./pose.js";
import { get, keepClock, save, set } from "./store.js";

/*
 * The floor: the market, the clock that drives it, and whoever takes your
 * orders there. It's outside React, which hears of what happens at the pace of
 * a person. It stands still while nobody's looking: the tab's hidden, or the
 * page is another one.
 */

export type Happened =
  | { kind: "fill"; fill: Fill; order: Order }
  | { kind: "alert"; code: string; price: number }
  | { kind: "limit"; lost: number }
  | { kind: "news"; id: string }
  | { kind: "over" };

let market: Market = createMarket(1, 0);
let broker: Broker | null = null;
let opened = false;
let shut = true;
/** For its picture there's a morning's work on the desk already. */
let posed = false;
const heard = new Set<(happened: Happened) => void>();
const tell = (happened: Happened) => heard.forEach((listener) => listener(happened));
/** Told of what happens there: a fill, news, the bell. */
export const onFloor = (listener: (happened: Happened) => void) => {
  heard.add(listener);
  return () => void heard.delete(listener);
};

export const priceOf = (code: string) => {
  const { index, tick } = instrumentOf(code);
  return market.last(index) * tick;
};
/** What it was all worth at the moment that's shown. */
export function worthNow(account: Account = get().account): number {
  const { looking, day } = get();
  if (looking === null) return worthOf(account, priceOf);
  return account.line.findLast(([when, minute]) => when < day || (when === day && minute * 60 <= looking))?.[2] ?? account.dawn;
}

/** A day that's over, run again when somebody goes back that far. Each of them only up to where it's asked for. */
let ran: Market | null = null;
/** What charts have been given of such days. One of them through one day is a twentieth of a second's work, and four charts ask for four. */
const known = new Map<string, Rows>();
const closesOf = (day: number) => get().past[day - 1]?.map(([, , , close]) => close) ?? firstCloses();
/** The market of a day, up to its end for one of them. */
export function marketOf(day: number, code: string): Market {
  if (day === market.day.index) return market;
  if (ran?.day.index !== day) ran = createMarket(get().seed, day, closesOf(day));
  const lane = ran.lanes[instrumentOf(code).index];
  while (lane.t < SECONDS) lane.step();
  return ran;
}
export const past: Past = {
  get bars() { return get().past; },
  rowsOf(day, index) {
    const key = `${day}|${index}`;
    let rows = known.get(key);
    if (!rows) {
      if (known.size > 40) known.clear();
      known.set(key, (rows = dayRows(marketOf(day, instruments[index].code), index)));
    }
    return rows;
  },
};

let told = 0;
let poured = 0;
let kept = 0;
let marked = 0;
/** How far the news has been read out, and which alerts are on which side of their price. */
let read = 0;
const sides = new Map<string, number>();

function watchOver() {
  const { alerts, limit, account, running } = get();
  const { news } = market.day;
  while (read < news.length && news[read].at <= market.clock) {
    const item = news[read];
    read += 1;
    if (market.clock - item.at < 400) tell({ kind: "news", id: item.id });
  }
  for (const alert of alerts) {
    const { index, tick } = instrumentOf(alert.code);
    const side = Math.sign(market.lanes[index].last - ticksOf(instruments[index], alert.price));
    const was = sides.get(alert.id);
    sides.set(alert.id, side || was || 0);
    if (was === undefined || was === 0 || side === was) continue;
    sides.delete(alert.id);
    set((now) => ({ alerts: now.alerts.filter((each) => each.id !== alert.id) }));
    tell({ kind: "alert", code: alert.code, price: market.lanes[index].last * tick });
  }
  if (limit !== null && running && (account.positions.length || account.orders.length)) {
    const lost = account.dawn - worthOf(account, priceOf);
    if (lost > account.dawn * limit) {
      broker!.flatten();
      for (const { id } of get().account.orders) broker!.cancel(id);
      set({ running: false });
      nudge();
      tell({ kind: "limit", lost });
    }
  }
}

function tick(elapsed: number, now: number): boolean {
  if (shut) return false;
  const { running, looking, speed, caught, clock } = get();
  if (caught < 1) {
    // The morning so far, poured in: what's on the screen is the day going by. Where a frame takes long there are few of them, so more is done in each.
    const share = market.catchUp(clock, poured ? Math.min(200, Math.max(10, (now - poured) * 0.4)) : 10);
    poured = share < 1 ? now : 0;
    if (now - told > 90 || share >= 1) {
      told = now;
      if (share >= 1) begin();
      set({ caught: share });
    }
    drawBeats(now);
    return true;
  }
  if (!running || looking !== null || market.over) return false;
  market.advance(elapsed * speed);
  keepClock(market.clock);
  if (now - told > 200) {
    told = now;
    watchOver();
  }
  if (market.clock - marked > Math.max(60, speed)) {
    marked = market.clock;
    broker?.mark();
  }
  if (now - kept > 5000) {
    kept = now;
    save();
  }
  drawBeats(now);
  if (market.over) finish();
  return !market.over;
}
const wake = () => {
  if (!shut && !document.hidden) askMove(tick);
};

/** Once it's where it was left: the orders that were waiting go on waiting. */
function begin() {
  broker?.stop();
  if (posed) set({ account: dress(market) });
  broker = createBroker(market, get().account, {
    onChange: (account) => {
      set({ account });
      nudge();
    },
    onFill: (fill, order) => tell({ kind: "fill", fill, order }),
  });
  read = market.day.news.filter(({ at }) => at <= market.clock).length;
  marked = market.clock;
  sides.clear();
  // The night may have gone past what was waiting.
  if (get().account.orders.length) broker.open();
  queueMicrotask(nudge);
}

/** The bell. What each of them did goes in the book, and so does what you did. */
function finish() {
  const { day, past, account } = get();
  broker?.mark();
  set({ past: { ...past, [day]: instruments.map(({ index }) => market.dayBar(index)) }, open: "evening", account: broker?.account ?? account });
  save();
  nudge();
  tell({ kind: "over" });
}

export const floor = {
  get market() { return market; },
  get broker() { return broker; },
  open(pose = false) {
    if (opened) return;
    posed = pose;
    opened = true;
    shut = false;
    const { seed, day } = get();
    if (ran?.day.seed !== seed) {
      ran = null;
      known.clear();
    }
    market = createMarket(seed, day, closesOf(day));
    set({ caught: 0, looking: null, worth: null });
    document.addEventListener("visibilitychange", wake);
    addEventListener("pagehide", save);
    wake();
  },
  close() {
    opened = false;
    shut = true;
    broker?.stop();
    broker = null;
    document.removeEventListener("visibilitychange", wake);
    removeEventListener("pagehide", save);
  },
  run(running: boolean) {
    set({ running });
    if (running) this.look(null);
    wake();
    nudge();
  },
  speed(speed: number) {
    set({ speed });
    this.run(true);
  },
  /** Everything on the desk as it was at a moment, a minute at a time unless it's asked finer. null is now. */
  look(second: number | null, step = 60) {
    const { caught, looking } = get();
    if (caught < 1) return;
    const to = second === null || second >= Math.floor(market.clock / step) * step ? null : Math.max(60, Math.round(second / step) * step);
    if (to === looking) return;
    market.look(to);
    set({ looking: to });
    nudge();
    if (to === null) wake();
  },
  /** Tomorrow. What's held is held through the night. */
  tomorrow() {
    if (!market.over) return;
    const { day, account } = get();
    set({ open: null, day: day + 1, clock: 0, account: { ...account, dawn: worthOf(account, priceOf) }, running: true });
    this.close();
    this.open();
  },
  /** Another market, and all the paper there was at first. */
  again(seed: number) {
    this.close();
    set((now) => ({ seed, day: 0, clock: 0, past: {}, alerts: [], drawings: {}, open: null, trip: null, account: { ...now.account, cash: 100_000, positions: [], orders: [], trips: [], line: [], dawn: 100_000, count: 0 }, running: true }));
    this.open();
    save();
  },
  /** For tests, which don't wait: goes on by so many seconds at once. */
  jump(seconds: number) {
    for (let left = seconds; left > 0 && !market.over; left -= 5) {
      market.advance(Math.min(5, left));
      if (market.clock - marked < 60) continue;
      marked = market.clock;
      broker?.mark();
    }
    keepClock(market.clock);
    watchOver();
    broker?.mark();
    if (market.over) finish();
    nudge();
  },
};

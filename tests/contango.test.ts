import { describe, expect, it } from "vitest";

import { apply, feeOf, heldAt, judge, mark, meant, opened, outcomeOf, readAccount, walk, worthOf, type Account, type Fill } from "../site/samples/contango/model/account.js";
import { beforeOf, CLOSE, DAYS, MINUTES } from "../site/samples/contango/model/before.js";
import { createBroker } from "../site/samples/contango/model/broker.js";
import { understand } from "../site/samples/contango/model/command.js";
import { dayOf, midnightOf, momentOf, sayTime, SECONDS } from "../site/samples/contango/model/day.js";
import { close, fold, foldsIn, isOpen, least, move, openOn, presets, pull, readDesk, sharesIn, show, slimOf, type Desk } from "../site/samples/contango/model/desk.js";
import { createFeed, dayRows, lengths, type Interval, type Past } from "../site/samples/contango/model/feed.js";
import { linesOf } from "../site/samples/contango/lines.js";
import { BAR, createLane, TAPE, type Lane } from "../site/samples/contango/model/lane.js";
import { createMarket, type Market } from "../site/samples/contango/model/market.js";
import { families, instrumentOf, instruments, ticksOf, tidy } from "../site/samples/contango/model/names.js";
import { touches } from "../site/samples/contango/model/news.js";
import { dayTold } from "../site/samples/contango/model/told.js";
import { fresh, readKept } from "../site/samples/contango/store.js";

const laneOf = (code: string, seed = 2, day = 0) => createLane(instrumentOf(code), dayOf(seed, day), ticksOf(instrumentOf(code), instrumentOf(code).price));
const run = (lane: Lane, until: number) => {
  while (lane.t < until) lane.step();
  return lane;
};
const spread = (values: number[]) => {
  const middle = values.reduce((sum, value) => sum + value, 0) / values.length;
  return Math.sqrt(values.reduce((sum, value) => sum + (value - middle) ** 2, 0) / values.length);
};
/** How far two rows go together, from -1 to 1. */
const together = (one: number[], other: number[]) => {
  const [a, b] = [one, other].map((row) => row.reduce((sum, value) => sum + value, 0) / row.length);
  return one.reduce((sum, value, index) => sum + (value - a) * (other[index] - b), 0) / one.length / (spread(one) * spread(other) || 1);
};

describe("what's traded", () => {
  it("is sixty things with codes of their own, in eight families", () => {
    expect(instruments).toHaveLength(60);
    expect(new Set(instruments.map(({ code }) => code)).size).toBe(60);
    expect(new Set(instruments.map(({ family }) => family)).size).toBe(families.length);
    for (const { price, tick, decimals } of instruments) expect(Number((Math.round(price / tick) * tick).toFixed(decimals))).toBe(price);
  });
});

describe("a day at the market", () => {
  it("is the same every time, to the last lot", () => {
    const [one, other] = [run(laneOf("KORR"), 4000), run(laneOf("KORR"), 4000)];
    expect(other.last).toBe(one.last);
    expect(other.tape.count).toBe(one.tape.count);
    expect(Array.from({ length: 40 }, (_, away) => other.sizeAt(other.bid - away))).toEqual(Array.from({ length: 40 }, (_, away) => one.sizeAt(one.bid - away)));
    expect(run(laneOf("KORR", 3), 4000).last).not.toBe(one.last);
  });

  it("never has a bid over an offer, nor a price without orders", () => {
    for (const code of ["KORR", "SNIF", "ORIN", "QLON"]) {
      const lane = laneOf(code);
      for (let second = 0; second < SECONDS; second += 1) {
        lane.step();
        if (lane.ask <= lane.bid || !lane.sizeAt(lane.bid) || !lane.sizeAt(lane.ask)) throw new Error(`${code} at ${sayTime(second)}: ${lane.bid} ${lane.ask}`);
        if (lane.ask - lane.bid > 60) throw new Error(`${code} at ${sayTime(second)} is ${lane.ask - lane.bid} apart`);
      }
      expect(lane.traded).toBeGreaterThan(instrumentOf(code).traded * 0.3);
      expect(lane.traded).toBeLessThan(instrumentOf(code).traded * 3);
    }
  });

  it("has bars that are what was traded", () => {
    const lane = laneOf("TESG");
    let [high, low, sum] = [0, Infinity, 0];
    let seen = 0;
    for (let second = 0; second < 3000; second += 1) {
      if (second % BAR === 0) [high, low, sum] = [0, Infinity, 0];
      lane.step();
      for (; seen < lane.tape.count; seen += 1) {
        const [tick, size] = [lane.tape.tick[seen % TAPE], lane.tape.size[seen % TAPE]];
        [high, low, sum] = [Math.max(high, tick), Math.min(low, tick), sum + size];
      }
      if (second % BAR !== BAR - 1 || !sum) continue;
      const slot = Math.floor(second / BAR);
      // A bar begins where the one before it ended, whether or not anybody traded there.
      expect(lane.bars.high[slot]).toBe(Math.max(high, lane.bars.open[slot]));
      expect(lane.bars.low[slot]).toBe(Math.min(low, lane.bars.open[slot]));
      expect(lane.bars.volume[slot]).toBe(sum);
      expect(lane.bars.close[slot]).toBe(lane.last);
    }
  });

  it("goes where the news says, and most of the way in two minutes", () => {
    let [right, all] = [0, 0];
    for (const seed of [2, 5, 8, 11]) {
      const day = dayOf(seed, 0);
      for (const item of day.news) {
        if (typeof item.about !== "object" || !("one" in item.about) || Math.abs(item.worth) < 0.015 || item.at > SECONDS - 700) continue;
        const lane = createLane(instruments[item.about.one], day, ticksOf(instruments[item.about.one], instruments[item.about.one].price));
        const before = run(lane, item.at).last;
        const after = run(lane, item.at + 300).last;
        all += 1;
        if (Math.sign(after - before) === Math.sign(item.worth)) right += 1;
      }
    }
    expect(all).toBeGreaterThan(12);
    expect(right / all).toBeGreaterThan(0.85);
  });

  it("has families that move together", () => {
    const market = createMarket(5, 0);
    market.catchUp(12_000, 1e6);
    const moves = (code: string) => {
      const { bars } = market.lanes[instrumentOf(code).index];
      return Array.from({ length: 39 }, (_, at) => Math.log(bars.close[(at + 1) * 30] / bars.close[at * 30]));
    };
    const average = (pairs: [string, string][]) => pairs.reduce((sum, [one, other]) => sum + together(moves(one), moves(other)), 0) / pairs.length;
    const kin = average([["KORR", "TALF"], ["NARG", "PNTS"], ["WEIR", "MILR"], ["VESK", "TALM"], ["HOBB", "NETL"]]);
    const strangers = average([["KORR", "VESK"], ["ORIN", "MPIP"], ["TALM", "WEIR"], ["MOON", "OATS"], ["PNTS", "ORIN"]]);
    expect(kin).toBeGreaterThan(strangers + 0.1);
  });

  it("has walls that hold a price for a while", () => {
    // Somebody very large at some moment of the day, in at least a few of them.
    const large = ["KORR", "BURR", "TESG", "HOBB", "SALT"].filter((code) => {
      const lane = laneOf(code);
      for (let second = 0; second < 9000; second += 60) {
        run(lane, second);
        for (let away = 0; away < 45; away += 1) if (lane.sizeAt(lane.ask + away) > lane.deep * 8 || lane.sizeAt(lane.bid - away) > lane.deep * 8) return true;
      }
      return false;
    });
    expect(large.length).toBeGreaterThan(2);
  });
});

describe("looking back", () => {
  it("shows the same as was there then", () => {
    const market = createMarket(2, 0);
    market.catchUp(2500, 1e6);
    const { index } = instrumentOf("KORR");
    const then = market.lanes[index];
    const was = { last: then.last, bid: then.bid, sizes: Array.from({ length: 30 }, (_, away) => then.sizeAt(then.bid - away)) };
    market.advance(2600);
    expect(market.clock).toBe(5100);
    market.look(2500);
    const again = market.laneAt(index);
    expect(again.t).toBe(2500);
    expect({ last: again.last, bid: again.bid, sizes: Array.from({ length: 30 }, (_, away) => again.sizeAt(again.bid - away)) }).toEqual(was);
    // And back and forth, from what was kept.
    market.look(4400);
    market.laneAt(index);
    market.look(2500);
    expect(market.laneAt(index).last).toBe(was.last);
    expect(market.last(index)).toBe(market.lanes[index].bars.close[249]);
    market.look(null);
    expect(market.laneAt(index)).toBe(market.lanes[index]);
  });

  it("goes on the same whether it's run in one go or a little at a time", () => {
    const [one, other] = [createMarket(4, 0), createMarket(4, 0)];
    one.catchUp(1200, 1e6);
    for (let part = 0; part < 1200 / 0.75; part += 1) other.advance(0.75);
    other.catchUp(1200, 1e6);
    expect(other.lanes.map(({ last }) => last)).toEqual(one.lanes.map(({ last }) => last));
  });
});

describe("what's on a chart", () => {
  const past: Past = { bars: {}, rowsOf: () => { throw new Error("There's nothing before the first day."); } };

  it("ends where the first day begins, however long the bars are", () => {
    const { days, minutes } = beforeOf(2, 0);
    expect(days.time).toHaveLength(DAYS);
    expect(minutes.time).toHaveLength(CLOSE * MINUTES);
    expect(days.close[DAYS - 1]).toBe(instruments[0].price);
    expect(minutes.close.at(-1)).toBe(instruments[0].price);
    for (let day = 0; day < DAYS; day += 1) {
      expect(days.high[day]).toBeGreaterThanOrEqual(Math.max(days.open[day], days.close[day]));
      expect(days.low[day]).toBeLessThanOrEqual(Math.min(days.open[day], days.close[day]));
    }
    expect(new Date(midnightOf(0)).getUTCDay()).toBe(1);
    expect(new Date(midnightOf(-1)).getUTCDay()).toBe(5);
  });

  it("adds up to the same from ten seconds to a day", () => {
    const market = createMarket(2, 0);
    market.catchUp(4321, 1e6);
    const long = createFeed(market, past, 3, "1h");
    const short = createFeed(market, past, 3, "10s");
    const whole = createFeed(market, past, 3, "1D");
    const today = (volume: Float64Array, from: number, length: number) => volume.subarray(from, length).reduce((sum, value) => sum + value, 0);
    const from = long.bars.before(momentOf(0, 0));
    expect(today(long.bars.volume, from, long.bars.length)).toBe(today(short.bars.volume, 0, short.bars.length));
    expect(whole.bars.volume[whole.bars.length - 1]).toBe(today(short.bars.volume, 0, short.bars.length));
    expect(long.bars.close[long.bars.length - 1]).toBe(short.bars.close[short.bars.length - 1]);
    expect(whole.bars.length).toBe(DAYS + 1);
    // Times go up, and nothing is there twice.
    for (const { bars } of [long, short, whole]) for (let at = 1; at < bars.length; at += 1) if (bars.time[at] <= bars.time[at - 1]) throw new Error(`${at}`);
  });

  it("is brought up to date a little at a time, and comes to what it would at once", () => {
    const market = createMarket(2, 0);
    market.catchUp(700, 1e6);
    const feed = createFeed(market, past, 5, "1m");
    for (let part = 0; part < 90; part += 1) {
      market.advance(7);
      feed.pull();
    }
    const fresh = createFeed(market, past, 5, "1m");
    expect(feed.bars.length).toBe(fresh.bars.length);
    for (const row of ["time", "open", "high", "low", "close", "volume"] as const) expect([...feed.bars[row].subarray(0, feed.bars.length)]).toEqual([...fresh.bars[row].subarray(0, fresh.bars.length)]);
  });

  it("ends in the middle of a bar when it's looked back at, and is whole again after", () => {
    const market = createMarket(2, 0);
    market.catchUp(3000, 1e6);
    const feed = createFeed(market, past, 5, "15m");
    const at = feed.bars.length - 3;
    const whole = feed.bars.close[at];
    const begins = (feed.bars.time[at] - momentOf(0, 0)) / 1000;
    feed.look(begins + 120);
    expect(feed.bars.close[at]).toBe(tidy(instruments[5], market.lanes[5].bars.close[(begins + 120) / BAR - 1] * instruments[5].tick));
    expect(dayRows(market, 5, begins + 120).close.at(-1)).toBe(feed.bars.close[at]);
    feed.look(null);
    expect(feed.bars.close[at]).toBe(whole);
  });
});

describe("the day after", () => {
  // Three of them, run to the bell one after the other, as they are here.
  const [seed, index] = [2, instrumentOf("KORR").index];
  const days: Market[] = [];
  const bars: Past["bars"] = {};
  for (let day = 0; day < 3; day += 1) {
    const market = createMarket(seed, day, day ? bars[day - 1].map(([, , , close]) => close) : undefined);
    market.advance(day < 2 ? SECONDS : 5400);
    if (day < 2) bars[day] = instruments.map((one) => market.dayBar(one.index));
    days.push(market);
  }
  const past: Past = { bars, rowsOf: (day, at) => dayRows(days[day], at) };
  const at = (day: number, bars: { time: Float64Array; length: number }) => [...bars.time.subarray(0, bars.length)].filter((time) => time >= midnightOf(day) && time < midnightOf(day) + 86_400_000);

  it("has all of yesterday in it, to the last minute, and that closes where the day did", () => {
    const { bars: minutes } = createFeed(days[1], { ...past, bars: { 0: bars[0] } }, index, "1m");
    const yesterday = at(0, minutes);
    expect(yesterday).toHaveLength(SECONDS / 60);
    expect(minutes.close[minutes.before(momentOf(0, SECONDS - 1))]).toBeCloseTo(bars[0][index][3] * instruments[index].tick);
  });
  for (const interval of ["1m", "5m", "15m", "1h"] as Interval[]) it(`has no hole in it between two days at ${interval}`, () => {
    const feed = createFeed(days[2], past, index, interval);
    // Whoever drags it back gets the days one by one.
    for (let more = 0; more < 4; more += 1) feed.earlier();
    const [first, second, third] = [0, 1, 2].map((day) => at(day, feed.bars));
    expect(first).toHaveLength(Math.ceil(SECONDS / lengths[interval]));
    expect(second).toHaveLength(Math.ceil(SECONDS / lengths[interval]));
    expect(third).toHaveLength(Math.ceil(5400 / lengths[interval]));
    for (const each of [first, second, third]) for (let bar = 1; bar < each.length; bar += 1) expect(each[bar] - each[bar - 1]).toBe(lengths[interval] * 1000);
    for (let bar = 1; bar < feed.bars.length; bar += 1) if (feed.bars.time[bar] <= feed.bars.time[bar - 1]) throw new Error(`${interval}: ${bar}`);
  });
});

describe("the news", () => {
  it("is in order, is about somebody, and leaves the first and last minutes alone", () => {
    for (let seed = 1; seed < 40; seed += 1) {
      const { news } = dayOf(seed, seed % 5);
      expect(news.length).toBeGreaterThan(8);
      for (const [at, item] of news.entries()) {
        expect(item.title).not.toMatch(/~|undefined|NaN/);
        expect(item.at).toBeGreaterThanOrEqual(at ? news[at - 1].at : 900);
        expect(item.at).toBeLessThan(SECONDS - 900);
        expect(instruments.some(({ index }) => touches(item, index) !== 0)).toBe(true);
      }
    }
  });
});

const at: [number, number] = [0, 60];
const fill = (side: 1 | -1, quantity: number, price: number, fee = 1): Fill => ({ id: "f", order: "o", code: "KORR", side, quantity, price, fee, at });

describe("the money", () => {
  it("comes out the same whichever way it's counted", () => {
    let account = opened();
    account = apply(account, fill(1, 100, 40));
    account = apply(account, fill(1, 100, 42));
    expect(account.positions[0]).toMatchObject({ quantity: 200, average: 41 });
    account = apply(account, fill(-1, 150, 43));
    expect(account.positions[0].quantity).toBe(50);
    account = apply(account, fill(-1, 50, 40));
    expect(account.positions).toEqual([]);
    const [trip] = account.trips;
    expect(trip).toMatchObject({ side: 1, quantity: 200, entry: 41, closed: at });
    expect(trip.exit).toBeCloseTo(42.25);
    expect(trip.profit).toBeCloseTo(account.cash - 100_000);
    expect(trip.fees).toBe(4);
  });

  it("goes past none to the other side as two trades", () => {
    let account = apply(opened(), fill(1, 100, 40, 2));
    account = apply(account, fill(-1, 300, 41, 3));
    expect(account.positions[0]).toMatchObject({ quantity: -200, average: 41 });
    expect(account.trips).toHaveLength(2);
    expect(account.trips[0].profit).toBeCloseTo(100 - 2 - 1);
    expect(account.trips[1]).toMatchObject({ side: -1, quantity: 200, entry: 41 });
    expect(worthOf(account, () => 41)).toBeCloseTo(100_000 + account.trips[0].profit + account.trips[1].profit);
  });

  it("says what an order costs and risks before it's sent, and why not", () => {
    const lane = run(laneOf("KORR"), 600);
    const prices = () => lane.last * 0.01;
    const account = opened();
    const now = lane.last * 0.01;
    const judged = judge(account, lane, { code: "KORR", side: 1, kind: "market", quantity: 200, stop: tidy(lane.instrument, now * 0.99), target: tidy(lane.instrument, now * 1.02) }, prices);
    expect(judged.no).toBeUndefined();
    expect(judged.fee).toBe(feeOf(judged.worth));
    expect(judged.risk).toBeGreaterThan(200 * now * 0.009);
    expect(judged.gain! / judged.risk!).toBeGreaterThan(1.4);
    expect(judge(account, lane, { code: "KORR", side: 1, kind: "market", quantity: 200, stop: now * 1.1 }, prices).no).toMatch(/below/);
    expect(judge(account, lane, { code: "KORR", side: 1, kind: "stop", quantity: 200, price: now * 0.9 }, prices).no).toMatch(/goes above/);
    expect(judge(account, lane, { code: "KORR", side: 1, kind: "market", quantity: 9000 }, prices).no).toMatch(/twice what you have/);
    expect(judge(account, lane, { code: "KORR", side: 1, kind: "limit", quantity: 100, price: tidy(lane.instrument, now * 0.99) }, prices).waits).toBe(true);
  });

  it("says what getting out makes, of as many as are held", () => {
    const lane = run(laneOf("KORR"), 600);
    const prices = () => lane.last * 0.01;
    const held = apply(opened(), fill(1, 100, 40, 1));
    const sell = (quantity: number) => judge(held, lane, { code: "KORR", side: -1, kind: "market", quantity }, prices);
    const half = sell(50);
    expect(half.after).toBe(50);
    expect(half.makes).toBeCloseTo((half.walk.average - 40) * 50 - feeOf(2000) - feeOf(half.worth));
    // Past none it's only what was held that makes anything.
    const past = sell(300);
    expect(past.makes).toBeCloseTo((past.walk.average - 40) * 100 - feeOf(4000) - feeOf(past.walk.average * 100));
    expect(judge(held, lane, { code: "KORR", side: 1, kind: "market", quantity: 50 }, prices).makes).toBeUndefined();
    // A stop has nothing to look after when it only gets out, and is only for what's new when it goes past none.
    const now = lane.last * 0.01;
    const hung = { code: "KORR", side: -1, kind: "market", quantity: 50, stop: tidy(lane.instrument, now * 1.02) } as const;
    expect(judge(held, lane, hung, prices).no).toMatch(/only gets out.*“stop KORR”/);
    expect(judge(held, lane, { ...hung, quantity: 100 }, prices).no).toMatch(/out of all of it/);
    expect(meant(held, hung).stop).toBeUndefined();
    const over = { ...hung, quantity: 300 };
    expect(meant(held, over)).toBe(over);
    const through = judge(held, lane, over, prices);
    expect(through.no).toBeUndefined();
    expect(through.risk).toBeCloseTo((over.stop - through.walk.average) * 200 + feeOf(through.walk.average * 200) + feeOf(over.stop * 200));
    // More of the same: the stop is moved for all of it, and that's said.
    expect(judge(held, lane, { code: "KORR", side: 1, kind: "market", quantity: 50, stop: tidy(lane.instrument, now * 0.99) }, prices).mind).toBe("The stop will be for all 150 of them.");
  });

  it("goes through the book when there aren't enough at the best price", () => {
    const lane = run(laneOf("KORR"), 600);
    const little = walk(lane, 1, 10);
    const large = walk(lane, 1, 40_000);
    expect(little.average).toBeCloseTo(lane.ask * 0.01);
    expect(large.average).toBeGreaterThan(little.average);
    expect(large.through).toBeGreaterThan(3);
    expect(walk(lane, 1, 40_000, lane.ask * 0.01).filled).toBe(lane.sizeAt(lane.ask));
  });

  it("notes the best and the worst of what's open, and what it was all worth", () => {
    let account = apply(opened(), fill(1, 100, 40));
    account = mark(account, () => 38, [0, 300]);
    account = mark(account, () => 45, [0, 600]);
    expect(account.trips[0]).toMatchObject({ worst: -201, best: 499 });
    expect(account.line).toEqual([[0, 5, 99_799], [0, 10, 100_499]]);
  });

  it("counts what it costs both ways, and knows what was held at any moment", () => {
    expect(outcomeOf(1, 100, 40, 42)).toBeCloseTo(200 - feeOf(4000) - feeOf(4200));
    let account = apply(opened(), { ...fill(1, 100, 40), at: [0, 100] });
    account = apply(account, { ...fill(1, 100, 42), at: [0, 200] });
    account = apply(account, { ...fill(-1, 200, 43), at: [0, 300] });
    expect(heldAt(account, [0, 50])).toEqual([]);
    expect(heldAt(account, [0, 150])).toMatchObject([{ code: "KORR", quantity: 100, average: 40 }]);
    expect(heldAt(account, [0, 250])).toMatchObject([{ code: "KORR", quantity: 200, average: 41 }]);
    expect(heldAt(account, [0, 300])).toEqual([]);
  });

  it("reads back what was kept, and not what's broken", () => {
    const account = apply(opened(), fill(1, 100, 40));
    expect(readAccount(JSON.parse(JSON.stringify(account)))).toEqual({ ...account, trips: [{ ...account.trips[0], stop: undefined }].map(({ stop: _, ...trip }) => trip) });
    expect(readAccount({ cash: "lots" })).toBeNull();
    expect(readAccount({ ...account, positions: [{ code: "NONE", quantity: 1, average: 1 }] })!.positions).toEqual([]);
  });
});

describe("orders", () => {
  const { index } = instrumentOf("KORR");
  const start = (until = 600) => {
    const market = createMarket(2, 0);
    market.catchUp(until, 1e6);
    const fills: Fill[] = [];
    let account: Account = opened();
    const broker = createBroker(market, account, { onChange: (next) => (account = next), onFill: (each) => fills.push(each) });
    return { market, broker, fills, now: () => account, lane: market.lanes[index], price: () => market.lanes[index].last * 0.01 };
  };
  const goes = (market: Market, done: () => boolean, most = 20_000) => {
    for (let gone = 0; !done() && gone < most; gone += 5) market.advance(5);
    return done();
  };

  it("are filled at once at the market", () => {
    const { broker, fills, now, lane } = start();
    broker.place({ code: "KORR", side: 1, kind: "market", quantity: 100 });
    expect(fills).toHaveLength(1);
    expect(fills[0].price).toBeCloseTo(lane.ask * 0.01);
    expect(now().orders).toEqual([]);
    expect(now().positions[0].quantity).toBe(100);
  });

  it("wait at their price, behind whoever was there first", () => {
    const { market, broker, fills, now, lane } = start();
    const level = lane.bid - 2;
    broker.place({ code: "KORR", side: 1, kind: "limit", quantity: 100, price: level * 0.01 });
    expect(now().orders[0].ahead).toBe(lane.sizeAt(level));
    let least = now().orders[0].ahead;
    expect(goes(market, () => {
      const [order] = now().orders;
      if (order) {
        expect(order.ahead).toBeLessThanOrEqual(least);
        least = order.ahead;
      }
      return !order;
    })).toBe(true);
    expect(fills.reduce((sum, { quantity }) => sum + quantity, 0)).toBe(100);
    for (const { price } of fills) expect(price).toBeCloseTo(level * 0.01);
  });

  it("hang a stop and a target on what's bought, and the one takes the other with it", () => {
    const { market, broker, fills, now, price } = start();
    broker.place({ code: "KORR", side: 1, kind: "market", quantity: 300, stop: tidy(instruments[index], price() * 0.997), target: tidy(instruments[index], price() * 1.003) });
    expect(now().orders.map(({ closing, side, quantity }) => ({ closing, side, quantity }))).toEqual([{ closing: "stop", side: -1, quantity: 300 }, { closing: "target", side: -1, quantity: 300 }]);
    expect(goes(market, () => now().positions.length === 0)).toBe(true);
    expect(now().orders).toEqual([]);
    expect(now().trips[0].closed).toBeDefined();
    expect(fills.slice(1).every(({ closing }) => closing !== undefined)).toBe(true);
  });

  it("can be moved, taken back, and put again", () => {
    const { broker, now, lane } = start();
    const { order } = broker.place({ code: "KORR", side: -1, kind: "limit", quantity: 100, price: (lane.ask + 8) * 0.01 });
    broker.amend(order!.id, { price: (lane.ask + 5) * 0.01 });
    expect(now().orders[0]).toMatchObject({ price: (lane.ask + 5) * 0.01, ahead: lane.sizeAt(lane.ask + 5) });
    const gone = broker.cancel(order!.id)!;
    expect(now().orders).toEqual([]);
    broker.again(gone);
    expect(now().orders).toHaveLength(1);
  });

  it("get the market's price and not their own when they're taken through it, and what hangs on them goes along", () => {
    const { broker, fills, now, lane } = start();
    const { order } = broker.place({ code: "KORR", side: 1, kind: "limit", quantity: 100, price: (lane.bid - 9) * 0.01, stop: (lane.bid - 40) * 0.01, target: (lane.bid + 60) * 0.01 });
    broker.amend(order!.id, { price: (lane.bid - 4) * 0.01 });
    expect(now().orders[0].stop).toBeCloseTo((lane.bid - 35) * 0.01);
    expect(now().orders[0].target).toBeCloseTo((lane.bid + 65) * 0.01);
    expect(fills).toEqual([]);
    broker.amend(order!.id, { price: (lane.ask + 40) * 0.01 });
    const about = walk(lane, 1, 100).average;
    expect(fills).toHaveLength(1);
    expect(fills[0].price).toBeCloseTo(about);
    expect(fills[0].price).toBeLessThan((lane.ask + 5) * 0.01);
    expect(now().positions[0].quantity).toBe(100);
  });

  it("are seen to in the morning at what it opens at, if the night has gone past them", () => {
    const { market, lane, now } = start();
    const [level, top] = [lane.last - 60, lane.last + 60];
    // As they were left: one to buy that's far over the market now, and a stop that it's long gone under.
    const orders = [
      { id: "o1", code: "KORR", side: 1 as const, kind: "limit" as const, quantity: 100, price: top * 0.01, placed: [0, 1] as [number, number], filled: 0, ahead: 900 },
      { id: "o2", code: "TALF", side: -1 as const, kind: "stop" as const, quantity: 200, price: 1e4, placed: [0, 1] as [number, number], filled: 0, ahead: 0, closing: "stop" as const },
      { id: "o3", code: "KORR", side: 1 as const, kind: "limit" as const, quantity: 100, price: level * 0.01, placed: [0, 1] as [number, number], filled: 0, ahead: 0 },
    ];
    const fills: Fill[] = [];
    const broker = createBroker(market, { ...now(), orders, positions: [{ code: "TALF", quantity: 200, average: 31 }] as Account["positions"], count: 9 }, { onChange: () => {}, onFill: (each) => fills.push(each) });
    broker.open();
    expect(fills.map(({ order }) => order)).toEqual(["o1", "o2"]);
    expect(fills[0].price).toBeCloseTo(walk(lane, 1, 100).average);
    expect(fills[1].price).toBeCloseTo(market.lanes[instrumentOf("TALF").index].bid * instrumentOf("TALF").tick, 0);
    expect(broker.account.orders.map(({ id }) => id)).toEqual(["o3"]);
  });

  it("are out of everything in one go, with nothing left hanging", () => {
    const { broker, now, price } = start();
    broker.place({ code: "KORR", side: 1, kind: "market", quantity: 100, stop: tidy(instruments[index], price() * 0.98) });
    broker.place({ code: "OATS", side: -1, kind: "market", quantity: 200 });
    broker.flatten();
    expect(now().positions).toEqual([]);
    expect(now().orders).toEqual([]);
    expect(now().trips.every(({ closed }) => closed)).toBe(true);
  });
});

describe("what stands on a chart", () => {
  const quote = { last: 41.05, bid: 41.04, ask: 41.06 };
  const draft = { code: "OATS", side: 1, kind: "market", quantity: 100 } as const;
  const waiting = { id: "o1", code: "KORR", side: 1 as const, kind: "limit" as const, quantity: 100, price: 40.9, stop: 40.5, placed: [0, 1] as [number, number], filled: 0, ahead: 0 };
  it("says the same of what's held as the list does, and the same of a stop as the ticket", () => {
    const account = { ...apply(opened(), fill(1, 100, 40)), orders: [{ ...waiting, id: "s", side: -1 as const, kind: "stop" as const, price: 39, stop: undefined, closing: "stop" as const }] };
    const [held, stop] = linesOf({ code: "KORR", account, alerts: [], draft, now: quote });
    expect(held).toMatchObject({ label: "You hold 100, +¤105 (+2.62%)", away: false });
    expect(stop.label).toBe(`Stop, −¤${Math.round(100 + feeOf(4000) + feeOf(3900))}`);
  });
  it("says that a line taken through the market is done now, and at the market's price", () => {
    const account = { ...opened(), orders: [waiting] };
    const at = (price: number) => linesOf({ code: "KORR", account, alerts: [], draft, now: quote, held: { id: "order:o1", price } });
    expect(at(41)[0].label).toBe("Buy 100");
    expect(at(41.46)[0].label).toBe("Buy 100: buys now, at about 41.06");
    // What hangs on it goes along.
    expect(at(41)[1].price).toBeCloseTo(40.6);
  });
  it("draws what's typed instead of what's in the ticket", () => {
    const lines = linesOf({ code: "KORR", account: opened(), alerts: [], draft: { ...draft, code: "KORR", kind: "limit", price: 40 }, typed: { ...draft, code: "KORR", kind: "limit", price: 40.8, stop: 40.2 }, now: quote });
    expect(lines.map(({ id }) => id)).toEqual(["typed:price", "typed:stop"]);
  });
});

describe("the command box", () => {
  const account = apply(opened(), fill(1, 300, 41));
  const around = { account, focus: "KORR", priceOf: (code: string) => instrumentOf(code).price };
  const said = (text: string) => understand(text, around);

  it("understands an order", () => {
    expect(said("buy 100 KORR at 41.2")).toEqual({ do: "order", assumed: [], draft: { code: "KORR", side: 1, kind: "limit", quantity: 100, price: 41.2, stop: undefined, target: undefined } });
    expect(said("sell 2k tidw")).toMatchObject({ draft: { code: "TIDW", side: -1, kind: "market", quantity: 2000 } });
    expect(said("short 50 korrin @41.55 stop 42 target 40")).toMatchObject({ draft: { code: "KORR", side: -1, kind: "limit", quantity: 50, price: 41.55, stop: 42, target: 40 } });
    expect(said("buy oats past 21 stop 2%")).toMatchObject({ draft: { code: "OATS", kind: "stop", price: 21, stop: 20.58 } });
    expect(said("buy KORR for 5000")).toMatchObject({ draft: { quantity: 100 } });
    expect(said("sell half KORR")).toMatchObject({ draft: { quantity: 150, side: -1 } });
  });
  it("says what it chose itself, and asks what it can't know", () => {
    expect(said("buy")).toMatchObject({ do: "order", assumed: ["KORR", "100"] });
    expect(said("buy 100 zzzz")).toEqual({ do: "ask", about: "There’s nothing here called ZZZZ." });
    expect(said("alert oats")).toMatchObject({ do: "ask" });
  });
  it("does nothing with what it can't read", () => {
    // A price that isn't one isn't the market's, and none of these is a hundred.
    for (const text of ["buy 100 korr @ 41,02x", "sell 100 korr at 40.5o", "buy 100 korr at -3", "buy 100 korr at", "buy 1.5 korr", "sell all talf", "sell half talf", "half talf", "buy 100 korr stop 4o", "buy 100 200 korr"]) expect([text, said(text)?.do]).toEqual([text, "ask"]);
    expect(said("buy 100 korr @ 41,02")).toMatchObject({ draft: { kind: "limit", price: 41.02 } });
    expect(said("buy 100 korr at 41,02 stop 40,8")).toMatchObject({ draft: { price: 41.02, stop: 40.8 } });
    expect(said("buy ¤5000 of korr")).toMatchObject({ draft: { code: "KORR", quantity: 100, side: 1 } });
    expect(said("buy 1,500 korr")).toMatchObject({ draft: { quantity: 1500 } });
    expect(said("sell all")).toMatchObject({ do: "order", draft: { code: "KORR", side: -1, quantity: 300 } });
    expect(said("sell half korr")).toMatchObject({ draft: { code: "KORR", side: -1, quantity: 150 } });
    expect(said("half korr")).toEqual({ do: "ask", about: "Buy, sell, or close?" });
  });
  it("hangs a stop or a target on what's held", () => {
    expect(said("stop 40.8")).toEqual({ do: "protect", code: "KORR", closing: "stop", price: 40.8 });
    expect(said("target korr 43")).toEqual({ do: "protect", code: "KORR", closing: "target", price: 43 });
  });
  it("understands the rest", () => {
    expect(said("close half")).toEqual({ do: "close", code: "KORR", share: 0.5 });
    expect(said("close all")).toEqual({ do: "close", code: null, share: 1 });
    expect(said("back to 10:30")).toEqual({ do: "look", second: 9000 });
    expect(said("now")).toEqual({ do: "look", second: null });
    expect(said("20x")).toEqual({ do: "speed", speed: 20 });
    expect(said("thimble 5m")).toEqual({ do: "show", code: "THIM", interval: "5m" });
    expect(said("alert OATS 21")).toEqual({ do: "alert", code: "OATS", price: 21 });
    expect(said("stop")).toEqual({ do: "run", running: false });
    expect(said("cancel all")).toEqual({ do: "cancel", code: null });
    expect(said("what is love")).toBeNull();
  });
});

describe("the desk", () => {
  const sums = (desk: Desk) => [desk.reduce((sum, { wide }) => sum + wide, 0), ...desk.map(({ stacks }) => stacks.reduce((sum, { tall }) => sum + tall, 0))].map(Math.round);

  it("lets a panel go anywhere, and never loses one", () => {
    let desk: Desk = presets.Trade;
    const all = [...openOn(desk)].sort();
    desk = move(desk, "news", { column: 2, how: "after" });
    desk = move(desk, "watch", { column: 1, stack: 0, how: "below" });
    desk = move(desk, "find", { column: 2, stack: 0, how: "into" });
    expect([...openOn(desk)].sort()).toEqual(all);
    expect(new Set(sums(desk))).toEqual(new Set([100]));
    expect(move(desk, "news", { column: desk.length - 1, stack: 0, how: "above" })).toBe(desk);
  });
  it("closes, opens, folds and pulls", () => {
    let desk: Desk = close(presets.Trade, "news");
    expect(isOpen(desk, "news")).toBe(false);
    desk = show(desk, "news");
    expect(isOpen(desk, "news")).toBe(true);
    expect(fold(desk, "chart")[1].stacks[0].folded).toBe(true);
    expect(new Set(sums(pull(desk, 0, null, 90)))).toEqual(new Set([100]));
    expect(pull(desk, 0, null, 90)[1].wide).toBe(10);
  });
  it("is read back, without what isn't known", () => {
    expect(readDesk(JSON.parse(JSON.stringify(presets.Trade)))!.map(({ stacks }) => stacks.map((each) => each.panels))).toEqual(presets.Trade.map(({ stacks }) => stacks.map((each) => each.panels)));
    expect(openOn(readDesk([{ wide: "x", stacks: [{ panels: ["chart", "chart", "toaster"] }] }])!)).toEqual(["chart"]);
    expect(readDesk("nonsense")).toBeNull();
    expect(readDesk([{ stacks: [] }])).toBeNull();
  });
  it("gives nobody less room than they can use, as long as there's some to spare", () => {
    const [, , last] = presets.Trade;
    const shares = sharesIn(last.stacks, 556);
    expect(shares[0] * 556).toBeGreaterThanOrEqual(least.depth - 1);
    expect(shares[1] * 556).toBeGreaterThanOrEqual(least.ticket - 1);
    expect(shares[0] + shares[1]).toBeCloseTo(1);
    // With enough of it they have what they were given, and before anybody knows how much there is.
    for (const room of [1000, 0]) expect(sharesIn(last.stacks, room)[0]).toBeCloseTo(last.stacks[0].tall / 100);
    // And with too little for either they're short of the same part of it.
    expect(sharesIn(last.stacks, 200).reduce((sum, share) => sum + share, 0)).toBeCloseTo(1);
  });
  it("has one that can be used rather than two that can't, and it's the one that was asked for last", () => {
    const { stacks } = presets.Trade[2];
    expect([...foldsIn(stacks, 0, 32, 6)]).toEqual([]);
    expect([...foldsIn(stacks, 560, 32, 6)]).toEqual([]);
    expect([...foldsIn(stacks, 470, 32, 6)]).toEqual([1]);
    expect([...foldsIn(stacks, 470, 32, 6, ["ticket"])]).toEqual([0]);
    // One that's all there is stays, however little there is.
    expect([...foldsIn(presets.Market[0].stacks, 40, 32, 6)]).toEqual([]);
  });
  it("is in two columns in a narrow window, with everything still on it", () => {
    for (const desk of Object.values(presets)) {
      const slim = slimOf(desk);
      expect(slim).toHaveLength(2);
      expect([...openOn(slim)].sort()).toEqual([...openOn(desk)].sort());
      expect(new Set(sums(slim))).toEqual(new Set([100]));
    }
  });
});

describe("the evening", () => {
  const trip = (code: string, profit: number, day = 0): Account["trips"][number] => ({ id: code, code, side: 1, quantity: 100, entry: 10, exit: 10 + profit / 100, opened: [day, 100], closed: [day, 900], fills: [{ at: [day, 100], side: 1, quantity: 100, price: 10 }], fees: 2, profit, best: 0, worst: 0 }) as Account["trips"][number];
  it("tells a good day without a fanfare, and a quiet one as what it was", () => {
    expect(dayTold({ ...opened(), trips: [trip("KORR", 900)] }, 0, 100_900)).toEqual({ title: "Monday is over", text: "¤900 more than this morning, which is 0.9%. Leave it at that for today.", notes: ["KORR was the best of it: +¤900."] });
    expect(dayTold(opened(), 0, 100_000).text).toMatch(/^You watched/);
  });
  it("tells a bad one kindly, and says at most what would have made it smaller", () => {
    const bad = dayTold({ ...opened(), trips: [trip("KORR", -2000, 4), trip("TALF", -900, 4)], positions: [{ code: "HALT", quantity: 10, average: 8 }] as Account["positions"] }, 4, 97_100);
    expect(bad.title).toBe("Friday is over");
    expect(bad.text).toContain("You still have ¤97,100");
    const said = [bad.text, ...bad.notes].join(" ");
    expect(said).toContain("None of those that lost had a stop.");
    expect(said).toContain("You take HALT home for the night. It opens at eight");
    expect(said).not.toMatch(/should have|loser|failed|!/i);
  });
});

describe("what's remembered", () => {
  it("is what was left, and a first morning if it can't be read", () => {
    for (const rubbish of [null, "", "{", "[]", "7", '{"v":2}', '{"v":1}', '{"v":1,"seed":"x","account":{}}']) expect(readKept(rubbish)).toEqual(fresh());
    const kept = { ...fresh(), clock: 12_000, speed: 60, focus: "TALF", desk: "Charts", welcomed: true };
    expect(readKept(JSON.stringify(kept))).toEqual(kept);
  });
  it("mends what's broken in it, and keeps the rest", () => {
    const kept = JSON.parse(JSON.stringify({ ...fresh(), clock: 9e9, focus: "NOPE", speed: 7, desk: "Gone", starred: ["KORR", "NOPE", 4], alerts: [{ code: "KORR", price: "x" }], sort: "sideways" }));
    kept.boards.Trade.layouts[1].slots = [{ code: "NOPE", interval: "3y" }];
    const read = readKept(JSON.stringify(kept));
    expect(read).toMatchObject({ clock: SECONDS, focus: "KORR", speed: 5, desk: "Trade", starred: ["KORR"], alerts: [], sort: "family" });
    expect(read.boards.Trade.layouts[1].slots[0]).toMatchObject({ code: "KORR", interval: "1m" });
  });
});

import { describe, expect, it } from "vitest";

import { bidderOf, bidders } from "../site/samples/gavel/bidders.js";
import { heldWithout } from "../site/samples/gavel/engine.js";
import { chairs, coming, fresh, nextChair, opinion, printed, promiseOf, promising, recall, seedOf, settle, spoken, tonight, type House } from "../site/samples/gavel/house.js";
import { lotOf, lots, season } from "../site/samples/gavel/lots.js";
import { affords, between, costs, pounds, say, shorter, shortest, stepAt, under, up } from "../site/samples/gavel/money.js";
import { createSale, spent, type Entry, type Happened, type Sale } from "../site/samples/gavel/sale.js";
import { CLIMB, JUMP, OFF, nextClimb, swing } from "../site/samples/gavel/throw.js";

const start = (entries: Entry[] = [{ lot: "teapot" }, { lot: "stool" }], seed = 11, more = {}) => createSale({ entries, seed, paddle: 58, ...more });
/** Lets it run until something happens, or until it's over. */
const until = (sale: Sale, wanted: Happened["kind"], most = 400_000) => {
  for (let gone = 0; gone < most; gone += 20) {
    if (sale.news().some((each) => each.kind === wanted)) return true;
    sale.advance(20);
  }
  return false;
};

describe("money", () => {
  it("goes up in steps that agree with each other, both ways", () => {
    let price = 5;
    for (let count = 0; count < 120; count++) {
      const next = up(price);
      expect(under(next)).toBe(next);
      expect(under(next - 1)).toBe(price);
      expect(between(price, up(price, 4))).toBe(4);
      price = next;
    }
    expect([stepAt(45), stepAt(60), stepAt(420), stepAt(500)]).toEqual([5, 10, 20, 50]);
    for (const left of [0, 4, 37, 500, 899, 12_345]) expect(costs(affords(left))).toBeLessThanOrEqual(left);
  });
  it("is said in fewer words as it matters more", () => {
    expect(say(1420)).toBe("one thousand four hundred and twenty");
    expect(say(2005)).toBe("two thousand and five");
    expect([shorter(420), shorter(1100), shorter(100), shorter(45), shorter(2000), shorter(2200)]).toEqual(["four-twenty", "eleven hundred", "a hundred", "forty-five", "two thousand", "twenty-two hundred"]);
    expect([shortest(420), shortest(400), shortest(100), shortest(2200)]).toEqual(["twenty", "four", "a hundred", "twenty-two"]);
    expect(pounds(-1200)).toBe("−£1,200");
  });
});

describe("the catalogue", () => {
  it("has thirty lots, each in one sale, each with something to find", () => {
    expect(lots).toHaveLength(30);
    expect(new Set(season.flatMap((sale) => sale.lots)).size).toBe(30);
    for (const lot of lots) {
      expect(lot.marks).toHaveLength(3);
      expect(lot.estimate[0]).toBeLessThan(lot.estimate[1]);
      expect(season.some((sale) => sale.lots.includes(lot.id))).toBe(true);
    }
  });
  it("gives a better opinion the closer you look", () => {
    const lot = lotOf("map");
    expect(opinion(lot, 0)).toBeNull();
    const widths = [1, 2, 3].map((seen) => { const [low, high] = opinion(lot, seen)!; return (high - low) / (high + low); });
    expect(widths[0]).toBeGreaterThan(widths[1]);
    expect(widths[1]).toBeGreaterThan(widths[2]);
    const [low, high] = opinion(lot, 3)!;
    expect(low).toBeLessThan(lot.worth);
    expect(high).toBeGreaterThan(lot.worth);
  });
});

describe("a sale", () => {
  it("is the same again with the same seed, and always comes to an end", () => {
    const run = (seed: number) => {
      const sale = start(season[2].lots.map((lot) => ({ lot })), seed);
      while (sale.state.phase !== "over" && sale.state.now < 1e6) sale.advance(40);
      return sale.state;
    };
    expect(run(4).results).toEqual(run(4).results);
    expect(run(4).results).not.toEqual(run(5).results);
    for (let seed = 0; seed < 60; seed++) expect(run(seed).phase).toBe("over");
  });
  it("doesn't care how large the steps of its clock are", () => {
    const ends = [7, 100, 5000, 60_000].map((step) => {
      const sale = start(season[0].lots.map((lot) => ({ lot })), 21);
      while (sale.state.phase !== "over") sale.advance(step);
      return sale.state.results;
    });
    for (const each of ends) expect(each).toEqual(ends[0]);
  });
  it("sells for about what the house said, and leaves room for a bargain", () => {
    const shares: number[] = [];
    const buyers = new Set<string>();
    for (let seed = 0; seed < 60; seed++)
      for (const { lots: ids } of season) {
        const sale = start(ids.map((lot) => ({ lot })), seed);
        while (sale.state.phase !== "over") sale.advance(1000);
        for (const { lot, price, to } of sale.state.results) {
          const [low, high] = lotOf(lot).estimate;
          if (to) shares.push(price / ((low + high) / 2));
          if (to) buyers.add(to);
        }
      }
    shares.sort((one, other) => one - other);
    const at = (share: number) => shares[Math.floor(share * shares.length)];
    expect(at(0.5)).toBeGreaterThan(0.85);
    expect(at(0.5)).toBeLessThan(1.15);
    expect(at(0.05)).toBeLessThan(0.85);
    // Everyone takes something home now and then, even the one who never meant to.
    expect(buyers.size).toBe(bidders.length);
  });
  it("never takes a bid for less than the next step, or from somebody bidding against themselves", () => {
    for (let seed = 0; seed < 40; seed++) {
      const sale = start(season[3].lots.map((lot) => ({ lot })), seed);
      while (sale.state.phase !== "over") {
        sale.advance(500);
        const { bids } = sale.state;
        for (let index = 0; index + 1 < bids.length; index++) {
          expect(bids[index].amount).toBeGreaterThanOrEqual(up(bids[index + 1].amount));
          expect(bids[index].by).not.toBe(bids[index + 1].by);
        }
      }
    }
  });
});

describe("the bidders", () => {
  const seen = (id: string) => {
    const all: { phase: string; amount: number; before: number }[] = [];
    for (let seed = 0; seed < 50; seed++) {
      const sale = start(season[seed % 5].lots.map((lot) => ({ lot })), seed);
      let phase = "";
      let price = 0;
      while (sale.state.phase !== "over") {
        phase = sale.state.phase;
        price = sale.state.price ?? 0;
        sale.advance(10);
        for (const each of sale.news()) if (each.kind === "bid" && each.bid.by === id) all.push({ phase, amount: each.bid.amount, before: price });
      }
    }
    return all;
  };
  it("Mrs Quillfeather waits until the last moment", () => {
    const bids = seen("quill");
    expect(bids.length).toBeGreaterThan(20);
    expect(bids.every(({ phase }) => phase === "twice")).toBe(true);
  });
  it("the nephew jumps, and Dr Lunt never pays what it's worth", () => {
    expect(seen("nephew").filter(({ amount, before }) => before && amount > up(before)).length).toBeGreaterThan(10);
    for (let seed = 0; seed < 40; seed++) {
      const sale = start(season[1].lots.map((lot) => ({ lot })), seed);
      while (sale.state.phase !== "over") sale.advance(2000);
      for (const { lot, to, price } of sale.state.results) if (to === "lunt") expect(price).toBeLessThan(lotOf(lot).worth);
    }
  });
  it("the Colonel goes further the more he's beaten", () => {
    const { next, within, pick } = { next: () => 0.9, within: (low: number, high: number) => (low + high) / 2, pick: <T,>(all: readonly T[]) => all[0] };
    const view = { lot: lotOf("safe"), ask: 110, price: 100, leader: "you" as const, phase: "open" as const, bids: [{ by: "you" as const, amount: 100 }], beaten: {}, grudge: 0 };
    expect(bidderOf("struth").plan(view, 100, { next, within, pick })).toBe("out");
    expect(bidderOf("struth").plan({ ...view, beaten: { struth: 3 } }, 100, { next, within, pick })).toMatchObject({ amount: 110 });
  });
});

describe("your arm", () => {
  it("opens the bidding, and can't bid against itself", () => {
    const sale = start();
    const ask = sale.state.ask;
    sale.hand(true);
    expect(sale.bid(ask)).toBe("bid");
    expect(sale.state).toMatchObject({ leader: "you", price: ask });
    expect(sale.bid(sale.state.ask)).toBe("yours");
  });
  it("stops the clock while it's on its way up, though not for ever", () => {
    const sale = start();
    until(sale, "once");
    sale.hand(true);
    const { ask, phase } = sale.state;
    sale.advance(5000);
    expect(sale.state).toMatchObject({ ask, phase });
    sale.advance(60_000);
    expect(sale.state.phase === phase && sale.state.ask === ask).toBe(false);
  });
  it("stops the hammer in the air, and the bid counts until it lands", () => {
    for (let seed = 0; seed < 30; seed++) {
      const sale = start(undefined, seed);
      until(sale, "fall");
      sale.advance(300);
      const { ask } = sale.state;
      sale.news();
      sale.hand(true);
      expect(sale.news().map((each) => each.kind)).toContain("caught");
      sale.advance(400);
      expect(sale.bid(ask)).toBe("bid");
      expect(sale.state.leader).toBe("you");
    }
    // Without a hand first, from the keyboard say.
    const sale = start();
    until(sale, "fall");
    expect(sale.bid(sale.state.ask)).toBe("bid");
    expect(sale.state.bids[0].how).toBe("saved");
  });
  it("lets it fall the second time you only scratch your nose", () => {
    const sale = start();
    until(sale, "fall");
    sale.hand(true);
    sale.advance(100);
    sale.hand(false);
    expect(until(sale, "fall", 4000)).toBe(true);
    sale.hand(true);
    expect(until(sale, "sold", 1000)).toBe(true);
    expect(sale.bid(9999)).toBe("closed");
  });
  it("gives you a tie, at what you saw, and says no when it's really too late", () => {
    const sale = start();
    until(sale, "bid");
    until(sale, "bid");
    const { price } = sale.state;
    sale.hand(true);
    expect(sale.bid(price!)).toBe("bid");
    expect(sale.state).toMatchObject({ leader: "you", price });
    expect(sale.state.bids[0].how).toBe("tie");

    const later = start();
    until(later, "bid");
    const seen = later.state.price!;
    later.advance(400);
    if (later.state.price === seen) expect(later.bid(seen)).toBe("late");
  });
  it("bids by letter up to what it says and not a pound more", () => {
    let won = 0;
    for (let seed = 0; seed < 40; seed++) {
      const sale = start([{ lot: "bell", letter: 90 }], seed);
      while (sale.state.phase !== "over") sale.advance(200);
      for (const bid of sale.state.bids) if (bid.by === "you") expect(bid.amount).toBeLessThanOrEqual(90);
      if (sale.state.results[0].to === "you") won++;
    }
    expect(won).toBeGreaterThan(4);
    expect(won).toBeLessThan(36);
  });
  it("has letters that stop where the purse does, whatever they say", () => {
    for (let seed = 0; seed < 30; seed++) {
      const sale = start([{ lot: "bell", letter: 400 }, { lot: "stool", letter: 400 }], seed, { purse: 150 });
      while (sale.state.phase !== "over") sale.advance(200);
      expect(spent(sale.state.results)).toBeLessThanOrEqual(150);
    }
  });
  it("stays down when it's your own thing, which isn't sold for less than you said", () => {
    for (let seed = 0; seed < 20; seed++) {
      const sale = start([{ lot: "teapot", reserve: 90 }], seed);
      expect(sale.state.ask).toBe(90);
      sale.hand(true);
      expect(sale.bid(90)).toBe("closed");
      while (sale.state.phase !== "over") sale.advance(200);
      const [{ to, price }] = sale.state.results;
      if (to) expect(price).toBeGreaterThanOrEqual(90);
    }
  });
  it("sets the pace itself, if that's asked for", () => {
    const sale = start(undefined, 3, { pace: "hand" });
    sale.advance(100_000);
    expect(sale.state.phase).toBe("shown");
    sale.onward();
    sale.advance(300_000);
    expect(sale.state.phase).toBe("open");
    sale.onward();
    expect(sale.state.phase).toBe("once");
    // However long you wait, it's you who lets it fall.
    sale.advance(300_000);
    expect(sale.state.phase).not.toBe("sold");
    while (sale.state.phase !== "twice") (sale.onward(), sale.advance(300_000));
    sale.advance(300_000);
    expect(sale.state.phase).toBe("twice");
    sale.onward();
    sale.advance(500);
    expect(sale.state.phase).toBe("sold");
    sale.advance(300_000);
    expect(sale.state.index).toBe(0);
    // And if you'd rather not after all, he takes it up again.
    sale.setPace("brisk");
    sale.advance(300_000);
    expect(sale.state.phase).toBe("over");
  });
});

describe("a sale that was left in the middle", () => {
  const entries = season[0].lots.map((lot) => ({ lot }));
  it("goes on with the same bid, one step back at most, and gives you time to look", () => {
    for (let seed = 0; seed < 12; seed++) for (const [left, found] of [["bid", "open"], ["once", "open"], ["twice", "once"], ["fall", "twice"]] as const) {
      const sale = start(entries, seed);
      expect(until(sale, left)).toBe(true);
      const { price, leader, ask, lot, bids } = sale.state;
      const again = start(entries, seed, { results: sale.state.results, under: JSON.parse(JSON.stringify(sale.keep())) });
      expect(again.state).toMatchObject({ price, leader, ask, lot: { id: lot.id }, phase: found, bids });
      expect(again.news().map(({ kind }) => kind)).toContain("back");
      expect(again.state.said.text).toMatch(/^Where were we\?/);
      again.advance(1500);
      expect(again.state).toMatchObject({ price, leader });
      while (again.state.phase !== "over") again.advance(500);
      expect(again.state.results).toHaveLength(entries.length);
    }
  });
  it("is over when there was nothing left of it", () => {
    const results = entries.map(({ lot }) => ({ lot, own: false, price: 50, to: "pell" as const }));
    expect(start(entries, 3, { results }).state.phase).toBe("over");
  });
  it("opens a letter that's written while it goes on, if the lot is still to come", () => {
    const [plain, written] = [start(entries, 9), start(entries, 9)];
    written.letters({ teapot: 5000, bell: 5000 });
    for (const sale of [plain, written]) while (sale.state.phase !== "over") sale.advance(400);
    expect(plain.state.results.filter(({ to }) => to === "you")).toHaveLength(0);
    expect(written.state.results.find(({ lot }) => lot === "bell")!.to).toBe("you");
  });
});

describe("the arm", () => {
  const at = (more: Partial<Parameters<typeof swing>[0]> = {}) => swing({ ask: 60, most: 1000, held: 100, x: 0, y: 0, speed: 0, ...more });
  it("bids what it says when it's pressed, whatever a thumb wobbles", () => {
    expect(at()).toEqual({ amount: 60, steps: 0, way: "bid" });
    expect(at({ x: 30, y: 24 }).amount).toBe(60);
    expect(at({ x: -40, y: -12, speed: -900 }).amount).toBe(60);
  });
  it("climbs while it's held, a little quicker each time, and says when", () => {
    expect(at({ held: CLIMB - 1 }).way).toBe("bid");
    expect(at({ held: CLIMB })).toEqual({ amount: up(60), steps: 1, way: "more" });
    let [held, before] = [CLIMB, 0];
    for (let steps = 1; steps < 12; steps++) {
      expect(at({ held }).steps).toBe(steps);
      const next = nextClimb(held);
      expect(at({ held: next - 0.5 }).steps).toBe(steps);
      if (before) expect(next - held).toBeLessThanOrEqual(before);
      [held, before] = [next, next - held];
    }
  });
  it("jumps when it's thrown, slowly or in a flick", () => {
    expect(at({ y: -80 })).toEqual({ amount: up(60, JUMP), steps: JUMP, way: "jump" });
    expect(at({ y: -30, speed: -1400 }).way).toBe("jump");
  });
  it("was nothing when it's pulled away, however long it was held", () => {
    for (const away of [{ y: OFF + 1 }, { x: OFF * 2 }, { x: -OFF * 2, y: -200 }]) expect(at({ ...away, held: 3000 }).amount).toBeNull();
  });
  it("never goes past what it may", () => {
    expect(at({ most: 65, held: 9000 }).amount).toBe(60);
    expect(at({ most: 80, y: -200 })).toEqual({ amount: 80, steps: 2, way: "jump" });
  });
});

describe("the house", () => {
  it("moves things and money, and remembers a promise", () => {
    const house = { ...fresh(), seen: { teapot: [0, 1, 2] } };
    const { entries } = coming(house);
    const results = entries.map(({ lot }, index) => ({ lot, own: false, price: 100, to: index < 2 ? ("you" as const) : ("lunt" as const) }));
    expect(spent(results)).toBe(240);
    const { house: after, bill } = settle(house, results, 300);
    expect(bill).toMatchObject({ hammer: 200, premium: 40, string: 6, total: 246, kept: true });
    expect(after.purse).toBe(900 - 246 + bill.aunt);
    expect(after.shelf.map((each) => each.lot)).toEqual(entries.slice(0, 2).map((each) => each.lot));
    expect(after.ledger.reduce((sum, line) => sum + line.amount, 900)).toBe(after.purse);
    expect(settle(house, results, 200).bill.kept).toBe(false);
    expect(settle(house, results, 200).house.standing).toBeLessThan(after.standing);
  });
  it("sells from your shelf, and gives back what nobody wanted", () => {
    const bought = settle(fresh(), coming(fresh()).entries.map(({ lot }) => ({ lot, own: false, price: 40, to: "you" as const })), 900).house;
    const offering = { ...bought, offered: { teapot: 80, bell: 60 } };
    const { entries } = coming(offering);
    expect(entries.filter((each) => each.reserve)).toHaveLength(2);
    const results = entries.map(({ lot, reserve }) => ({ lot, own: Boolean(reserve), price: lot === "teapot" ? 150 : 0, to: lot === "teapot" ? ("crumb" as const) : null }));
    const { house: after, bill } = settle(offering, results, 0);
    expect(bill.earned).toBe(135);
    expect(bill.back).toEqual(["bell"]);
    expect(after.shelf.map((each) => each.lot)).toContain("bell");
    expect(after.shelf.map((each) => each.lot)).not.toContain("teapot");
  });
  it("can be held without you, with your letters, and inside your purse", () => {
    const house = { ...fresh(5), purse: 300, letters: { teapot: 200, bell: 200, safe: 200 } };
    const results = heldWithout(house);
    expect(results.map(({ lot }) => lot)).toEqual(coming(house).entries.map(({ lot }) => lot));
    expect(spent(results)).toBeLessThanOrEqual(300);
    expect(results.some(({ to, lot }) => to === "you" && !(lot in house.letters))).toBe(false);
  });
  it("suggests a promise, and never one that's more than there is", () => {
    expect(promiseOf(fresh())).toBe(540);
    expect(promiseOf({ ...fresh(), promise: 5000 })).toBe(900);
    expect(promiseOf({ ...fresh(), promise: 0 })).toBe(0);
    expect(nextChair(20)).toMatchObject({ more: 14, from: 14 });
    expect(nextChair(500)).toBeNull();
  });
  it("goes on after the season, with what isn't on your shelf", () => {
    const house = { ...fresh(), held: 7, shelf: [{ lot: "king", paid: 1, sale: 5 }] };
    const { entries } = coming(house);
    expect(entries).toHaveLength(6);
    expect(entries.some(({ lot }) => lot === "king")).toBe(false);
    expect(coming(house)).toEqual(coming(house));
    expect(seedOf(house)).not.toBe(seedOf({ ...house, held: 8 }));
  });
  it("sells what was on the list when you sat down, whatever is bought and offered on the way", () => {
    const before: House = { ...fresh(), purse: 5000, held: 1, shelf: [{ lot: "teapot", paid: 132, sale: 1 }] };
    const { entries } = coming(before);
    const bought = { lot: entries[0].lot, own: false, price: 100, to: "you" as const };
    // One bought, and out for a moment: the teapot is sent back, into the next sale and not this one.
    let house: House = { ...before, open: { entries, results: [bought], promise: 3000, most: 3000 } };
    house = recall(JSON.stringify({ ...house, offered: { teapot: 90 } }))!;
    expect(coming(house).entries.map(({ lot }) => lot)).toEqual(entries.map(({ lot }) => lot));
    expect(tonight(house, entries[0].lot)).toMatchObject({ to: "you", price: 100 });
    expect(printed(house, "teapot")).toBe(false);
    const sale = createSale({ entries: coming(house).entries, seed: seedOf(house), paddle: 58, results: house.open!.results });
    expect(sale.state).toMatchObject({ index: 1, lot: { id: entries[1].lot } });
    while (sale.state.phase !== "over") sale.advance(1000);
    expect(sale.state.results[0]).toEqual(bought);
    expect(new Set(sale.state.results.map(({ lot }) => lot)).size).toBe(entries.length);
    const { house: after } = settle(house, sale.state.results, 3000);
    expect(after.shelf.map(({ lot }) => lot)).toContain(entries[0].lot);
    // And then it's its turn.
    expect(after.offered).toEqual({ teapot: 90 });
    expect(coming(after).entries).toContainEqual({ lot: "teapot", reserve: 90 });
  });
  it("lets you promise less on the way, but not more, and not less than what's spoken for", () => {
    const { entries } = coming(fresh());
    const house: House = { ...fresh(), open: { entries, results: [{ lot: "teapot", own: false, price: 100, to: "you" }], promise: 500, most: 500 } };
    const at = (to: number) => promiseOf({ ...house, ...promising(house, to) });
    expect(spoken(house)).toBe(120);
    expect([at(300), at(900), at(10)]).toEqual([300, 500, 120]);
    // Thought better of it: that isn't more than it was at the start.
    const less = { ...house, ...promising(house, 300) };
    expect(promiseOf({ ...less, ...promising(less, 450) })).toBe(450);
    expect(promiseOf({ ...fresh(), ...promising(fresh(), 450) })).toBe(450);
  });
  it("keeps its head whatever is in the drawer", () => {
    const { entries } = coming(fresh());
    const house: House = { ...fresh(), purse: 120, letters: { bell: 60 }, open: { entries, results: [], promise: 100, most: 100 }, pace: "hand" };
    expect(recall(JSON.stringify(house))).toEqual(house);
    for (const rubbish of [null, "", "{", "7", "[]", '{"v":2}', '{"v":1,"purse":"lots"}']) expect(recall(rubbish)).toBeNull();
    expect(recall(JSON.stringify({ ...house, letters: { nonsense: 5, bell: -4 }, shelf: [{ lot: "unicorn", paid: 3 }], open: { results: [{ lot: "king" }] }, seen: { bell: [0, 9, 0] } }))).toMatchObject({ letters: {}, shelf: [], open: null, seen: { bell: [0] } });
    // What an earlier version wrote down had no list in it.
    expect(recall(JSON.stringify({ ...house, open: { results: [], promise: 100 } }))!.open).toEqual(house.open);
    // Half a lot that makes no sense is begun again. The rest of the sale isn't.
    const sale = createSale({ entries, seed: 4, paddle: 58 });
    until(sale, "once");
    const [under, results] = [sale.keep(), sale.state.results];
    const open = { ...house.open!, results, under };
    expect(recall(JSON.stringify({ ...house, open }))!.open).toEqual(open);
    for (const bad of [{ ask: "lots" }, { leader: "nobody" }, { phase: "sold" }, { limits: null }, { bids: [{}] }]) expect(recall(JSON.stringify({ ...house, open: { ...open, under: { ...under, ...bad } } }))!.open).toEqual({ ...house.open!, results });
  });
  it("has a paddle for every chair that nobody else has", () => {
    for (const { paddle } of chairs) expect(bidders.some((bidder) => bidder.paddle === paddle)).toBe(false);
  });
});

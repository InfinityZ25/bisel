import type { Lane } from "./lane.js";
import { instrumentOf, instruments, sayPrice, ticksOf, tidy, type Instrument } from "./names.js";

/*
 * Somebody's money, all of it paper, and what may be done with it. Nothing
 * here changes by itself: each function gives back the account as it is
 * afterwards. The market never notices. That's the one way in which it isn't
 * like the real thing, unless you're very small.
 */

export type Side = 1 | -1;
export type Kind = "market" | "limit" | "stop";
/** Day and second. */
export type When = [day: number, second: number];

export type Draft = {
  code: string;
  side: Side;
  kind: Kind;
  quantity: number;
  /** Where a limit waits, or a stop goes off. */
  price?: number;
  /** Where to get out again, one way or the other. They're placed once it's bought. */
  stop?: number;
  target?: number;
};
export type Order = Draft & {
  id: string;
  placed: When;
  filled: number;
  /** How many are before it at its price. */
  ahead: number;
  /** It only makes a position smaller, and goes when there's none. */
  closing?: "stop" | "target";
};
export type Fill = { id: string; order: string; code: string; side: Side; quantity: number; price: number; fee: number; at: When; closing?: Order["closing"] };
export type Position = { code: string; /** Below zero it's been sold and is owed. */ quantity: number; average: number; trip: string };
/** From flat to flat: what's written in the journal. */
export type Trip = {
  id: string;
  code: string;
  side: Side;
  opened: When;
  closed?: When;
  /** The most there were at once, and what they were bought and sold for on average. */
  quantity: number;
  entry: number;
  exit?: number;
  profit: number;
  fees: number;
  /** The most it was ever up and down on the way. */
  best: number;
  worst: number;
  /** Where the stop was at first, for how much was put at risk. */
  stop?: number;
  fills: { at: When; side: Side; quantity: number; price: number }[];
  note?: string;
};
export type Account = {
  cash: number;
  positions: Position[];
  orders: Order[];
  trips: Trip[];
  /** What it was all worth, every five minutes: day, minute, and how much. */
  line: [day: number, minute: number, worth: number][];
  /** What it was worth as the day began. */
  dawn: number;
  count: number;
};

export const START = 100_000;
export const opened = (cash = START): Account => ({ cash, positions: [], orders: [], trips: [], line: [], dawn: cash, count: 0 });
/** One part in five thousand, and never less than one. */
export const FEE = 0.0002;
export const feeOf = (worth: number) => (worth ? Math.max(1, Math.abs(worth) * FEE) : 0);
/** How much may be held against what there is. */
export const LEVERAGE = 2;

const money = new Intl.NumberFormat("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });
/** An amount of scrip. The sign is the one for any money at all, which this is. */
export const sayMoney = (value: number, exact = true) => `${value < 0 ? "−" : ""}¤${(exact ? money : whole).format(Math.abs(value))}`;
export const sayGain = (value: number, exact = true) => `${value > 0 ? "+" : ""}${sayMoney(value, exact)}`;
export const sayShare = (share: number, places = 2) => {
  const much = (Math.abs(share) * 100).toFixed(places);
  return `${Number(much) === 0 ? "" : share > 0 ? "+" : "−"}${much}%`;
};
export const sayCount = (value: number) => whole.format(value);

/** What a price is now, by code. */
export type Prices = (code: string) => number;
export const worthOf = (account: Account, prices: Prices) => account.positions.reduce((sum, { code, quantity }) => sum + quantity * prices(code), account.cash);
export const gainOf = (position: Position, price: number) => (price - position.average) * position.quantity;
export const heldOf = (account: Account, prices: Prices) => account.positions.reduce((sum, { code, quantity }) => sum + Math.abs(quantity * prices(code)), 0);
export const positionOf = (account: Account, code: string) => account.positions.find((position) => position.code === code);

/** What it comes to to get in at one price and out at another, with the fees both ways. */
export const outcomeOf = (side: number, quantity: number, entry: number, exit: number) => (exit - entry) * side * quantity - feeOf(entry * quantity) - feeOf(exit * quantity);
/** Another price for an order, and what hangs on it as far from that as it was. What's at risk stays the same. */
export function along({ code, price, stop, target }: Pick<Draft, "code" | "price" | "stop" | "target">, to: number): Pick<Draft, "price" | "stop" | "target"> {
  const by = to - (price ?? to);
  const instrument = instrumentOf(code);
  return { price: to, ...(stop !== undefined && { stop: tidy(instrument, stop + by) }), ...(target !== undefined && { target: tidy(instrument, target + by) }) };
}
/** What was held at a moment that's gone, put together again from what had been bought and sold by then. */
export function heldAt(account: Account, [day, second]: When): Position[] {
  return account.trips.flatMap(({ id, code, fills }) => {
    let [quantity, average] = [0, 0];
    for (const { at, side, quantity: many, price } of fills) {
      if (at[0] > day || (at[0] === day && at[1] > second)) break;
      if (Math.sign(quantity) !== -side) average = (average * Math.abs(quantity) + price * many) / (Math.abs(quantity) + many);
      quantity += side * many;
    }
    return Math.abs(quantity) > 1e-9 ? [{ code, quantity, average, trip: id }] : [];
  });
}

export type Walk = { filled: number; average: number; /** The furthest price it went to, and how many beyond the best that is. */ worst: number; through: number };
/** What so many would come to if they were taken now, price after price, with nobody adding to them. */
export function walk(lane: Lane, side: Side, quantity: number, limit?: number): Walk {
  const { tick, decimals } = lane.instrument;
  const best = side > 0 ? lane.ask : lane.bid;
  const end = limit === undefined ? best + side * 180 : ticksOf(lane.instrument, limit);
  let [left, sum, worst] = [quantity, 0, best];
  for (let level = best; left > 0 && (end - level) * side >= 0; level += side) {
    const got = Math.min(left, lane.sizeAt(level));
    if (!got) continue;
    sum += got * level * tick;
    left -= got;
    worst = level;
  }
  if (left > 0 && limit === undefined) {
    // More than everybody has. The rest goes at the last price there was.
    sum += left * worst * tick;
    left = 0;
  }
  const filled = quantity - left;
  return { filled, average: filled ? sum / filled : 0, worst: Number((worst * tick).toFixed(decimals)), through: Math.abs(worst - best) };
}

/** One fill, and everything that follows from it: the cash, the position, the journal. */
export function apply(account: Account, fill: Fill, stop?: number): Account {
  const { code, side, quantity, price, fee, at } = fill;
  const signed = side * quantity;
  const cash = account.cash - signed * price - fee;
  const had = positionOf(account, code);
  const before = had?.quantity ?? 0;
  const after = before + signed;
  const part = { at, side, quantity, price };
  const turned = before !== 0 && Math.sign(after) === -Math.sign(before);
  let { trips } = account;
  const change = (id: string, to: (trip: Trip) => Trip) => void (trips = trips.map((trip) => (trip.id === id ? to(trip) : trip)));

  if (!had) {
    const id = `t${account.count + 1}`;
    trips = [...trips, { id, code, side, opened: at, quantity, entry: price, profit: -fee, fees: fee, best: 0, worst: 0, stop, fills: [part] }];
    return { ...account, cash, trips, count: account.count + 1, positions: [...account.positions, { code, quantity: signed, average: price, trip: id }] };
  }
  if (Math.sign(signed) === Math.sign(before)) {
    const average = (had.average * Math.abs(before) + price * quantity) / Math.abs(after);
    change(had.trip, (trip) => ({ ...trip, quantity: Math.max(trip.quantity, Math.abs(after)), entry: average, profit: trip.profit - fee, fees: trip.fees + fee, fills: [...trip.fills, part] }));
    return { ...account, cash, trips, positions: account.positions.map((each) => (each === had ? { ...had, quantity: after, average } : each)) };
  }
  // Smaller, gone, or gone and out at the other side.
  const closing = Math.min(quantity, Math.abs(before));
  const made = (price - had.average) * closing * Math.sign(before);
  const done = Math.abs(after) < 1e-9 || turned;
  const share = closing / quantity;
  change(had.trip, (trip) => {
    const out = trip.fills.filter((each) => each.side !== trip.side).reduce(([sum, count], each) => [sum + each.price * each.quantity, count + each.quantity], [0, 0]);
    const profit = trip.profit + made - fee * share;
    return { ...trip, profit, fees: trip.fees + fee * share, exit: (out[0] + price * closing) / (out[1] + closing), fills: [...trip.fills, { ...part, quantity: closing }], ...(done && { closed: at, best: Math.max(trip.best, profit), worst: Math.min(trip.worst, profit) }) };
  });
  const others = account.positions.filter((each) => each !== had);
  if (!turned) return { ...account, cash, trips, positions: done ? others : account.positions.map((each) => (each === had ? { ...had, quantity: after } : each)) };
  const over = Math.abs(after);
  const id = `t${account.count + 1}`;
  const left = fee * (1 - share);
  trips = [...trips, { id, code, side, opened: at, quantity: over, entry: price, profit: -left, fees: left, best: 0, worst: 0, stop, fills: [{ ...part, quantity: over }] }];
  return { ...account, cash, trips, count: account.count + 1, positions: [...others, { code, quantity: after, average: price, trip: id }] };
}

/** How far each open one has been up and down, and what it's all worth, once in a while. */
export function mark(account: Account, prices: Prices, [day, second]: When): Account {
  const minute = Math.floor(second / 300) * 5;
  const last = account.line.at(-1);
  const worth = Math.round(worthOf(account, prices) * 100) / 100;
  const line = last && last[0] === day && last[1] === minute ? account.line : [...account.line, [day, minute, worth] as Account["line"][number]].slice(-2400);
  let changed = line !== account.line;
  const trips = account.trips.map((trip) => {
    const position = !trip.closed && account.positions.find((each) => each.trip === trip.id);
    if (!position) return trip;
    const now = trip.profit + gainOf(position, prices(trip.code));
    if (now <= trip.best && now >= trip.worst) return trip;
    changed = true;
    return { ...trip, best: Math.max(trip.best, now), worst: Math.min(trip.worst, now) };
  });
  return changed ? { ...account, line, trips } : account;
}

export type Judged = {
  /** What it would come to: how many, at about what, and how far through the book. */
  walk: Walk;
  /** What goes out, or comes in, and what it costs to do it. */
  worth: number;
  fee: number;
  /** What's lost if the stop is hit, and won if it gets to the target, with the fees both ways. */
  risk?: number;
  gain?: number;
  /** What it makes of what's held, as far as it gets out of that. */
  makes?: number;
  /** The position it would leave. */
  after: number;
  /** Whether it goes at once, or waits. */
  waits: boolean;
  /** Why not. */
  no?: string;
  /** Something to know before. */
  mind?: string;
};
/** Whether it only gets out of what's held. Nothing new is there then for a stop of its own to look after. */
export function onlyOut(account: Account, { code, side, quantity }: Draft): boolean {
  const held = positionOf(account, code)?.quantity ?? 0;
  return held * side < 0 && quantity <= Math.abs(held);
}
/** The order that's meant: without a stop and a target it would have no use for. */
export const meant = (account: Account, draft: Draft): Draft => ((draft.stop !== undefined || draft.target !== undefined) && onlyOut(account, draft) ? { ...draft, stop: undefined, target: undefined } : draft);

/** What an order would do, before it's sent. */
export function judge(account: Account, lane: Lane, draft: Draft, prices: Prices): Judged {
  const { side, kind, quantity, price, stop, target } = draft;
  const { instrument } = lane;
  const { decimals, name, lot } = instrument;
  const waits = kind === "stop" || (kind === "limit" && price !== undefined && (side > 0 ? ticksOf(instrument, price) < lane.ask : ticksOf(instrument, price) > lane.bid));
  const walked = waits ? { filled: quantity, average: price ?? 0, worst: price ?? 0, through: 0 } : walk(lane, side, quantity, kind === "limit" ? price : undefined);
  const about = walked.average || price || lane.last * instrument.tick;
  const worth = about * quantity;
  const fee = feeOf(worth);
  const held = positionOf(account, draft.code);
  const before = held?.quantity ?? 0;
  const after = before + side * quantity;
  // First it gets out of what's held on the other side. Only what's left of it is at risk.
  const gone = before * side < 0 ? Math.min(Math.abs(before), quantity) : 0;
  const makes = held && gone ? outcomeOf(-side, gone, held.average, about) : undefined;
  const out = (at: number) => outcomeOf(side, quantity - gone, about, at);
  const judged: Judged = { walk: walked, worth, fee, makes, after, waits, risk: stop === undefined ? undefined : -out(stop), gain: target === undefined ? undefined : out(target) };
  const say = (value: number) => sayPrice(value, decimals);
  const now = lane.last * instrument.tick;

  if (!(quantity > 0)) return { ...judged, no: "How many? It takes at least one." };
  if (kind !== "market" && !(price !== undefined && price > 0)) return { ...judged, no: kind === "limit" ? "At what price should it wait?" : "At what price should it go off?" };
  if (kind === "stop" && (side > 0 ? price! <= now : price! >= now)) return { ...judged, no: `A stop to ${side > 0 ? "buy goes above" : "sell goes below"} the price, which is ${say(now)}. At ${say(price!)} it would go off at once.` };
  if (stop !== undefined && (side > 0 ? stop >= about : stop <= about)) return { ...judged, no: `The stop has to be ${side > 0 ? "below" : "above"} ${say(about)}, or you’d be out before you’re in.` };
  if (target !== undefined && (side > 0 ? target <= about : target >= about)) return { ...judged, no: `The target has to be ${side > 0 ? "above" : "below"} ${say(about)}.` };
  if ((stop !== undefined || target !== undefined) && onlyOut(account, draft)) {
    const hung = stop === undefined ? "target" : "stop";
    return { ...judged, risk: undefined, gain: undefined, no: after ? `That only gets out. For the rest of it, say “${hung} ${draft.code}” and a price.` : `That gets out of all of it. There’s nothing left for a ${hung} to look after.` };
  }
  const equity = worthOf(account, prices);
  const all = heldOf(account, prices) - Math.abs(before * now) + Math.abs(after * about);
  // Getting out is always allowed.
  if (all > equity * LEVERAGE && Math.abs(after) > Math.abs(before)) {
    const room = Math.max(0, equity * LEVERAGE - (heldOf(account, prices) - Math.abs(before * now)) - Math.sign(before) * side * Math.abs(before * now));
    const most = Math.floor(room / about / lot) * lot;
    return { ...judged, no: most > 0 ? `That’s more than twice what you have. ${sayCount(most)} is the most there’s room for.` : "You hold twice what you have already. Let go of something first." };
  }
  if (walked.through >= 4) judged.mind = `There aren’t that many at the best price. It would go ${walked.through} steps through the book.`;
  else if (judged.risk !== undefined && judged.risk > equity * 0.02) judged.mind = `That puts ${((judged.risk / equity) * 100).toFixed(1)}% of everything on one idea.`;
  else if (before * side > 0 && (stop !== undefined || target !== undefined)) judged.mind = `${stop === undefined ? "The target" : target === undefined ? "The stop" : "The stop and the target"} will be for all ${sayCount(Math.abs(after))} of them.`;
  else if (before && Math.sign(after) === -Math.sign(before)) judged.mind = `You ${before > 0 ? "hold" : "owe"} ${sayCount(Math.abs(before))} ${name}. This goes past none, to ${after > 0 ? "holding" : "owing"} ${sayCount(Math.abs(after))}.`;
  return judged;
}

/** A price beside another by a share of it, on a step there is. */
export const beside = (instrument: Instrument, price: number, share: number) => tidy(instrument, price * (1 + share));

/** An account out of what was kept, however old or broken. What can't be read is left out. */
export function readAccount(value: unknown): Account | null {
  if (!value || typeof value !== "object") return null;
  const kept = value as Partial<Account>;
  const number = (each: unknown): each is number => typeof each === "number" && Number.isFinite(each);
  if (!number(kept.cash) || !Array.isArray(kept.positions) || !Array.isArray(kept.orders) || !Array.isArray(kept.trips)) return null;
  const known = (each: { code?: unknown }) => typeof each?.code === "string" && instruments.some(({ code }) => code === each.code);
  return {
    cash: kept.cash,
    positions: kept.positions.filter((each) => known(each) && number(each.quantity) && number(each.average)),
    orders: kept.orders.filter((each) => known(each) && number(each.quantity) && Array.isArray(each.placed)),
    trips: kept.trips.filter((each) => known(each) && Array.isArray(each.fills) && Array.isArray(each.opened)),
    line: Array.isArray(kept.line) ? kept.line.filter((each) => Array.isArray(each) && each.every(number)) : [],
    dawn: number(kept.dawn) ? kept.dawn : kept.cash,
    count: number(kept.count) ? kept.count : 0,
  };
}
export const nameOfOrder = ({ side, quantity, code, kind, price }: Draft) => `${side > 0 ? "Buy" : "Sell"} ${sayCount(quantity)} ${code}${kind === "market" || price === undefined ? "" : ` ${kind === "limit" ? "at" : "past"} ${sayPrice(price, instrumentOf(code).decimals)}`}`;

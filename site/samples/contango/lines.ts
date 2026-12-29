import type { PriceLine, PriceMark } from "@bisel/react";

import { gainOf, outcomeOf, positionOf, sayCount, sayGain, sayShare, type Account, type Draft } from "./model/account.js";
import { midnightOf, momentOf } from "./model/day.js";
import type { Interval } from "./model/feed.js";
import { instrumentOf, sayPrice } from "./model/names.js";
import { touches, type News } from "./model/news.js";
import type { Alert } from "./store.js";

/*
 * What stands on a chart besides its prices: every order, what's held, the
 * stops and targets, what's still in the ticket, and what happened when.
 */

export type Quote = { last: number; bid: number; ask: number };
export type Around = {
  code: string; account: Account; alerts: readonly Alert[]; draft: Draft;
  /** What's being typed, before it's anything. */
  typed?: Draft | null;
  now: Quote;
  /** A line that's in a hand, and where. */
  held?: { id: string; price: number } | null;
};

/** What it would make or lose to get out there, with what it costs to get in and out. It says the same as the ticket. */
const outcome = (side: number, quantity: number, entry: number, price: number) => sayGain(outcomeOf(side, quantity, entry, price), false);

export function linesOf({ code, account, alerts, draft, typed, now, held }: Around): PriceLine[] {
  const { decimals } = instrumentOf(code);
  const lines: PriceLine[] = [];
  const at = (id: string, price: number) => (held?.id === id ? held.price : price);
  const position = positionOf(account, code);
  if (position) lines.push({ id: "held", kind: "level", fixed: true, price: Number(position.average.toFixed(6)), away: false, label: `${position.quantity > 0 ? "You hold" : "You owe"} ${sayCount(Math.abs(position.quantity))}, ${sayGain(gainOf(position, now.last), false)} (${sayShare(gainOf(position, now.last) / Math.abs(position.average * position.quantity))})` });
  for (const order of account.orders) {
    if (order.code !== code || order.price === undefined) continue;
    const id = `order:${order.id}`;
    const price = at(id, order.price);
    const verb = order.side > 0 ? "Buy" : "Sell";
    // Taken past the market, it won't wait there: it's done at once, and at what the others ask and not at what it says.
    const [buys, stops] = [order.side > 0, order.kind === "stop"];
    const past = held?.id === id && (stops ? (buys ? price <= now.last : price >= now.last) : buys ? price >= now.ask : price <= now.bid);
    const what = `${order.closing === "stop" ? "Stop" : order.closing ? "Target" : verb} ${sayCount(order.quantity)}`;
    if (past) lines.push({ id, price, kind: stops ? "stop" : "order", away: false, label: `${what}: ${stops ? "goes off" : buys ? "buys" : "sells"} now, at about ${sayPrice(buys ? now.ask : now.bid, decimals)}` });
    else if (order.closing && position) lines.push({ id, price, kind: order.closing === "stop" ? "stop" : "order", away: false, label: `${order.closing === "stop" ? "Stop" : "Target"}, ${outcome(Math.sign(position.quantity), order.quantity, position.average, price)}` });
    else lines.push({ id, price, kind: order.kind === "stop" ? "stop" : "order", label: `${verb} ${sayCount(order.quantity)}${order.kind === "stop" ? " past this" : ""}` });
    for (const part of ["stop", "target"] as const) {
      if (order[part] === undefined) continue;
      const own = `${part}:${order.id}`;
      // It goes along with the order it hangs on.
      const out = at(own, order[part] + (price - order.price));
      lines.push({ id: own, price: out, kind: part === "stop" ? "stop" : "order", away: false, label: `Then ${part}, ${outcome(order.side, order.quantity, price, out)}` });
    }
  }
  if (typed?.code === code) {
    // Only to be seen: it's changed in the box, where the hand is.
    const entry = typed.kind === "market" ? (typed.side > 0 ? now.ask : now.bid) : typed.price!;
    lines.push({ id: "typed:price", price: entry, kind: "order", fixed: true, away: false, label: `${typed.side > 0 ? "Buy" : "Sell"} ${sayCount(typed.quantity)}?` });
    for (const part of ["stop", "target"] as const) if (typed[part] !== undefined) lines.push({ id: `typed:${part}`, price: typed[part], kind: part === "stop" ? "stop" : "order", fixed: true, away: false, label: `${part === "stop" ? "Stop" : "Target"}? ${outcome(typed.side, typed.quantity, entry, typed[part])}` });
  } else if (draft.code === code) {
    const entry = draft.kind === "market" ? (draft.side > 0 ? now.ask : now.bid) : at("draft:price", draft.price ?? now.last);
    if (draft.kind !== "market" && draft.price !== undefined) lines.push({ id: "draft:price", price: entry, kind: "order", away: false, label: `${draft.side > 0 ? "Buy" : "Sell"} ${sayCount(draft.quantity)}? Not sent` });
    for (const part of ["stop", "target"] as const) {
      if (draft[part] === undefined) continue;
      const id = `draft:${part}`;
      const price = at(id, draft[part]);
      lines.push({ id, price, kind: part === "stop" ? "stop" : "order", away: false, label: `${part === "stop" ? "Stop" : "Target"}? ${outcome(draft.side, draft.quantity, entry, price)}` });
    }
  }
  for (const alert of alerts) if (alert.code === code) lines.push({ id: `alert:${alert.id}`, price: at(`alert:${alert.id}`, alert.price), kind: "alert", label: "Ring here" });
  return lines;
}

/** What was in the news about it, and what was bought and sold here. */
export function marksOf({ code, account, day, news, until, interval }: { code: string; account: Account; day: number; news: readonly News[]; until: number; interval: Interval }): PriceMark[] {
  const { index } = instrumentOf(code);
  const moment = (on: number, second: number) => (interval === "1D" ? midnightOf(on) : momentOf(on, second));
  const marks: PriceMark[] = news.filter((item) => item.at <= until && touches(item, index) > (item.about === "all" ? 0.8 : 0)).map(({ kind, at, title, text }) => ({ at: moment(day, at), kind, label: title, text }));
  for (const trip of account.trips) {
    if (trip.code !== code) continue;
    for (const { at, side, quantity, price } of trip.fills) {
      if (at[0] > day || (at[0] === day && at[1] > until)) continue;
      marks.push({ at: moment(...at), kind: side > 0 ? "buy" : "sell", label: `${side > 0 ? "Bought" : "Sold"} ${sayCount(quantity)}`, price });
    }
  }
  return marks.sort((one, other) => one.at - other.at);
}

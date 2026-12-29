import { formatCompact } from "@bisel/react";

import { bead, dashes, hairline, widthOf, words } from "./canvas.js";
import type { Book } from "./book.js";
import { positionOf, type Account, type Draft, type Order } from "./model/account.js";
import { instrumentOf, sayPrice, ticksOf, type Instrument } from "./model/names.js";
import type { Layer } from "./stage.js";

/*
 * The picture of the orders. On the left where they've stood over the last
 * minutes, the brighter the more of them; at its right edge, now, that runs
 * into the ladder, price by price: what waits to buy, the price, what waits to
 * sell. The one is the other's past, and they share their rows.
 */

const PRICE = 58;
export const FOOT = 16;
export type Places = { heat: number; bids: number; price: number; asks: number; end: number };
/** Where each part of it begins, across so much room. */
export function placesIn(width: number): Places {
  const side = Math.round(Math.max(52, Math.min(92, width * 0.19)));
  const heat = Math.max(0, width - PRICE - side * 2);
  return { heat, bids: heat, price: heat + side, asks: heat + side + PRICE, end: width };
}
export type Scene = {
  book: Book;
  account: Account;
  /** The price in the middle, in ticks and parts of one, and how high a row is. */
  centre: number;
  row: number;
  /** Seconds, with their parts: it slides, and doesn't jump. */
  time: number;
  /** An order in the hand, and the price it's held at. */
  held: { id: string; tick: number } | null;
  /** What's only thought of: typed, or in the ticket at a price. */
  draft: Draft | null;
};
export const yOf = (tick: number, { centre, row }: Pick<Scene, "centre" | "row">, height: number) => (height - FOOT) / 2 + (centre - tick) * row;
export const tickAt = (y: number, { centre, row }: Pick<Scene, "centre" | "row">, height: number) => Math.round(centre - (y - (height - FOOT) / 2) / row);

export const ordersOf = (account: Account, code: string): Order[] => account.orders.filter((order) => order.code === code && order.price !== undefined);

export function paintBook(layer: Layer, scene: Scene) {
  const { context, width, height, ink, ratio } = layer;
  const { book, account, centre, row } = scene;
  const { lane } = book;
  const { instrument } = lane;
  const { heat, bids, price, asks, end } = placesIn(width);
  const deep = height - FOOT;
  const y = (tick: number) => Math.round(yOf(tick, scene, height) * ratio) / ratio;
  const [low, high] = [Math.floor(centre - deep / 2 / row) - 1, Math.ceil(centre + deep / 2 / row) + 1];

  if (heat > 30) paintPast(layer, scene, y);

  // The ladder. The two sides are where they are and need no colour to be told apart, so the colour is only a breath.
  context.save();
  context.beginPath();
  context.rect(0, 0, width, deep);
  context.clip();
  context.fillStyle = ink("surface-2");
  context.fillRect(price, 0, PRICE, deep);
  paintDepth(layer, scene, { bids, price, asks, end, low, high }, y);
  let most = lane.deep * 3;
  for (let tick = low; tick <= high; tick += 1) most = Math.max(most, Math.min(lane.deep * 9, lane.sizeAt(tick)));
  const reach = bids - price + (price - bids) * 2 - 6;
  for (let tick = low; tick <= high; tick += 1) {
    const size = lane.sizeAt(tick);
    if (!size) continue;
    const buys = tick <= lane.bid;
    const best = tick === lane.bid || tick === lane.ask;
    const wide = Math.max(2, Math.min(1, size / most) * reach);
    const top = y(tick) - row / 2;
    context.globalAlpha = size > lane.deep * 4 ? 0.42 : best ? 0.3 : 0.19;
    context.fillStyle = ink(buys ? "up" : "down");
    context.beginPath();
    context.roundRect(buys ? price - wide - 1 : asks + 1, top + 1.5, wide, row - 3, 2.5);
    context.fill();
    context.globalAlpha = 1;
    words(layer, formatCompact(size, "en-GB"), buys ? price - 6 : asks + 6, top + row / 2, { size: 11, align: buys ? "end" : "start", color: ink(size > lane.deep * 4 ? "ink" : "ink-2"), weight: size > lane.deep * 4 ? 600 : 400 });
  }

  const last = y(lane.last);
  context.fillStyle = ink("surface");
  context.beginPath();
  context.roundRect(price + 3, last - row / 2 + 0.5, PRICE - 6, row - 1, 5);
  context.fill();
  context.strokeStyle = ink("ink-3");
  context.lineWidth = 1;
  context.stroke();
  for (let tick = low; tick <= high; tick += 1) {
    const inside = tick > lane.bid && tick < lane.ask;
    const round = tick % 10 === 0;
    words(layer, sayPrice(tick * instrument.tick, instrument.decimals), price + PRICE / 2, y(tick), { size: 11, align: "center", weight: tick === lane.last ? 600 : round ? 500 : 400, color: ink(tick === lane.last || round ? "ink" : inside ? "ink-3" : "ink-2") });
  }

  // What's held, and at what price on average.
  const held = positionOf(account, instrument.code);
  if (held) {
    const at = y(held.average / instrument.tick);
    context.fillStyle = ink("accent");
    context.beginPath();
    context.moveTo(price + 1, at - 4.5);
    context.lineTo(price + 7, at);
    context.lineTo(price + 1, at + 4.5);
    context.moveTo(asks - 1, at - 4.5);
    context.lineTo(asks - 7, at);
    context.lineTo(asks - 1, at + 4.5);
    context.fill();
    if (heat > 30) dashes(layer, "across", at, 0, heat, ink("accent"), 1, [2, 4]);
  }
  if (scene.draft?.code === instrument.code) paintDraft(layer, scene.draft, instrument, { bids, price, asks, end }, y);
  for (const order of ordersOf(account, instrument.code)) paintOrder(layer, scene, order, { bids, price, asks, end }, y);
  context.restore();
  hairline(layer, "down", heat, 0, deep, ink("line-strong"));
  hairline(layer, "across", deep, 0, width, ink("line"));
}

/** Your own, on the side it waits on, with how many are before it. */
function paintOrder(layer: Layer, { held }: Scene, order: Order, { bids, price, asks, end }: Omit<Places, "heat">, y: (tick: number) => number) {
  const { context, ink } = layer;
  const buys = order.side > 0;
  const [left, right] = buys ? [bids + 2, price - 2] : [asks + 2, end - 2];
  const inHand = held?.id === order.id;
  const at = y(inHand ? held.tick : ticksOfOrder(order));
  const waits = order.kind === "limit" && !order.closing;
  context.save();
  if (inHand) {
    context.shadowColor = "rgb(0 0 0 / 0.35)";
    context.shadowBlur = 10;
    context.shadowOffsetY = 3;
  }
  context.beginPath();
  context.roundRect(left, at - 8, right - left, 16, 5);
  context.fillStyle = ink(waits ? "accent" : "surface");
  context.fill();
  context.restore();
  if (!waits) {
    context.strokeStyle = ink(order.closing === "target" ? "up" : order.closing === "stop" ? "down" : "accent");
    context.lineWidth = 1.25;
    context.stroke();
  }
  const color = ink(waits ? "on-accent" : "ink");
  const name = order.closing ? (order.closing === "stop" ? "Stop" : "Target") : formatCompact(order.quantity, "en-GB");
  words(layer, name, left + 6, at, { size: 11, weight: 600, color });
  const ahead = formatCompact(order.ahead, "en-GB");
  const all = order.closing ? [formatCompact(order.quantity, "en-GB")] : order.kind === "stop" ? ["stop"] : order.ahead ? [`${ahead} first`, ahead] : ["next"];
  const room = right - left - 20 - widthOf(`600 11px ${ink.family}`, name);
  const more = all.find((each) => widthOf(`400 10px ${ink.family}`, each) <= room);
  if (more) words(layer, more, right - 6, at, { size: 10, align: "end", color });
}
/** What isn't an order yet, in dashes: where it would wait, and where it would get out. */
function paintDraft({ context, ink }: Layer, draft: Draft, instrument: Instrument, { bids, price, asks, end }: Omit<Places, "heat">, y: (tick: number) => number) {
  context.save();
  context.setLineDash([3, 3]);
  context.lineWidth = 1.5;
  for (const [at, side, name] of [[draft.price, draft.side, "accent"], [draft.stop, -draft.side, "down"], [draft.target, -draft.side, "up"]] as const) {
    if (at === undefined) continue;
    const [left, right] = side > 0 ? [bids + 2, price - 2] : [asks + 2, end - 2];
    context.strokeStyle = ink(name);
    context.beginPath();
    context.roundRect(left, y(ticksOf(instrument, at)) - 8, right - left, 16, 5);
    context.stroke();
  }
  context.restore();
}
const ticksOfOrder = (order: Order) => ticksOf(instrumentOf(order.code), order.price!);

/** Everybody up to a price put together, from the best outwards: how much it would take to get there. */
function paintDepth({ context, ink }: Layer, { book: { lane }, row }: Scene, { bids, price, asks, end, low, high }: Omit<Places, "heat"> & { low: number; high: number }, y: (tick: number) => number) {
  let all = 0;
  for (let tick = low; tick <= high; tick += 1) all += lane.sizeAt(tick);
  const side = (from: number, by: 1 | -1, start: number, far: number) => {
    let sum = 0;
    context.beginPath();
    context.moveTo(start, y(from) + (by * row) / 2);
    for (let tick = from; by > 0 ? tick <= high : tick >= low; tick += by) {
      sum += lane.sizeAt(tick);
      const x = start + (far - start) * Math.min(1, (sum / all) * 1.7);
      context.lineTo(x, y(tick) + (by * row) / 2);
      context.lineTo(x, y(tick) - (by * row) / 2);
    }
  };
  context.lineWidth = 1;
  for (const [from, by, start, far, name] of [[lane.bid, -1, price - 1, bids + 2, "up"], [lane.ask, 1, asks + 1, end - 2, "down"]] as const) {
    side(from, by, start, far);
    context.globalAlpha = 0.5;
    context.strokeStyle = ink(name);
    context.stroke();
    // Back along the prices, and it's a shape.
    context.lineTo(start, y(by > 0 ? high : low));
    context.globalAlpha = 0.09;
    context.fillStyle = ink(name);
    context.fill();
  }
  context.globalAlpha = 1;
}

/** How many seconds there are in a pixel of the past. */
const PACE = 1.5;
/** How many columns of the past there are to be seen across so much room, in steps, so a panel that's pulled wider has some to spare. */
export const columnsIn = (width: number) => Math.ceil(placesIn(width).heat / PACE / 64 + 0.25) * 64;
/** Which second of the day is so far along it, and the other way round. */
export const pastOf = (time: number, heat: number, cell: number) => ({ second: (x: number) => time - ((heat - x) / PACE) * cell, x: (second: number) => heat - ((time - second) / cell) * PACE });
function paintPast(layer: Layer, { book, centre, row, time }: Scene, y: (tick: number) => number) {
  const { context, height, ink, width } = layer;
  const { heat } = placesIn(width);
  const deep = height - FOOT;
  const yExact = (tick: number) => yOf(tick, { centre, row }, height);
  const to = time / book.cell;
  const from = to - heat / PACE;
  const x = (column: number) => (column - from) * PACE;
  book.paint(context, ink, { x: 0, y: 0, width: heat, height: deep, from, to, top: centre + (deep / 2 + row / 2) / row, row });
  const [first, last] = [Math.max(book.first, Math.floor(from)), book.now];
  context.save();
  context.beginPath();
  context.rect(0, 0, heat, deep);
  context.clip();
  // Where the two sides met: half way between them, which doesn't hop to and fro as the last price does.
  const mid = (column: number) => yExact(((book.bid(column) || book.last(column)) + (book.ask(column) || book.last(column))) / 2);
  context.beginPath();
  for (let column = first; column <= last; column += 1) {
    if (column === first) context.moveTo(x(column), mid(column));
    else context.lineTo(x(column + 0.5), mid(column));
  }
  context.lineTo(heat, mid(last));
  context.strokeStyle = ink("surface");
  context.lineWidth = 4;
  context.lineJoin = "round";
  context.globalAlpha = 0.55;
  context.stroke();
  context.globalAlpha = 1;
  context.strokeStyle = ink("ink");
  context.lineWidth = 1.5;
  context.stroke();
  // Who took what: as large as it was.
  const usual = book.lane.usual * Math.max(3, book.cell ** 0.7 * 3);
  for (const [sum, about, name] of [[book.sold, book.soldAt, "down"], [book.bought, book.boughtAt, "up"]] as const) {
    context.fillStyle = ink(name);
    context.beginPath();
    for (let column = first; column <= last; column += 1) {
      const radius = Math.min(12, Math.sqrt(sum(column) / usual) * 2.7);
      if (radius < 2.4) continue;
      const [cx, cy] = [x(column + 0.5), y(about(column))];
      context.moveTo(cx + radius, cy);
      context.arc(cx, cy, radius, 0, Math.PI * 2);
    }
    context.globalAlpha = 0.72;
    context.fill();
    context.globalAlpha = 1;
    context.strokeStyle = ink("surface");
    context.lineWidth = 1;
    context.stroke();
  }
  context.restore();
  bead(layer, heat, mid(last), ink("ink"), true, 3);
  // How long ago that was.
  const span = heat / PACE * book.cell;
  const step = [30, 60, 120, 300, 600, 900, 1800, 3600, 7200].find((each) => (each / span) * heat > 58) ?? 7200;
  for (let ago = step; ago < span; ago += step) {
    const at = heat - (ago / book.cell) * PACE;
    if (at < 24) break;
    hairline(layer, "down", at, deep, deep + 3, ink("line-strong"));
    words(layer, ago < 60 ? `−${ago} s` : ago < 3600 ? `−${ago / 60} min` : `−${ago / 3600} h`, at, height - 7, { size: 10, align: "center", color: ink("ink-3") });
  }
}

import { blend, type Ink } from "./canvas.js";
import { TAPE, type Lane } from "./model/lane.js";
import type { Market } from "./model/market.js";

/*
 * What the orders did over the last minutes: for every price round where it's
 * trading, how many have waited there in each stretch of time, and who bought
 * or sold into them. It's kept as a picture that turns: a new column takes the
 * place of the oldest one, and a price has its row by its number.
 *
 * The market can be run again, so another instrument, another speed or another
 * moment has all its minutes at once.
 */

/** From nothing to a wall, as 256 colours: the page itself, then the accent coming through it, and at last a light in the ink's direction, so that it's the brightest at night and the darkest by day. */
function heatOf(ink: Ink): Uint8ClampedArray {
  const [ground, accent, lit, far] = [ink.rgb("surface"), ink.rgb("accent"), ink.rgb("accent-ink"), ink.rgb("ink")];
  const stops = [ground, blend(ground, accent, 0.5), blend(accent, lit, 0.45), blend(lit, far, 0.12)];
  const out = new Uint8ClampedArray(256 * 3);
  for (let at = 0; at < 256; at += 1) {
    const along = (at / 255) * (stops.length - 1);
    const from = Math.min(stops.length - 2, Math.floor(along));
    out.set(blend(stops[from], stops[from + 1], along - from), at * 3);
  }
  return out;
}

const ROWS = 256;
const COLUMNS = 512;
const REACH = 120;
/** What's ordinary stays quiet. Five times that is a wall, and has all the light there is. */
const [QUIET, WALL] = [0.25, 4.65];

export type Book = {
  /** Seconds in a column. */
  readonly cell: number;
  /** The column that's being filled, counted from the open. */
  readonly now: number;
  /** The first one there is anything of. */
  readonly first: number;
  readonly lane: Lane;
  /** The last price in a column, and how many bought and sold in it, and at about what price. */
  last: (column: number) => number;
  bought: (column: number) => number;
  sold: (column: number) => number;
  boughtAt: (column: number) => number;
  soldAt: (column: number) => number;
  /** What was at one price in one column: how many waited there on average, to do what, and how many changed hands. null is where nobody looked. */
  at: (column: number, tick: number) => { waits: number; buys: boolean; traded: number } | null;
  /** How many have to wait at a price for it to be seen, and how many for all the light there is. */
  readonly scale: readonly [least: number, most: number];
  /** The best there was on either side as a column ended. */
  bid: (column: number) => number;
  ask: (column: number) => number;
  /** Draws the columns from one to another, with the price at `top` along the upper edge. */
  paint: (context: CanvasRenderingContext2D, ink: Ink, box: { x: number; y: number; width: number; height: number; from: number; to: number; top: number; row: number }) => void;
  /** The colours are others. */
  renew: () => void;
  stop: () => void;
};

/** `columns` is how many there are to be seen: no more of the day than that is run again. */
export function createBook(market: Market, index: number, cell: number, columns = COLUMNS): Book {
  const { looking } = market;
  const live = looking === null;
  const until = Math.floor(market.time);
  const size = COLUMNS * ROWS;
  /** How full a price was, from 0 to 255. */
  const full = new Uint8Array(size);
  /** The same in figures, and how many changed hands. */
  const [waited, traded] = [new Float32Array(size), new Float32Array(size)];
  const sums = new Float32Array(ROWS);
  const [last, bid, ask, boughtAt, soldAt] = Array.from({ length: 5 }, () => new Int32Array(COLUMNS));
  const [bought, sold] = [new Float32Array(COLUMNS), new Float32Array(COLUMNS)];
  const from = Math.max(0, Math.floor(until / cell) - Math.min(COLUMNS, columns) + 2) * cell;
  /** Those who wait are counted every so many seconds, five times in a long column. There they don't come and go so fast that more of it would show. */
  const every = Math.max(1, Math.floor(cell / 5));
  let read = 0;
  let column = Math.floor(from / cell);
  const first = column;
  let count = 0;
  let canvas: HTMLCanvasElement | null = null;
  let context: CanvasRenderingContext2D | null = null;
  let table: Uint8ClampedArray | null = null;
  /** Columns that are known and not drawn yet. */
  let drawn = first - 1;
  let lane = market.lanes[index];

  const close = () => {
    const place = column % COLUMNS;
    for (let row = 0; row < ROWS; row += 1) {
      const each = sums[row] / Math.max(1, count);
      const many = each / lane.deep;
      waited[place * ROWS + row] = each;
      full[place * ROWS + row] = many <= 0 ? 0 : 1 + 254 * Math.min(1, Math.max(0, (many - QUIET) / (WALL - QUIET))) ** 0.8;
      sums[row] = 0;
    }
    count = 0;
  };
  const open = (next: number) => {
    column = next;
    const place = next % COLUMNS;
    bought[place] = sold[place] = boughtAt[place] = soldAt[place] = 0;
    last[place] = lane.last;
    traded.fill(0, place * ROWS, (place + 1) * ROWS);
  };
  const see = (now: Lane) => {
    lane = now;
    const next = Math.floor((now.t - 1) / cell);
    if (next !== column) {
      close();
      open(next);
    }
    const place = column % COLUMNS;
    const { tape } = now;
    for (let at = Math.max(read, tape.count - TAPE); at < tape.count; at += 1) {
      const [tick, many, buys] = [tape.tick[at % TAPE], tape.size[at % TAPE], tape.who[at % TAPE] >= 128];
      const [sum, about] = buys ? [bought, boughtAt] : [sold, soldAt];
      sum[place] += many;
      traded[place * ROWS + (tick & (ROWS - 1))] += many;
      // Where most of it was. A mean would lie between prices.
      if (many * 2 > sum[place] || !about[place]) about[place] = tick;
    }
    read = tape.count;
    last[place] = now.last;
    bid[place] = now.bid;
    ask[place] = now.ask;
    if (now.t % every) return;
    count += 1;
    for (let away = 0; away < REACH; away += 1) {
      sums[(now.ask + away) & (ROWS - 1)] += now.sizeAt(now.ask + away);
      sums[(now.bid - away) & (ROWS - 1)] += now.sizeAt(now.bid - away);
    }
  };

  // Everything until now, from the nearest place it was kept.
  if (until > 0) {
    const again = market.replay(index, from);
    read = again.tape.count;
    lane = again;
    open(column);
    while (again.t < until) {
      again.step();
      see(again);
    }
  }
  lane = live ? market.lanes[index] : market.laneAt(index);
  read = lane.tape.count;
  const stop = live ? market.watch(index, see) : () => {};

  const colour = (place: number, ink: Ink) => {
    table ??= heatOf(ink);
    const strip = context!.createImageData(1, ROWS);
    for (let row = 0; row < ROWS; row += 1) {
      const value = full[place * ROWS + row];
      strip.data.set([table[value * 3], table[value * 3 + 1], table[value * 3 + 2], value ? 255 : 0], (ROWS - 1 - row) * 4);
    }
    context!.putImageData(strip, place, 0);
  };
  const at = (row: ArrayLike<number>) => (which: number) => row[((which % COLUMNS) + COLUMNS) % COLUMNS];

  return {
    cell, first, stop,
    get now() { return column; },
    get lane() { return lane; },
    get scale() { return [lane.deep * QUIET, lane.deep * WALL] as const; },
    at(which, tick) {
      if (which < Math.max(first, column - COLUMNS + 1) || which > column) return null;
      const place = which % COLUMNS;
      if (tick > ask[place] + REACH - 1 || tick < bid[place] - REACH + 1) return null;
      const row = place * ROWS + (tick & (ROWS - 1));
      return { waits: which === column ? lane.sizeAt(tick) : waited[row], buys: tick <= bid[place], traded: traded[row] };
    },
    last: at(last), bid: at(bid), ask: at(ask), bought: at(bought), sold: at(sold), boughtAt: at(boughtAt), soldAt: at(soldAt),
    renew() {
      table = null;
      drawn = first - 1;
    },
    paint(target, ink, { x, y, width, height, from, to, top, row }) {
      if (!canvas) {
        canvas = Object.assign(document.createElement("canvas"), { width: COLUMNS, height: ROWS });
        context = canvas.getContext("2d")!;
      }
      // The columns that have been finished since.
      for (let next = Math.max(drawn + 1, column - COLUMNS + 1, first); next < column; next += 1) {
        colour(next % COLUMNS, ink);
        drawn = next;
      }
      const wide = width / (to - from);
      const start = Math.max(Math.ceil(from), first, column - COLUMNS + 1);
      const end = Math.min(Math.floor(to), column - 1);
      if (end < start) return;
      target.save();
      target.beginPath();
      target.rect(x, y, width, height);
      target.clip();
      target.imageSmoothingEnabled = false;
      // It turns both ways, so it's at most two pieces along and two up.
      const tall = Math.ceil(height / row) + 1;
      for (let one = start; one <= end;) {
        const place = one % COLUMNS;
        const many = Math.min(end - one + 1, COLUMNS - place);
        // The upper edge is inside the row of `top`, which is counted from the top of the picture.
        for (let level = Math.floor(top), left = tall; left > 0;) {
          const line = ROWS - 1 - (((level % ROWS) + ROWS) % ROWS);
          const lines = Math.min(left, ROWS - line);
          target.drawImage(canvas, place, line, many, lines, x + (one - from) * wide, y + (top - level) * row, many * wide, lines * row);
          level -= lines;
          left -= lines;
        }
        one += many;
      }
      target.restore();
    },
  };
}
/** How long a column is at each speed: a hand's breadth is always the last few minutes of somebody's own time. */
export const cellFor = (speed: number) => Math.min(60, speed <= 1 ? 1 : speed <= 5 ? 2 : speed <= 20 ? 5 : speed <= 60 ? 10 : 30);

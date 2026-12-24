/*
 * What people draw on a price: lines, channels, rectangles, levels. Each is a
 * few points, a moment and a price apiece, so it holds whatever the chart does.
 * Here is what follows from the points, in the page's pixels and without a
 * page: which lines there are, what a hand is on, and where a point goes.
 */

export type DrawingKind = "line" | "ray" | "level" | "moment" | "channel" | "box" | "fib" | "text";
/** A place on a chart that stays where it is: a moment and a price. */
export type PricePoint = { at: number; price: number };
export type Drawing = {
  id: string;
  kind: DrawingKind;
  /** Two of them, but for a level, a moment and a text, which have one, and a channel, whose third says how wide it is. */
  points: PricePoint[];
  /** Which of the eight kinds of colour, from 0. */
  color?: number;
  /** How thick: 1, 2 or 3. */
  width?: number;
  dash?: boolean;
  text?: string;
  /** It can be chosen and not moved. */
  locked?: boolean;
};

export type Place = { x: number; y: number };
export type Size = { width: number; height: number };
type Stroke = readonly [x0: number, y0: number, x1: number, y1: number];

/** How many points each takes. */
export const pointsOf: Record<DrawingKind, number> = { line: 2, ray: 2, level: 1, moment: 1, channel: 3, box: 2, fib: 2, text: 1 };

/** The heights of a retracement: how much of the way back it is, from where the move ended to where it began. */
export const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
export const fibOf = ([begins, ends]: readonly PricePoint[]): { share: number; price: number }[] => FIB.map((share) => ({ share, price: ends.price + (begins.price - ends.price) * share }));

/** How far the second side of a channel is from the first, straight down. */
const apart = ([one, other, third]: readonly Place[]) => third.y - (other.x === one.x ? one.y : one.y + ((third.x - one.x) / (other.x - one.x)) * (other.y - one.y));

/** From one place through another, and on past the edge. */
function onward(one: Place, other: Place, { width, height }: Size): Stroke {
  const [dx, dy] = [other.x - one.x, other.y - one.y];
  if (!dx && !dy) return [one.x, one.y, one.x, one.y];
  const far = (Math.max(Math.abs(one.x), Math.abs(one.x - width)) + Math.max(Math.abs(one.y), Math.abs(one.y - height)) + 20) / Math.hypot(dx, dy);
  const times = Math.max(1, far);
  return [one.x, one.y, one.x + dx * times, one.y + dy * times];
}

/** The lines a drawing is made of. `heights` are those of a retracement, which only a price scale knows. */
export function strokesOf(kind: DrawingKind, places: readonly Place[], size: Size, heights: readonly number[] = []): Stroke[] {
  const [one, other = one] = places;
  if (kind === "level") return [[0, one.y, size.width, one.y]];
  if (kind === "moment") return [[one.x, 0, one.x, size.height]];
  if (kind === "ray") return [onward(one, other, size)];
  if (kind === "channel") {
    const by = places.length > 2 ? apart(places) : 0;
    return [[one.x, one.y, other.x, other.y], [one.x, one.y + by, other.x, other.y + by]];
  }
  if (kind === "box") return [[one.x, one.y, other.x, one.y], [other.x, one.y, other.x, other.y], [other.x, other.y, one.x, other.y], [one.x, other.y, one.x, one.y]];
  if (kind === "fib") return heights.map((y) => [Math.min(one.x, other.x), y, Math.max(one.x, other.x), y]);
  return kind === "text" ? [] : [[one.x, one.y, other.x, other.y]];
}

const farFrom = ([x0, y0, x1, y1]: Stroke, { x, y }: Place) => {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const long = dx * dx + dy * dy;
  const share = long ? Math.min(1, Math.max(0, ((x - x0) * dx + (y - y0) * dy) / long)) : 0;
  return Math.hypot(x - x0 - share * dx, y - y0 - share * dy);
};
/** Inside something with a filling is near it, but its own lines and those of others are nearer. */
const INSIDE = 5;

/** How far a hand is from a drawing. `box` is where a text's words are. */
export function awayFrom(kind: DrawingKind, places: readonly Place[], size: Size, spot: Place, heights: readonly number[] = [], box?: { x: number; y: number; width: number; height: number }): number {
  if (kind === "text") {
    if (!box) return Number.POSITIVE_INFINITY;
    return Math.hypot(Math.max(box.x - spot.x, 0, spot.x - box.x - box.width), Math.max(box.y - spot.y, 0, spot.y - box.y - box.height));
  }
  const strokes = strokesOf(kind, places, size, heights);
  let away = Math.min(...strokes.map((stroke) => farFrom(stroke, spot)));
  const [one, other] = places;
  if (kind === "box" || kind === "fib") {
    const inside = (a: number, b: number, at: number) => at >= Math.min(a, b) && at <= Math.max(a, b);
    if (inside(one.x, other.x, spot.x) && inside(one.y, other.y, spot.y)) away = Math.min(away, INSIDE);
  } else if (kind === "channel" && places.length > 2 && spot.x >= Math.min(one.x, other.x) && spot.x <= Math.max(one.x, other.x) && one.x !== other.x) {
    const down = spot.y - (one.y + ((spot.x - one.x) / (other.x - one.x)) * (other.y - one.y));
    const by = apart(places);
    if (down * by >= 0 && Math.abs(down) <= Math.abs(by)) away = Math.min(away, INSIDE);
  }
  return away;
}

/** Where it can be taken hold of. A rectangle has its other two corners as well, and a channel's third is on its far side. */
export function handlesOf(kind: DrawingKind, places: readonly Place[], size: Size): Place[] {
  const [one, other] = places;
  if (kind === "level") return [{ x: size.width / 2, y: one.y }];
  if (kind === "moment") return [{ x: one.x, y: size.height / 2 }];
  if (kind === "text") return [];
  if (kind === "box") return [one, other, { x: one.x, y: other.y }, { x: other.x, y: one.y }];
  if (kind === "channel" && places.length > 2) return [one, other, { x: (one.x + other.x) / 2, y: (one.y + other.y) / 2 + apart(places) }];
  return [...places];
}

/** The points once one of the handles is somewhere else. */
export function bent(kind: DrawingKind, points: readonly PricePoint[], handle: number, to: PricePoint): PricePoint[] {
  const next = points.map((point) => ({ ...point }));
  if (kind === "level") next[0].price = to.price;
  else if (kind === "moment") next[0].at = to.at;
  else if (kind === "box" && handle > 1) {
    next[handle === 2 ? 0 : 1].at = to.at;
    next[handle === 2 ? 1 : 0].price = to.price;
  } else next[handle] = { ...to };
  return next;
}

/** With Shift held a line goes straight across, straight up, or half way between. */
export function straight(from: Place, to: Place): Place {
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  const turn = Math.PI / 4;
  const angle = Math.round(Math.atan2(dy, dx) / turn) * turn;
  const long = dx * Math.cos(angle) + dy * Math.sin(angle);
  return { x: from.x + long * Math.cos(angle), y: from.y + long * Math.sin(angle) };
}

/** What was before each change, and what was after it. */
export function createHistory<T>(most = 200) {
  const [before, after]: [T[], T[]] = [[], []];
  return {
    get undo() { return before.length > 0; },
    get redo() { return after.length > 0; },
    /** Something is about to be different from this. */
    keep(now: T) {
      before.push(now);
      if (before.length > most) before.shift();
      after.length = 0;
    },
    back(now: T): T {
      if (!before.length) return now;
      after.push(now);
      return before.pop()!;
    },
    again(now: T): T {
      if (!after.length) return now;
      before.push(now);
      return after.pop()!;
    },
  };
}

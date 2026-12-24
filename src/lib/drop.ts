/** A box with round corners, in pixels. Its radius is at most half its shorter side. */
export type Body = { x: number; y: number; w: number; h: number; r: number };
type Point = [x: number, y: number];
/** The two circles that press the neck between two bodies in from above and below, and their radius. */
type Neck = { up: Point; down: Point; f: number };

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

/** How far a point is outside a body, and which way is straight out from there. */
function away({ x, y, w, h, r }: Body, px: number, py: number): { far: number; out: Point } {
  const [cx, cy] = [px - x - w / 2, py - y - h / 2];
  const [dx, dy] = [Math.abs(cx) - w / 2 + r, Math.abs(cy) - h / 2 + r];
  const [sx, sy] = [cx < 0 ? -1 : 1, cy < 0 ? -1 : 1];
  const long = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  if (dx > 0 || dy > 0) return { far: long - r, out: [(sx * Math.max(dx, 0)) / long, (sy * Math.max(dy, 0)) / long] };
  return { far: Math.max(dx, dy) - r, out: dx > dy ? [sx, 0] : [0, sy] };
}

/**
 * Two bodies run together as liquid does: a circle of radius `f` rolled round
 * the outside of both can't get into the gap between them, and what it can't
 * reach is filled. Null when they're too far apart for that, or one is inside
 * the other. `b` is as tall as it's round, a drop or a pill.
 */
function neckOf(a: Body, b: Body, f: number): Neck | null {
  const [x, y, reach] = [b.x + b.r, b.y + b.r, b.r + f];
  const toward = Math.atan2(clamp(y, a.y + a.r, a.y + a.h - a.r) - y, clamp(x, a.x + a.r, a.x + a.w - a.r) - x || -1e-6);
  const at = (turn: number): Point => [x + reach * Math.cos(toward + turn), y + reach * Math.sin(toward + turn)];
  const free = (turn: number) => away(a, ...at(turn)).far > f;
  if (free(0) || !free(Math.PI)) return null;
  const roll = (way: 1 | -1) => {
    let [low, high] = [0, Math.PI];
    for (let step = 0; step < 22; step++) {
      const middle = (low + high) / 2;
      if (free(way * middle)) high = middle;
      else low = middle;
    }
    return at(way * high);
  };
  const neck = { up: roll(1), down: roll(-1), f };
  return Math.hypot(neck.up[0] - neck.down[0], neck.up[1] - neck.down[1]) / 2 > f ? neck : null;
}

/** Half the neck's thickness at its thinnest. 0 when there's none. */
export function neckBetween(a: Body, b: Body, f: number): number {
  const neck = neckOf(a, b, f);
  return neck ? Math.hypot(neck.up[0] - neck.down[0], neck.up[1] - neck.down[1]) / 2 - f : 0;
}

/** Whether all of the second is inside the first. */
export const holds = (a: Body, b: Body) => away(a, b.x + b.w - b.r, b.y + b.r).far <= -b.r + 0.05 && away(a, b.x + b.r, b.y + b.r).far <= -b.r + 0.05;

export type Drops = {
  a: Body;
  b?: Body | null;
  /** How round the neck between them is. 0 when they've come apart. */
  neck?: number;
  /** What's left of the neck on each, once it has broken. */
  tail?: number;
  /** The way the second one is: 1 to the right, -1 to the left of the first, in a mirror as wide as this. */
  mirror?: number;
};

/**
 * One line round both, as an SVG path of nothing but lines and arcs. `inset`
 * draws it that far inside, exactly parallel, neck and all: what's between two
 * of them is an edge of the same width everywhere.
 */
export function outline({ a, b, neck: f = 0, tail = 0, mirror }: Drops, inset = 0): string {
  const flip = mirror !== undefined;
  const at = ([x, y]: Point) => `${(flip ? mirror - x : x).toFixed(2)} ${y.toFixed(2)}`;
  const arc = (r: number, to: Point, clockwise = true) => `A${Math.max(0, r).toFixed(2)} ${Math.max(0, r).toFixed(2)} 0 0 ${clockwise !== flip ? 1 : 0} ${at(to)}`;

  /** Round a body with the clock, from one of its points to another. The way round is counted in eighths: a side, a corner, a side… from its top left. */
  const round = (body: Body, from?: Point, to?: Point) => {
    const r = Math.max(0, body.r - inset);
    const [left, top, right, bottom] = [body.x + inset, body.y + inset, body.x + body.w - inset, body.y + body.h - inset];
    const stops: Point[] = [[left + r, top], [right - r, top], [right, top + r], [right, bottom - r], [right - r, bottom], [left + r, bottom], [left, bottom - r], [left, top + r]];
    const placeOf = ([x, y]: Point) => {
      const [nx, ny] = away(body, x, y).out;
      const share = (part: number, whole: number) => (whole > 0.01 ? clamp(part / whole, 0, 0.999) : 0);
      const turned = (along: number, across: number) => Math.min(0.999, Math.atan2(along, across) / (Math.PI / 2));
      if (Math.abs(nx) < 1e-3) return ny < 0 ? share(x - left - r, right - left - 2 * r) : 4 + share(right - r - x, right - left - 2 * r);
      if (Math.abs(ny) < 1e-3) return nx > 0 ? 2 + share(y - top - r, bottom - top - 2 * r) : 6 + share(bottom - r - y, bottom - top - 2 * r);
      if (nx > 0) return ny < 0 ? 1 + turned(nx, -ny) : 3 + turned(ny, nx);
      return ny > 0 ? 5 + turned(-nx, ny) : 7 + turned(-ny, -nx);
    };
    const start = from ? placeOf(from) : 0;
    let end = to ? placeOf(to) : 8;
    if (end <= start) end += 8;
    let line = "";
    for (let stop = Math.floor(start) + 1; stop < end; stop++) line += stop % 2 ? `L${at(stops[stop % 8])}` : arc(r, stops[stop % 8]);
    return line + (!to || Math.floor(end) % 2 ? arc(r, to ?? stops[0]) : `L${at(to)}`);
  };
  const whole = (body: Body) => `M${at([body.x + body.r, body.y + inset])}${round(body)}Z`;

  if (!b || b.w <= inset * 2 || holds(a, b)) return whole(a);
  /** Where a circle of the neck touches a body. */
  const touch = (body: Body, [x, y]: Point, r: number): Point => {
    const { out } = away(body, x, y);
    return [x - out[0] * r, y - out[1] * r];
  };
  const drop: Body = { ...b, w: b.r * 2 };
  const joined = f > 0 ? neckOf(a, drop, f) : null;
  /** A body with a point on it, where the neck was or where it's thinner than the edge. */
  const pointed = (body: Body, touched: Body, { up, down, f }: Neck, way: 1 | -1) => {
    const r = f + inset;
    const apart = Math.hypot(up[0] - down[0], up[1] - down[1]) / 2;
    const tip: Point = [(up[0] + down[0]) / 2 - way * Math.sqrt(Math.max(0, r * r - apart * apart)), (up[1] + down[1]) / 2];
    const [first, last] = way > 0 ? [touch(touched, down, r), touch(touched, up, r)] : [touch(touched, up, r), touch(touched, down, r)];
    return `M${at(first)}${round(body, first, last)}${arc(r, tip, false)}${arc(r, first, false)}Z`;
  };

  if (joined) {
    const r = f + inset;
    if (neckBetween(a, drop, f) > inset + 0.05) {
      const [one, two, three, four] = [touch(a, joined.down, r), touch(a, joined.up, r), touch(drop, joined.up, r), touch(drop, joined.down, r)];
      return `M${at(one)}${round(a, one, two)}${arc(r, three, false)}${round(b, three, four)}${arc(r, one, false)}Z`;
    }
    return pointed(a, a, joined, 1) + pointed(b, drop, joined, -1);
  }
  // With square corners there's no neck: side by side they're one box, and then two.
  if (b.x < a.x + a.w) return whole({ ...a, w: Math.max(a.w, b.x + b.w - a.x) });
  if (tail > 0.05 && a.h - a.r * 2 < 0.5) {
    const [y, from, to] = [b.y + b.r, a.x + a.w - a.r + Math.sqrt(a.r * a.r + 2 * a.r * tail), b.x + b.r - Math.sqrt(b.r * b.r + 2 * b.r * tail)];
    return pointed(a, a, { up: [from, y - tail], down: [from, y + tail], f: tail }, 1) + pointed(b, drop, { up: [to, y - tail], down: [to, y + tail], f: tail }, -1);
  }
  return whole(a) + whole(b);
}

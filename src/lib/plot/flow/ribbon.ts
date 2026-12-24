/*
 * The shape of a band. It leaves straight, bends once, and arrives straight:
 * two arcs of a circle, and a piece of a line between them where it's steep.
 * What's beside an arc at the same distance is another arc, so a band is
 * exactly as wide all along, and so is any part of one. A band that's wider than
 * there's room to turn can't be that: it goes over into one smooth line instead,
 * as high everywhere as where it left.
 *
 * All of it is in the flow's own directions: `x` along it, `y` across. Whoever
 * draws turns the paper.
 */

/** One bend from (x0, y0) to (x1, y1). `lean` says how much of a band's width is measured square to it: less than 1 only where it's wider than there's room to turn. */
export type Bend = { x0: number; y0: number; x1: number; y1: number; /** Radius of its middle, or 0 when it's straight. */ round: number; /** How steep it gets. */ angle: number; way: 1 | -1; lean: number; /** For one that has no room to turn: how much of a smooth line it is by now, and how steep that is at either end. */ soft?: { much: number; from: number; to: number } };

const STEEP = (78 * Math.PI) / 180;
const FLAT = 0.2;
/** Points along each half of a smooth line. */
const SMOOTH = 14;

export function bendOf(x0: number, y0: number, x1: number, y1: number, width: number): Bend {
  const [along, down] = [x1 - x0, Math.abs(y1 - y0)];
  const way = y1 < y0 ? -1 : 1;
  if (down < FLAT || along <= 0) return { x0, y0, x1, y1, round: 0, angle: 0, way, lean: 1 };
  const chord = Math.atan2(down, along);
  const roundAt = (angle: number) => (along * Math.sin(angle) - down * Math.cos(angle)) / (2 * (1 - Math.cos(angle)));
  // Without a straight piece the arcs are as wide as can be. When that would have it nearly fall over, it goes down a line instead.
  const widest = Math.min(2 * chord, Math.PI / 2);
  let angle = Math.min(widest, Math.max(STEEP, chord + (Math.PI / 2 - chord) * 0.45));
  let round = roundAt(angle);
  if (round < width / 2 + 2 && angle < widest) round = roundAt((angle = widest));
  return { x0, y0, x1, y1, round, angle, way, lean: width > 0 ? Math.max(0, Math.min(1, (round - 1) / (width / 2))) : 1 };
}

/** The bends of a band through where it leaves, every layer it passes and where it arrives. `bar` is how thick a layer is: a band goes straight past it, unless it has no room to. */
export function bendsOf(points: readonly (readonly [x: number, y: number])[], bar: number, width: number): Bend[] {
  const between = (index: number, start = bar, end = 0) => bendOf(points[index][0] + (index ? start : 0), points[index][1], points[index + 1][0] + end, points[index + 1][1], width);
  const bends = Array.from({ length: points.length - 1 }, (_, index) => between(index));
  if (bends.every(({ lean }) => lean === 1)) return bends;
  const much = bends.map(({ lean }) => Math.min(1, (1 - lean) * 2));
  // Two in a row that can't turn meet in the middle of the layer, and go through it as one line.
  const made = bends.map((bend, index) => (much[index] ? between(index, much[index - 1] ? bar / 2 : bar, index < bends.length - 1 && much[index + 1] ? bar / 2 : 0) : bend));
  const steep = made.map(({ x0, y0, x1, y1 }) => (y1 - y0) / (x1 - x0));
  const through = (index: number) => {
    const [one, other] = [steep[index - 1], steep[index]];
    return index && index < made.length && one * other > 0 ? ((2 * one * other) / (one + other)) * Math.min(much[index - 1], much[index]) : 0;
  };
  return made.map((bend, index) => (much[index] && bend.round ? { ...bend, soft: { much: much[index], from: through(index) / much[index], to: through(index + 1) / much[index] } } : bend));
}

/** How high the smooth line is, so far along. */
function smooth({ x0, y0, x1, y1, soft }: Bend, x: number): { y: number; slope: number } {
  const long = x1 - x0;
  const share = Math.max(0, Math.min(1, (x - x0) / long));
  const [a, b] = [soft!.from * long, soft!.to * long];
  const [rise, back] = [y1 - y0, 1 - share];
  return { y: y0 + share * share * (3 - 2 * share) * rise + share * back * back * a - share * share * back * b, slope: (6 * share * back * rise + back * (1 - 3 * share) * a + share * (3 * share - 2) * b) / long };
}

/** What a shape is drawn with: a Path2D, or the context itself. */
export type Pen = Pick<Path2D, "moveTo" | "lineTo" | "arc" | "closePath">;

/** Along one edge of it, `aside` from its middle: on, or back the way it came. */
function edge(pen: Pen, bend: Bend, aside: number, back: boolean) {
  const { x0, y0, x1, y1, round, angle, way, lean } = bend;
  if (!round) return back ? pen.lineTo(x0, y0 + aside) : pen.lineTo(x1, y1 + aside);
  const [near, far] = [Math.max(0, round - way * lean * aside), Math.max(0, round + way * lean * aside)];
  const shift = (1 - lean) * aside;
  // The first arc turns towards where it's going, the second back again.
  if (bend.soft) {
    // Between the two arcs and the smooth line, by how far it has gone over, so that one becomes the other while a hand moves it.
    const { much } = bend.soft;
    const steps = Array.from({ length: SMOOTH * 2 + 2 }, (_, step) => step);
    for (const step of back ? steps.reverse() : steps) {
      const second = step > SMOOTH;
      const turn = ((second ? SMOOTH * 2 + 1 - step : step) / SMOOTH) * angle;
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      const [middle, x, y] = second ? [x1 - round * sin, x1 - far * sin, y1 - way * round + shift + way * far * cos] : [x0 + round * sin, x0 + near * sin, y0 + way * round + shift - way * near * cos];
      pen.lineTo(x + (middle - x) * much, y + (smooth(bend, middle).y + aside - y) * much);
    }
    return;
  }
  const [from, to] = [-way * (Math.PI / 2), -way * (Math.PI / 2 - angle)];
  const first = [x0, y0 + way * round + shift, near] as const;
  const second = [x1, y1 - way * round + shift, far] as const;
  if (back) {
    pen.arc(...second, from + Math.PI, to + Math.PI, way < 0);
    pen.arc(...first, to, from, way > 0);
  } else {
    pen.arc(...first, from, to, way < 0);
    pen.arc(...second, to + Math.PI, from + Math.PI, way > 0);
  }
}

/** A band, or the part of it between two distances from its middle, as one closed shape. `bends` follow one another. */
export function ribbon(pen: Pen, bends: readonly Bend[], from: number, to: number) {
  const [first, last] = [bends[0], bends[bends.length - 1]];
  pen.moveTo(first.x0, first.y0 + from);
  for (const bend of bends) {
    pen.lineTo(bend.x0, bend.y0 + from);
    edge(pen, bend, from, false);
  }
  pen.lineTo(last.x1, last.y1 + to);
  for (let index = bends.length - 1; index >= 0; index -= 1) {
    pen.lineTo(bends[index].x1, bends[index].y1 + to);
    edge(pen, bends[index], to, true);
  }
  pen.closePath();
}

/** Where the middle of it is at a place along, and how steep it is there. */
export function middleAt(bend: Bend, x: number): { y: number; slope: number } {
  if (!bend.soft || x <= bend.x0 || x >= bend.x1) return turned(bend, x);
  const [one, other] = [turned(bend, x), smooth(bend, x)];
  const slope = Math.tan(one.slope) + (Math.abs(other.slope) - Math.tan(one.slope)) * bend.soft.much;
  return { y: one.y + (other.y - one.y) * bend.soft.much, slope: Math.atan(slope) };
}
function turned({ x0, y0, x1, y1, round, angle, way }: Bend, x: number): { y: number; slope: number } {
  if (!round) return { y: y0, slope: 0 };
  const turn = round * Math.sin(angle);
  const drop = round * (1 - Math.cos(angle));
  if (x <= x0) return { y: y0, slope: 0 };
  if (x >= x1) return { y: y1, slope: 0 };
  if (x < x0 + turn) {
    const sin = (x - x0) / round;
    return { y: y0 + way * round * (1 - Math.sqrt(1 - sin * sin)), slope: Math.asin(sin) };
  }
  if (x > x1 - turn) {
    const sin = (x1 - x) / round;
    return { y: y1 - way * round * (1 - Math.sqrt(1 - sin * sin)), slope: Math.asin(sin) };
  }
  return { y: y0 + way * (drop + (x - x0 - turn) * Math.tan(angle)), slope: angle };
}

/** A band that goes back: out, round the outside and in again from the other side, with corners that all turn the same way. */
export type Round = { x0: number; y0: number; /** Where it goes down, and where it comes up. */ right: number; left: number; lane: number; x1: number; y1: number; side: 1 | -1 };

/** The largest corner it can have everywhere. */
const cornerOf = ({ x0, y0, right, left, lane, x1, y1 }: Round) => Math.max(1, Math.min(right - x0, x1 - left, Math.abs(lane - y0) / 2, Math.abs(lane - y1) / 2, (right - left) / 2));

export function roundRibbon(pen: Pen, round: Round, from: number, to: number) {
  const { x0, y0, right, left, lane, x1, y1, side } = round;
  const corner = cornerOf(round);
  // Seen from above it's the same as from below, upside down.
  const line = (aside: number, back: boolean) => {
    const radius = Math.max(0, corner - side * aside);
    const quarter = Math.PI / 2;
    const corners = [
      [right - corner, y0 + side * corner, -quarter],
      [right - corner, lane - side * corner, 0],
      [left + corner, lane - side * corner, quarter],
      [left + corner, y1 + side * corner, quarter * 2],
    ] as const;
    if (!back) {
      for (const [x, y, start] of corners) pen.arc(x, y, radius, side * start, side * (start + quarter), side < 0);
      pen.lineTo(x1, y1 + aside);
    } else {
      pen.lineTo(x1, y1 + aside);
      for (const [x, y, start] of [...corners].reverse()) pen.arc(x, y, radius, side * (start + quarter), side * start, side > 0);
      pen.lineTo(x0, y0 + aside);
    }
  };
  pen.moveTo(x0, y0 + from);
  line(from, false);
  line(to, true);
  pen.closePath();
}

/** How far a point is from the middle of one, in pixels. */
export function awayFrom(round: Round, x: number, y: number): number {
  const { x0, y0, right, left, lane, x1, y1 } = round;
  const beside = (at: number, one: number, other: number) => Math.max(0, Math.min(one, other) - at, at - Math.max(one, other));
  return Math.min(
    Math.hypot(beside(x, x0, right), y - y0),
    Math.hypot(x - right, beside(y, y0, lane)),
    Math.hypot(beside(x, left, right), y - lane),
    Math.hypot(x - left, beside(y, y1, lane)),
    Math.hypot(beside(x, left, x1), y - y1),
  );
}

/** Points along the middle of one, evenly apart, and which way it's going there: for the marks that say it goes back. */
export function alongLane({ left, right, lane }: Round, apart: number): { x: number; y: number }[] {
  const room = right - left - 24;
  const count = Math.max(1, Math.floor(room / apart));
  return Array.from({ length: count }, (_, index) => ({ x: left + 12 + ((index + 0.5) * room) / count, y: lane }));
}

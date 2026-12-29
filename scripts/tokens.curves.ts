/*
 * A curve in CSS as the nearest thing somewhere else has: a spring with a mass,
 * a stiffness and a damping, for React Native and for Figma, or four figures of
 * a cubic-bezier for whatever knows nothing else.
 */
export type Point = [share: number, value: number];
export type Bezier = [number, number, number, number];

/** Where the curve is at any moment, going straight from one point to the next. */
function between(points: Point[], at: number): number {
  const next = points.findIndex(([share]) => share >= at);
  if (next <= 0) return points[Math.max(0, next)][1];
  const [[from, low], [to, high]] = [points[next - 1], points[next]];
  return low + ((high - low) * (at - from)) / (to - from || 1);
}

/** Where a spring let go at rest is, for how damped it is and how many radians it turns in the whole time. */
export function springAt(ratio: number, turns: number, at: number): number {
  const time = turns * at;
  if (Math.abs(ratio - 1) < 1e-4) return 1 - (1 + time) * Math.exp(-time);
  if (ratio < 1) {
    const slower = Math.sqrt(1 - ratio * ratio);
    return 1 - Math.exp(-ratio * time) * (Math.cos(slower * time) + (ratio / slower) * Math.sin(slower * time));
  }
  const root = Math.sqrt(ratio * ratio - 1);
  const [one, other] = [-ratio + root, -ratio - root];
  return 1 + (other * Math.exp(one * time) - one * Math.exp(other * time)) / (one - other);
}

export function bezierAt([x1, y1, x2, y2]: Bezier, at: number): number {
  const along = (one: number, two: number, t: number) => 3 * (1 - t) ** 2 * t * one + 3 * (1 - t) * t * t * two + t ** 3;
  let [low, high] = [0, 1];
  for (let turn = 0; turn < 40; turn++) {
    const middle = (low + high) / 2;
    if (along(x1, x2, middle) < at) low = middle;
    else high = middle;
  }
  return along(y1, y2, (low + high) / 2);
}

const moments = Array.from({ length: 201 }, (_, index) => index / 200);

/** Tries a step each way in every figure, and smaller ones once none is better. The same start always ends in the same place. */
function nearest(start: number[], limits: [number, number][], off: (figures: number[]) => number): number[] {
  let best = start;
  let least = off(best);
  for (let step = 0.25; step > 1e-5; ) {
    let better = false;
    for (let index = 0; index < best.length; index++)
      for (const way of [1, -1]) {
        const [low, high] = limits[index];
        const tried = best.with(index, Math.min(high, Math.max(low, best[index] + way * step * (high - low) * 0.25)));
        const miss = off(tried);
        if (miss < least - 1e-12) [best, least, better] = [tried, miss, true];
      }
    if (!better) step /= 2;
  }
  return best;
}

/** How far a curve is from this one at each of those moments. */
function gaps(points: Point[]) {
  const there = moments.map((at) => between(points, at));
  return (curve: (at: number) => number) => moments.map((at, index) => curve(at) - there[index]);
}
const squares = (all: number[]) => all.reduce((sum, each) => sum + each * each, 0);
const round = (value: number, places: number) => Number(value.toFixed(places)) || 0;

/** How damped it is, 1 or more never goes past, and how many radians it turns in the time it's given. `off` is the furthest the two are ever apart. */
export function nearestSpring(points: Point[]): { ratio: number; turns: number; off: number } {
  const apart = gaps(points);
  const [ratio, turns] = nearest([1, 8], [[0.2, 2], [2, 30]], ([one, other]) => squares(apart((at) => springAt(one, other, at)))).map((each) => round(each, 3));
  return { ratio, turns, off: round(Math.max(...apart((at) => springAt(ratio, turns, at)).map(Math.abs)), 3) };
}

export function nearestBezier(points: Point[]): { bezier: Bezier; off: number } {
  const apart = gaps(points);
  const starts = [[0.2, 0.6, 0.3, 1], [0.3, 0.2, 0.3, 1], [0.3, 1, 0.4, 1.1]];
  const limits: [number, number][] = [[0, 1], [-1, 2.5], [0, 1], [-1, 2.5]];
  const miss = (figures: number[]) => squares(apart((at) => bezierAt(figures as Bezier, at)));
  const all = starts.map((start) => nearest(start, limits, miss)).sort((one, other) => miss(one) - miss(other));
  const bezier = all[0].map((each) => round(each, 3)) as Bezier;
  return { bezier, off: round(Math.max(...apart((at) => bezierAt(bezier, at)).map(Math.abs)), 3) };
}

/** The spring of a curve, given how long it takes: what an animation library asks for. */
export function springOf({ ratio, turns }: { ratio: number; turns: number }, ms: number) {
  const speed = turns / (ms / 1000);
  return { mass: 1, stiffness: round(speed * speed, 1), damping: round(2 * ratio * speed, 2) };
}

/*
 * Stretches of time in lanes, thousands of them in a few hundred pixels. Each
 * pixel is told how much of what's there is covered, by every kind: so all the
 * lanes are always in view, and what they do together can be seen.
 */

/** A row for each stretch: whose lane it's in, from when to when, and of which kind. Where it ends when it begins it's a moment. */
export type SpanColumns = { lane: ArrayLike<number>; from: ArrayLike<number>; to: ArrayLike<number>; kind?: ArrayLike<number> };

export type Lanes = {
  readonly count: number;
  /** The stretches of a lane, in the order they begin: `of[starts[lane]]` to `of[starts[lane + 1] - 1]`. */
  readonly starts: Uint32Array;
  readonly of: Uint32Array;
  /** The first moment and the last. */
  readonly range: readonly [from: number, to: number];
};

export function lanesOf({ lane, from, to }: SpanColumns, count = 0): Lanes {
  let most = count;
  for (let span = 0; span < lane.length; span += 1) most = Math.max(most, lane[span] + 1);
  const starts = new Uint32Array(most + 1);
  let [first, last] = [Infinity, -Infinity];
  const known = (span: number) => from[span] === from[span] && to[span] === to[span];
  for (let span = 0; span < lane.length; span += 1) {
    if (!known(span)) continue;
    starts[lane[span] + 1] += 1;
    first = Math.min(first, from[span]);
    last = Math.max(last, to[span]);
  }
  for (let at = 0; at < most; at += 1) starts[at + 1] += starts[at];
  const of = new Uint32Array(starts[most]);
  const next = starts.slice();
  for (let span = 0; span < lane.length; span += 1) if (known(span)) of[next[lane[span]]++] = span;
  for (let at = 0; at < most; at += 1) if (starts[at + 1] - starts[at] > 1) of.subarray(starts[at], starts[at + 1]).sort((one, other) => from[one] - from[other] || to[other] - to[one]);
  return { count: most, starts, of, range: first <= last ? [first, last] : [0, 1] };
}

/** Lanes sorted by a figure each has, the least first. Those that have none are last, and of two that are the same the earlier one is first. */
export function sortedLanes(count: number, by?: ArrayLike<number> | null): Uint32Array {
  const order = Uint32Array.from({ length: count }, (_, lane) => lane);
  if (!by) return order;
  const figure = (lane: number) => (by[lane] === by[lane] ? by[lane] : Infinity);
  return order.sort((one, other) => {
    const [a, b] = [figure(one), figure(other)];
    return a === b ? one - other : a - b;
  });
}

export type Cover = { readonly wide: number; readonly tall: number; readonly kinds: number; /** Row by row, and in each every kind of a pixel after another: from 0 to 1. */ readonly share: Float32Array };
/**
 * How much each pixel is covered. A stretch covers a part of its first pixel and
 * of its last, and the most of the lanes there are in a row is all of it. A
 * moment is as wide as it takes to be seen.
 */
export function coverOf(spans: SpanColumns, lanes: Lanes, order: ArrayLike<number>, x: (time: number) => number, wide: number, tall: number, kinds: number, least = 1.25): Cover {
  const share = new Float32Array(wide * tall * kinds);
  const many = order.length;
  if (!many || wide < 1 || tall < 1) return { wide, tall, kinds, share };
  // Written down as where it goes up and where it goes down, and added up along the row once.
  const steps = new Float32Array((wide + 2) * kinds);
  for (let row = 0; row < tall; row += 1) {
    const first = Math.floor((row * many) / tall);
    const last = Math.max(first + 1, Math.floor(((row + 1) * many) / tall));
    let any = false;
    for (let at = first; at < last; at += 1) {
      const lane = order[at];
      for (let index = lanes.starts[lane]; index < lanes.starts[lane + 1]; index += 1) {
        const span = lanes.of[index];
        let [from, to] = [x(spans.from[span]), x(spans.to[span])];
        if (to < from) [from, to] = [to, from];
        if (to - from < least) [from, to] = [(from + to - least) / 2, (from + to + least) / 2];
        if (to <= 0 || from >= wide) continue;
        any = true;
        const kind = spans.kind ? spans.kind[span] : 0;
        if (kind >= kinds) continue;
        // Written out, up and then down: for thousands of them in every frame of a hand going closer, a loop over the two costs twice as much.
        from = Math.max(0, from);
        to = Math.min(wide, to);
        const [up, down] = [Math.floor(from), Math.floor(to)];
        steps[up * kinds + kind] += up + 1 - from;
        steps[(up + 1) * kinds + kind] += from - up;
        steps[down * kinds + kind] -= down + 1 - to;
        steps[(down + 1) * kinds + kind] -= to - down;
      }
    }
    if (!any) continue;
    const per = 1 / (last - first);
    for (let kind = 0; kind < kinds; kind += 1) {
      let now = 0;
      for (let pixel = 0; pixel < wide; pixel += 1) {
        now += steps[pixel * kinds + kind];
        share[(row * wide + pixel) * kinds + kind] = Math.max(0, Math.min(1, now * per));
      }
    }
    steps.fill(0);
  }
  return { wide, tall, kinds, share };
}

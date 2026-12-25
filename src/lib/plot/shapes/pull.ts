import type { Ties } from "./ties.js";

/*
 * Where the things of a web stand: all push each other away, and what's tied
 * pulls together. It's worked out in small pieces, so a page goes on answering,
 * it begins from the same places every time, so the same web is the same
 * picture, and it comes to an end. After that nothing moves.
 */

export type Pull = {
  /** x, y, x, y. */
  readonly places: Float64Array;
  /** There's more to do. */
  readonly busy: boolean;
  /** Goes on for so many milliseconds. True while there's more to do. */
  work: (budget: number) => boolean;
};

/** How often everybody is moved. Later ones move less, and the last hardly at all. */
const ROUNDS = 320;
/** From this many on, those that are far away push as one. */
const CROWD = 260;
/** How far, for how wide a square of them is. */
const FAR = 0.9;

/** Squares in squares, each with how many are in it and where their middle is. The lists are the same ones every round: they're all it needs, and it's asked for hundreds. */
function squares(places: Float64Array, many: number) {
  let [low, width] = [0, 1];
  // Four children, how many, and the sum of where they are.
  let kids = new Int32Array(many * 16);
  let sums = new Float64Array(many * 12);
  let used = 1;
  let ones = new Int32Array(many * 4);
  const grow = () => {
    if (used * 4 + 4 < kids.length) return;
    const more = new Int32Array(kids.length * 2);
    more.set(kids);
    kids = more;
    const wider = new Float64Array(sums.length * 2);
    wider.set(sums);
    sums = wider;
    const longer = new Int32Array(ones.length * 2).fill(-1);
    longer.set(ones);
    ones = longer;
  };
  const put = (node: number) => {
    const x = places[node * 2];
    const y = places[node * 2 + 1];
    let at = 0;
    let left = low;
    let top = low;
    let size = width;
    for (let deep = 0; ; deep += 1) {
      const count = sums[at * 3];
      const other = ones[at];
      sums[at * 3] += 1;
      sums[at * 3 + 1] += x;
      sums[at * 3 + 2] += y;
      if (!count) return void (ones[at] = node);
      // Two in the very same place would be cut in four for ever.
      if (deep > 24) return;
      const [across, down] = [left + size / 2, top + size / 2];
      if (other >= 0) {
        ones[at] = -1;
        grow();
        const kid = (kids[at * 4 + Number(places[other * 2] > across) + 2 * Number(places[other * 2 + 1] > down)] = used++);
        sums[kid * 3] = 1;
        sums[kid * 3 + 1] = places[other * 2];
        sums[kid * 3 + 2] = places[other * 2 + 1];
        ones[kid] = other;
      }
      const which = Number(x > across) + 2 * Number(y > down);
      grow();
      const next = (kids[at * 4 + which] ||= used++);
      left += which & 1 ? size / 2 : 0;
      top += which & 2 ? size / 2 : 0;
      size /= 2;
      at = next;
    }
  };
  return () => {
    let high = -Infinity;
    low = Infinity;
    for (let at = 0; at < many * 2; at += 1) {
      low = Math.min(low, places[at]);
      high = Math.max(high, places[at]);
    }
    width = high - low || 1;
    kids.fill(0, 0, used * 4);
    sums.fill(0, 0, used * 3);
    ones.fill(-1);
    used = 1;
    for (let node = 0; node < many; node += 1) put(node);
    return { width, kids, sums, ones };
  };
}

export function createPull({ nodes, from, to, weight, beside }: Ties, seed = 1): Pull {
  const many = nodes.length;
  const places = new Float64Array(many * 2);
  const push = new Float64Array(many * 2);
  // Round and round from the middle, the most joined first: a sunflower, so nobody begins on top of anybody.
  const order = nodes.map((_, index) => index).sort((one, other) => beside[other].length - beside[one].length || one - other);
  order.forEach((node, index) => {
    const [far, turn] = [Math.sqrt(index + 0.5), index * 2.399963 + seed];
    places[node * 2] = far * Math.cos(turn);
    places[node * 2 + 1] = far * Math.sin(turn);
  });
  const strongest = weight.reduce((most, each) => Math.max(most, each), 0) || 1;
  let round = 0;
  const tree = squares(places, many);
  const stack = new Int32Array(256);
  const sizes = new Float64Array(256);

  const pushAll = () => {
    if (many < CROWD) {
      for (let one = 0; one < many; one += 1)
        for (let other = one + 1; other < many; other += 1) {
          const [dx, dy] = [places[one * 2] - places[other * 2], places[one * 2 + 1] - places[other * 2 + 1]];
          const by = 1 / Math.max(0.01, dx * dx + dy * dy);
          push[one * 2] += dx * by;
          push[one * 2 + 1] += dy * by;
          push[other * 2] -= dx * by;
          push[other * 2 + 1] -= dy * by;
        }
      return;
    }
    const { width, kids, sums, ones } = tree();
    for (let node = 0; node < many; node += 1) {
      const [x, y] = [places[node * 2], places[node * 2 + 1]];
      let top = 0;
      stack[top] = 0;
      sizes[top++] = width;
      while (top) {
        top -= 1;
        const at = stack[top];
        const size = sizes[top];
        const count = sums[at * 3];
        if (!count || ones[at] === node) continue;
        const dx = x - sums[at * 3 + 1] / count;
        const dy = y - sums[at * 3 + 2] / count;
        const away = dx * dx + dy * dy;
        if (ones[at] >= 0 || size * size < away * FAR * FAR) {
          const by = count / Math.max(0.01, away);
          push[node * 2] += dx * by;
          push[node * 2 + 1] += dy * by;
          continue;
        }
        for (let kid = 0; kid < 4; kid += 1)
          if (kids[at * 4 + kid]) {
            stack[top] = kids[at * 4 + kid];
            sizes[top++] = size / 2;
          }
      }
    }
  };

  const turn = () => {
    push.fill(0);
    pushAll();
    for (let tie = 0; tie < from.length; tie += 1) {
      const [one, other] = [from[tie], to[tie]];
      const [dx, dy] = [places[one * 2] - places[other * 2], places[one * 2 + 1] - places[other * 2 + 1]];
      // Whoever has many ties is held by each of them less, or they'd all end up in one heap round it.
      const by = (Math.hypot(dx, dy) * (0.55 + 0.45 * Math.sqrt(weight[tie] / strongest))) / Math.sqrt(Math.min(beside[one].length, beside[other].length));
      push[one * 2] -= dx * by * 0.6;
      push[one * 2 + 1] -= dy * by * 0.6;
      push[other * 2] += dx * by * 0.6;
      push[other * 2 + 1] += dy * by * 0.6;
    }
    // As far as the heat allows, and it cools.
    const heat = Math.sqrt(many) * 0.12 * (1 - round / ROUNDS) ** 1.6 + 0.002;
    for (let node = 0; node < many; node += 1) {
      // Towards the middle, or what's tied to nobody would leave for good.
      const x = push[node * 2] - places[node * 2] * 0.045;
      const y = push[node * 2 + 1] - places[node * 2 + 1] * 0.045;
      const far = Math.hypot(x, y) || 1;
      const by = Math.min(far * 0.35, heat) / far;
      places[node * 2] += x * by;
      places[node * 2 + 1] += y * by;
    }
    round += 1;
    if (round === ROUNDS) lie();
  };
  /** Turned so that it's widest across, which is how a page is. */
  const lie = () => {
    let [mx, my, xx, yy, xy] = [0, 0, 0, 0, 0];
    for (let node = 0; node < many; node += 1) {
      mx += places[node * 2] / many;
      my += places[node * 2 + 1] / many;
    }
    for (let node = 0; node < many; node += 1) {
      const [x, y] = [places[node * 2] - mx, places[node * 2 + 1] - my];
      xx += x * x;
      yy += y * y;
      xy += x * y;
    }
    const angle = -Math.atan2(2 * xy, xx - yy) / 2;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    for (let node = 0; node < many; node += 1) {
      const [x, y] = [places[node * 2] - mx, places[node * 2 + 1] - my];
      places[node * 2] = x * cos - y * sin;
      places[node * 2 + 1] = x * sin + y * cos;
    }
  };

  return {
    places,
    get busy() { return round < ROUNDS && many > 1; },
    work(budget) {
      const end = performance.now() + budget;
      while (round < ROUNDS && many > 1) {
        turn();
        if (performance.now() >= end) break;
      }
      return this.busy;
    },
  };
}

/** Moves apart whatever lies on each other, as little as it takes. `radius` is in the same measure as the places. */
export function apart(places: Float64Array, radius: (node: number) => number, gap: number, turns = 40): Float64Array {
  const now = places.slice();
  const many = now.length / 2;
  const radii = Float64Array.from({ length: many }, (_, node) => radius(node));
  const reach = 2 * radii.reduce((most, each) => Math.max(most, each), 0) + gap || 1;
  /** Who's next in the same square, after the first one there. */
  const next = new Int32Array(many);
  for (let turn = 0, moved = true; moved && turn < turns; turn += 1) {
    moved = false;
    let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let node = 0; node < many; node += 1) {
      left = Math.min(left, now[node * 2]);
      right = Math.max(right, now[node * 2]);
      top = Math.min(top, now[node * 2 + 1]);
      bottom = Math.max(bottom, now[node * 2 + 1]);
    }
    const [edge, roof] = [Math.floor(left / reach), Math.floor(top / reach)];
    const down = Math.floor(bottom / reach) - roof + 1;
    const first = new Int32Array(down * (Math.floor(right / reach) - edge + 1) || 0).fill(-1);
    for (let node = many - 1; node >= 0; node -= 1) {
      const at = (Math.floor(now[node * 2] / reach) - edge) * down + Math.floor(now[node * 2 + 1] / reach) - roof;
      next[node] = first[at];
      first[at] = node;
    }
    for (let one = 0; one < many; one += 1)
      for (let i = -1; i <= 1; i += 1)
        for (let j = -1; j <= 1; j += 1) {
          // One that's pushed past an edge looks into squares that aren't there, or into some at the other end: whoever's in those is too far away to matter.
          const at = (Math.floor(now[one * 2] / reach) - edge + i) * down + Math.floor(now[one * 2 + 1] / reach) - roof + j;
          for (let other = at >= 0 && at < first.length ? first[at] : -1; other >= 0; other = next[other]) {
            if (other <= one) continue;
            const dx = now[other * 2] - now[one * 2];
            const dy = now[other * 2 + 1] - now[one * 2 + 1];
            const far = Math.hypot(dx, dy);
            const over = radii[one] + radii[other] + gap - far;
            if (over <= 1e-6) continue;
            const x = ((far ? dx / far : 1) * over) / 2;
            const y = ((far ? dy / far : 0) * over) / 2;
            now[one * 2] -= x;
            now[one * 2 + 1] -= y;
            now[other * 2] += x;
            now[other * 2 + 1] += y;
            moved = true;
          }
        }
  }
  return now;
}

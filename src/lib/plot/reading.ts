/** What part of a chart is being read, outside React and to be shared: charts given the same one point at the same place. */
export type Reading = {
  /** Where on the scale along the bottom, or null while nothing's read. */
  readonly at: number | null;
  /** A stretch that has been picked out, from where it was begun. It stays until it's let go. */
  readonly stretch: readonly [from: number, to: number] | null;
  /** The chart whose hand it is. The others only follow. */
  readonly by: object | null;
  /** Whether it's the keyboard that reads, which has it said aloud. */
  readonly keyed: boolean;
  read: (at: number | null, by?: object | null, keyed?: boolean) => void;
  pick: (stretch: readonly [from: number, to: number] | null, by?: object | null, keyed?: boolean) => void;
  subscribe: (listener: () => void) => () => void;
};

export function createReading(): Reading {
  let state: Pick<Reading, "at" | "stretch" | "by" | "keyed"> = { at: null, stretch: null, by: null, keyed: false };
  const listeners = new Set<() => void>();
  const set = (next: Partial<typeof state>) => {
    const all = { ...state, ...next };
    if (all.at === state.at && all.by === state.by && all.keyed === state.keyed && all.stretch?.[0] === state.stretch?.[0] && all.stretch?.[1] === state.stretch?.[1]) return;
    state = all;
    listeners.forEach((listener) => listener());
  };
  return {
    get at() { return state.at; },
    get stretch() { return state.stretch; },
    get by() { return state.by; },
    get keyed() { return state.keyed; },
    read: (at, by = null, keyed = false) => set({ at, by: at === null && !state.stretch ? null : by, keyed }),
    pick: (stretch, by = null, keyed = false) => set({ stretch, by, keyed }),
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export type Finder = {
  /** The point nearest to a place, by the eye: `kx` and `ky` are pixels for each one of the values. -1 when there's none within so many pixels. Those that aren't `seen` are passed over. */
  nearest: (x: number, y: number, kx: number, ky: number, within?: number, seen?: (index: number) => boolean) => number;
  /** The points between two places, in both directions. null when there are more than so many, which it knows before it has gone through them. */
  inside: (left: number, right: number, low: number, high: number, most: number, seen?: (index: number) => boolean) => number[] | null;
};
/**
 * Finds the nearest of a hundred thousand scattered points without asking them
 * all: they're sorted once into squares, and only the squares around are looked
 * through. For lines there's no need, a moment says which points there are.
 */
export function createFinder(xs: ArrayLike<number>, ys: ArrayLike<number>): Finder {
  const count = Math.min(xs.length, ys.length);
  let [left, right, low, high] = [Infinity, -Infinity, Infinity, -Infinity];
  for (let index = 0; index < count; index += 1) {
    const [x, y] = [xs[index], ys[index]];
    if (!(Number.isFinite(x) && Number.isFinite(y))) continue;
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < low) low = y;
    if (y > high) high = y;
  }
  // About four to a square.
  const side = Math.max(1, Math.min(512, Math.ceil(Math.sqrt(count / 4))));
  const [wide, tall] = [(right - left) / side || 1, (high - low) / side || 1];
  const column = (x: number) => Math.max(0, Math.min(side - 1, Math.floor((x - left) / wide)));
  const row = (y: number) => Math.max(0, Math.min(side - 1, Math.floor((y - low) / tall)));
  const starts = new Uint32Array(side * side + 1);
  const cells = new Int32Array(count).fill(-1);
  for (let index = 0; index < count; index += 1)
    if (Number.isFinite(xs[index]) && Number.isFinite(ys[index])) starts[(cells[index] = row(ys[index]) * side + column(xs[index])) + 1] += 1;
  for (let cell = 0; cell < side * side; cell += 1) starts[cell + 1] += starts[cell];
  const order = new Uint32Array(starts[side * side]);
  const next = starts.slice();
  for (let index = 0; index < count; index += 1) if (cells[index] >= 0) order[next[cells[index]]++] = index;
  return {
    nearest(x, y, kx, ky, within = 24, seen) {
      if (!order.length) return -1;
      let best = -1;
      let near = within * within;
      const [middle, level] = [column(x), row(y)];
      const [across, up] = [wide * Math.abs(kx), tall * Math.abs(ky)];
      // Ring by ring, until the next is further away than the best there is.
      for (let ring = 0; ring < side; ring += 1) {
        if (ring && (ring - 1) * Math.min(across, up) > Math.sqrt(near)) break;
        for (let j = level - ring; j <= level + ring; j += 1) {
          if (j < 0 || j >= side) continue;
          const edge = j === level - ring || j === level + ring;
          for (let i = middle - ring; i <= middle + ring; i += edge || !ring ? 1 : ring * 2) {
            if (i < 0 || i >= side) continue;
            for (let at = starts[j * side + i]; at < starts[j * side + i + 1]; at += 1) {
              const index = order[at];
              const away = ((xs[index] - x) * kx) ** 2 + ((ys[index] - y) * ky) ** 2;
              if ((away < near || (away === near && best < 0)) && (!seen || seen(index))) [near, best] = [away, index];
            }
          }
        }
      }
      return best;
    },
    inside(from, to, bottom, top, most, seen) {
      const found: number[] = [];
      if (!order.length || to < left || from > right || top < low || bottom > high) return found;
      const [first, last, under, over] = [column(from), column(to), row(bottom), row(top)];
      // Without those in the squares along the rim, which may be outside: there are at least so many.
      let sure = 0;
      for (let j = under + 1; j < over; j += 1) if (last > first + 1) sure += starts[j * side + last] - starts[j * side + first + 1];
      if (sure > most * (seen ? 40 : 1)) return null;
      for (let j = under; j <= over; j += 1)
        for (let at = starts[j * side + first]; at < starts[j * side + last + 1]; at += 1) {
          const index = order[at];
          if (!(xs[index] >= from && xs[index] <= to && ys[index] >= bottom && ys[index] <= top) || (seen && !seen(index))) continue;
          if (found.length === most) return null;
          found.push(index);
        }
      return found;
    },
  };
}

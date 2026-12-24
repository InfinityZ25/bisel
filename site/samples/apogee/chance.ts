/** Chance that can be had again: the same seed is the same day. */
export type Chance = { (): number; /** Somewhere between two. */ between: (low: number, high: number) => number; /** Whether something as likely as this happens. */ happens: (share: number) => boolean; of: <T>(all: readonly T[]) => T };

export function chance(seed: number): Chance {
  let at = seed >>> 0;
  const next = (() => {
    at = (at + 0x6d2b79f5) | 0;
    let mixed = Math.imul(at ^ (at >>> 15), 1 | at);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  }) as Chance;
  next.between = (low, high) => low + (high - low) * next();
  next.happens = (share) => next() < share;
  next.of = (all) => all[Math.floor(next() * all.length)];
  return next;
}

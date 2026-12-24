/* The one with a high score: a slab comes across, you let it go, and what sticks out is cut off. */

export type Slab = { x: number; width: number };
/** What was cut off, for as long as it falls. */
export type Offcut = Slab & { level: number; side: -1 | 1; age: number };
export type Tower = {
  slabs: Slab[];
  /** The one that's on its way: its middle, and which way it goes. */
  moving: Slab & { way: -1 | 1 };
  offcuts: Offcut[];
  /** How many in a row were dead straight. */
  straight: number;
  best: number;
  over: boolean;
};

/** All of it in shares of the width of the first one. */
export const REACH = 1.15;
/** This near is as good as straight: nobody's hand is better than a frame or two. */
const STRAIGHT = 0.035;
/** After so many in a row, each one more gives a little of the width back. */
const GIVES = 3;

export const speedAt = (level: number) => Math.min(2.7, 1.05 + level * 0.034);
export const scoreOf = (tower: Tower) => tower.slabs.length - 1;

export const raise = (): Tower => ({ slabs: [{ x: 0, width: 1 }], moving: { x: -REACH, width: 1, way: 1 }, offcuts: [], straight: 0, best: 0, over: false });

export function pass(tower: Tower, seconds: number): Tower {
  const offcuts = tower.offcuts.map((each) => ({ ...each, age: each.age + seconds })).filter((each) => each.age < 1.6);
  if (tower.over) return { ...tower, offcuts };
  let { x, way } = tower.moving;
  x += way * speedAt(scoreOf(tower)) * seconds;
  // Past the end it has already turned round, by as much as it went too far.
  if (Math.abs(x) > REACH) {
    x = Math.sign(x) * (2 * REACH - Math.abs(x));
    way = x > 0 ? -1 : 1;
  }
  return { ...tower, offcuts, moving: { ...tower.moving, x, way } };
}

export type Dropped = { tower: Tower; how: "straight" | "cut" | "missed"; /** How much of it was lost, from 0 to 1. */ lost: number };

export function drop(tower: Tower): Dropped {
  if (tower.over) return { tower, how: "missed", lost: 0 };
  const under = tower.slabs[tower.slabs.length - 1];
  const { x, width } = tower.moving;
  const off = x - under.x;
  const level = tower.slabs.length;
  const next = (slab: Slab, rest: Partial<Tower>): Tower => {
    const side = level % 2 ? 1 : -1;
    return { ...tower, slabs: [...tower.slabs, slab], moving: { x: side * REACH, width: slab.width, way: side === 1 ? -1 : 1 }, ...rest };
  };
  if (Math.abs(off) <= STRAIGHT) {
    const straight = tower.straight + 1;
    const wider = straight >= GIVES ? Math.min(1, under.width + 0.05) : under.width;
    return { tower: next({ x: under.x, width: wider }, { straight, best: Math.max(tower.best, straight) }), how: "straight", lost: 0 };
  }
  const left = width - Math.abs(off);
  const side = off > 0 ? 1 : -1;
  if (left <= 0.012) return { tower: { ...tower, over: true, offcuts: [...tower.offcuts, { x, width, level, side, age: 0 }] }, how: "missed", lost: 1 };
  const cut = { x: under.x + side * (under.width / 2 + Math.abs(off) / 2), width: Math.abs(off), level, side, age: 0 } as Offcut;
  return { tower: next({ x: under.x + off / 2, width: left }, { straight: 0, offcuts: [...tower.offcuts, cut] }), how: "cut", lost: Math.abs(off) / width };
}

/** Whether now is the moment to let go, for a machine that plays by itself: near enough not to lose much, and never so near that it looks like one. */
export function isRight({ slabs, moving, over }: Tower) {
  const under = slabs[slabs.length - 1];
  // Each one it's a little early or a little late with, and not always the same.
  const late = [0, -0.02, 0.004, 0.045, -0.024, 0.008][slabs.length % 6] * moving.way;
  return !over && (moving.x - under.x - late) * moving.way >= 0 && Math.abs(moving.x - under.x) < 0.12;
}

/** Where everything on a band goes while part of it is swollen. */
export type Swell = {
  /** Where a point of the band is now, given where it was at rest. */
  place: (at: number) => number;
  /** How many times its size what's at a point is now. */
  size: (at: number) => number;
  /** The point of the band at rest that's now under the hand. */
  under: number;
  /** By how much it's longer than its room, and which part of it is in there: 0 its beginning, 1 its end. */
  over: number;
  part: number;
};

type Band = {
  /** How long it is at rest, from 0. */
  length: number;
  /** Where the hand is along it, in the same pixels. */
  hand: number;
  /** How far from the hand things still swell. */
  reach: number;
  /** How many times its size what's right under the hand is, once it's there. */
  most: number;
  /** How far on the way there it is, from 0. A spring may take it a little past 1. */
  much?: number;
  /** Between these it may grow. When that isn't enough, what's far from the hand makes way. */
  room: [low: number, high: number];
  /** But never to less than this. After that it's longer than its room, and only part of it is in there. */
  least?: number;
  /** Which part, and how much that has to say. At 0 it stays where it was at rest. */
  pan?: [part: number, weight: number];
};

/** The bump of a raised cosine, from its middle to there: smooth at its top and where it ends, so nothing starts to move with a jolt. */
const bump = (at: number, reach: number) => {
  const near = Math.max(-reach, Math.min(reach, at));
  return near / 2 + (reach / (2 * Math.PI)) * Math.sin((Math.PI * near) / reach);
};
const between = (low: number, at: number, high: number) => Math.max(low, Math.min(at, high));

/**
 * A row of things as a rubber band that's thicker under the hand. The point
 * under the hand doesn't move, whatever swells round it, so what you point at
 * is what you get. Every other place is the sum of the sizes on the way there:
 * neighbours never overlap or part, and while the hand is far from both ends,
 * the ends don't move at all.
 */
export function swell({ length, hand, reach, most, much = 1, room: [low, high], least = 0.6, pan: [part, weight] = [0, 0] }: Band): Swell {
  const room = high - low;
  const top = 1 + (most - 1) * much;
  const layOut = (under: number) => {
    const swollen = bump(length - under, reach) + bump(under, reach);
    const others = Math.max(1, length - swollen);
    const fits = (room - most * swollen) / others;
    let small = 1 + (between(least, fits, 1) - 1) * Math.min(1, much);
    // A spring that goes too far doesn't take the ends along.
    if (much > 1 && fits > least) small = Math.min(small, (room - top * swollen) / others);
    /** From what's under the hand to there. */
    const along = (away: number) => small * away + (top - small) * bump(away, reach);
    const total = along(length - under) + along(under);
    const over = total - room;
    // It grows out of the point under the hand, unless that would take an end past its room.
    let start = between(Math.min(low, high - total), under - along(under), Math.max(low, high - total));
    if (over > 0) start += (low - over * part - start) * weight;
    return { along, small, start, hand: start + along(under), over: Math.max(0, over), part: over > 0.01 ? (low - start) / over : 0 };
  };
  let under = between(0, hand, length);
  let laid = layOut(under);
  if (Math.abs(laid.hand - under) > 0.01) {
    // Held in by its room, the band slides under the hand. Which point of it is there? The further along, the further it is, so halving finds it.
    let [from, to] = [0, length];
    for (let step = 0; step < 18; step++) {
      under = (from + to) / 2;
      laid = layOut(under);
      if (laid.hand < hand) from = under;
      else to = under;
    }
  }
  const { along, small, start } = laid;
  const origin = start + along(under);
  return {
    place: (at) => origin + along(at - under),
    size: (at) => small + (top - small) * (Math.abs(at - under) >= reach ? 0 : (1 + Math.cos((Math.PI * (at - under)) / reach)) / 2),
    under,
    over: laid.over,
    part: laid.part,
  };
}

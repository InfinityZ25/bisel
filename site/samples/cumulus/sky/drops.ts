/*
 * The water on the glass. A drop lands, grows by what lands on it, and once
 * it's too heavy it runs: in fits, taking the small ones along, wiping the mist
 * as it goes and leaving beads behind. A card on the glass is in its way, so
 * it goes along the top and down the side.
 */
import { abs, max, min, random } from "./chance.js";

export type Box = { x: number; y: number; width: number; height: number };
type Drop = { x: number; y: number; r: number; speed: number; still: number; aside: number; age: number; kind: 0 | 1; trail: number };
/** Drops with a life of their own, and the beads they leave. */
const MOST = 110;
const BEADS = 210;
export const LONGEST = MOST + BEADS;

export type Rainfall = {
  /** A step. `rain` is what comes down on each side of a place across the glass, in millimetres an hour. */
  step: (seconds: number, size: { width: number; height: number }, rain: (x: number) => number, lean: number, cards: readonly Box[]) => void;
  /** What there is to draw, four numbers a drop: where, how large, how long. */
  list: Float32Array;
  count: () => number;
  /** How many of those wipe the mist: the ones that run come first. */
  running: () => number;
  /** A hand went over it. */
  wipe: (x: number, y: number, reach: number) => void;
  /** One that's heavy enough to run from the start: what a hand has pushed together. */
  start: (x: number, y: number) => void;
  /** Called when a large one lands on a card. */
  onCard?: (x: number) => void;
};

export function createDrops(): Rainfall {
  let drops: Drop[] = [];
  let beads: Drop[] = [];
  const list = new Float32Array(LONGEST * 4);
  let owed = 0;
  const born = (x: number, y: number, r: number, kind: 0 | 1): Drop => ({ x, y, r, speed: 0, still: random() * 1.6, aside: 0, age: 0, kind, trail: 0 });
  const fall: Rainfall = {
    list,
    count: () => drops.length + beads.length,
    running: () => drops.length,
    step(seconds, { width, height }, rain, lean, cards) {
      const time = min(seconds, 0.1);
      const much = (rain(width * 0.25) + rain(width * 0.75)) / 2;
      // Larger glass, more drops; past a downpour it can't get any wetter.
      owed += time * min(1.7, 0.1 + much * 0.34) * (much > 0.02 ? 1 : 0) * (width * height) / 26000;
      while (owed > 1) {
        owed--;
        const x = random() * width;
        if (rain(x) <= 0.02 || random() > rain(x) / max(0.1, much * 1.4) || drops.length >= MOST) continue;
        const y = random() ** 1.5 * height * 0.95;
        if (cards.some((card) => x > card.x && x < card.x + card.width && y > card.y && y < card.y + card.height)) continue;
        drops.push(born(x, y, 1.6 + random() ** 3 * 4.4, 0));
      }
      const wind = lean * 9;
      for (const drop of drops) {
        drop.age += time;
        if (much > 0.02) drop.r = min(7.4, drop.r + time * (0.1 + 0.16 * random()) * min(2, much));
        else if (drop.r < 4) drop.r -= time * 0.07;
        const heavy = drop.r > 3.9;
        if (!heavy) continue;
        // It runs, stops to think, and runs again.
        drop.still -= time;
        if (drop.still < -0.5 - drop.r * 0.13) drop.still = random() ** 2 * 1.9;
        const wanted = drop.still > 0 ? 3 : 38 + drop.r * 26;
        drop.speed += (wanted - drop.speed) * min(1, time * (wanted > drop.speed ? 3.2 : 7));
        const step = drop.speed * time;
        const [x, y] = [drop.x + (wind * step) / 120 + (random() - 0.5) * step * 0.16, drop.y + step];
        const card = cards.find((each) => x > each.x - drop.r * 0.7 && x < each.x + each.width + drop.r * 0.7 && y > each.y - drop.r && y < each.y + each.height);
        if (card && drop.y <= card.y - drop.r + 5) {
          if (!drop.aside) {
            drop.aside = drop.x + wind * 6 < card.x + card.width / 2 ? -1 : 1;
            if (drop.speed > 60) fall.onCard?.(drop.x / width);
          }
          drop.y = card.y - drop.r * 0.8;
          drop.x += drop.aside * time * (30 + drop.r * 13);
          drop.speed = min(drop.speed, 40);
        } else {
          drop.aside = 0;
          drop.x = card ? (x < card.x + card.width / 2 ? card.x - drop.r * 0.8 : card.x + card.width + drop.r * 0.8) : x;
          drop.y = y;
        }
        drop.trail += step;
        if (drop.trail > 9 + drop.r * 1.6 && beads.length < BEADS) {
          drop.trail = random() * 5;
          drop.r -= 0.09;
          beads.push(born(drop.x + (random() - 0.5) * 2, drop.y - drop.r * 1.6, 0.7 + random() * 1.35, 1));
        }
        // What it meets, it takes.
        for (const other of drops) {
          if (other === drop || other.r > drop.r || abs(other.x - drop.x) > drop.r + other.r * 0.6 || abs(other.y - drop.y) > drop.r + other.r) continue;
          drop.r = min(7.8, Math.cbrt(drop.r ** 3 + other.r ** 3));
          other.r = 0;
        }
        for (const bead of beads) if (bead.age > 0.25 && abs(bead.x - drop.x) < drop.r && abs(bead.y - drop.y) < drop.r) bead.r = 0;
      }
      for (const bead of beads) {
        bead.age += time;
        bead.r -= time * (much > 0.02 ? 0.045 : 0.09);
      }
      drops = drops.filter((drop) => drop.r > 0.5 && drop.y < height + 14);
      beads = beads.filter((bead) => bead.r > 0.42);
      let at = 0;
      for (const drop of drops) {
        list.set([drop.x, drop.y, drop.r, 1.12 + min(1.1, drop.speed / 150)], at);
        at += 4;
      }
      for (const bead of beads) {
        list.set([bead.x, bead.y, bead.r, 1.08], at);
        at += 4;
      }
    },
    start: (x, y) => void (drops.length < MOST && drops.push({ ...born(x, y, 4.3 + random() * 1.5, 0), still: random() * 0.9 })),
    wipe(x, y, reach) {
      const away = (drop: Drop) => (drop.x - x) ** 2 + (drop.y - y) ** 2 > reach * reach;
      drops = drops.filter(away);
      beads = beads.filter(away);
    },
  };
  return fall;
}

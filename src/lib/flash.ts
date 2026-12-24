/*
 * A flash can bring on a seizure, and no app gets to make one here, whatever it
 * asks for and however it goes about it. So all that lights something up asks
 * first, and what it's told is about the place and not about the thing: twenty
 * small cards at once are one large light. It's written down in tiles when each
 * part of the screen last got brighter, and how much of the screen did so with it.
 */
type Box = Pick<DOMRect, "left" | "top" | "right" | "bottom">;
/** What lights up within so many milliseconds is one light, however many things it falls on. */
const SAME = 60;
/** A small thing may light up again after this. That's three times in a second at the most, which is held to be safe at any size. */
const SOON = 340;
/** What was part of something large, after this: up, down and up again are three changes in a second, half of what's still safe. And a little later than a second, because a page that's busy draws the first one late. */
const REST = 1150;
/** From this share of the screen on, it's a large part. */
const LARGE = 0.2;
const TILE = 24;
/** A quarter of what the eye sees sharply, in tiles. Less than this may flash and does nobody harm. */
const SMALL = 37;

type Rise = { began: number; tiles: number };
let latest: Rise = { began: -REST, tiles: 0 };
/** The last one that was large. */
let large = latest;
/** What each tile last got brighter with. */
const rose = new Map<number, Rise>();
/** The tiles that got brighter twice in a short while, and when. */
const again = new Map<number, number>();

function* tilesOf({ left, top, right, bottom }: Box) {
  const [from, to, first, last] = [Math.max(0, left), Math.min(innerWidth, right), Math.max(0, top), Math.min(innerHeight, bottom)].map((edge) => Math.round(edge / TILE));
  for (let y = first; y < last; y++) for (let x = from; x < to; x++) yield y * 4096 + x;
}
const much = () => (innerWidth * innerHeight * LARGE) / TILE ** 2;

/** Whether it may get brighter there now. Ask only for what then does: it's written down. */
export function mayLight(box: Box): boolean {
  const now = performance.now();
  // It begins with what was let, and not with what was only asked.
  const rise = now - latest.began >= SAME ? { began: now, tiles: 0 } : latest;
  const tiles = [...tilesOf(box)];
  const twice: number[] = [];
  let tired = 0;
  for (const tile of tiles) {
    const last = rose.get(tile);
    if (!last || last === rise || now - last.began >= REST) continue;
    twice.push(tile);
    if (now - last.began < (last.tiles > much() ? REST : SOON)) tired++;
  }
  again.forEach((at, tile) => now - at >= REST && again.delete(tile));
  // A neighbour's edge may be in it. Most of it may not.
  if (tired > Math.min(tiles.length / 2, SMALL) || again.size + twice.filter((tile) => !again.has(tile)).length > much()) return false;
  twice.forEach((tile) => again.set(tile, now));
  latest = rise;
  for (const tile of tiles) {
    if (rose.get(tile) !== rise) rise.tiles++;
    rose.set(tile, rise);
  }
  if (rise.tiles > much()) large = rise;
  return true;
}

/** How many milliseconds the whole screen still rests. */
export const resting = () => Math.max(0, large.began + REST - performance.now());

/** For light over the whole screen that's there to stay: it comes up as soon as it may. Gives back in how many milliseconds, and what to call if it never did. */
export function bookLight(): [delay: number, giveBack: () => void] {
  const delay = resting();
  const before = large.began;
  const booked: Rise = { began: performance.now() + delay, tiles: Infinity };
  large = booked;
  for (const tile of tilesOf({ left: 0, top: 0, right: innerWidth, bottom: innerHeight })) rose.set(tile, booked);
  return [delay, () => void (performance.now() < booked.began && (booked.began = before))];
}

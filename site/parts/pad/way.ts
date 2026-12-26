/* Where the light goes when it's sent somewhere, and how fast when the key is held. Boxes and numbers: no page in here. */

export type Way = "left" | "right" | "up" | "down";
export type Box = { x: number; y: number; width: number; height: number };

/** A box seen along the way that's being gone: where it begins and ends on it, and across it. */
const along = ({ x, y, width, height }: Box, way: Way) =>
  way === "right" ? { near: x, far: x + width, low: y, high: y + height } : way === "left" ? { near: -x - width, far: -x, low: y, high: y + height } : way === "down" ? { near: y, far: y + height, low: x, high: x + width } : { near: -y - height, far: -y, low: x, high: x + width };

/** Further than this above or below a row, in pixels, it has to be further along than that. */
const FAR = 160;
/**
 * Which of them is next, going that way from here. What lies straight ahead
 * comes before what's nearer and off to a side, as the eye has it. -1 where
 * there's nothing, which is an edge, and an edge is bumped into.
 */
export function towards(from: Box, way: Way, boxes: readonly Box[]): number {
  const here = along(from, way);
  const middle = (here.low + here.high) / 2;
  let [best, least] = [-1, Infinity];
  boxes.forEach((box, index) => {
    const there = along(box, way);
    // It has to be further on, by its middle, and not lie over what's left.
    if (there.near + there.far <= here.near + here.far + 2 || there.near < here.near + (here.far - here.near) * 0.35) return;
    const ahead = Math.max(0, there.near - here.far);
    const aside = Math.max(0, there.low - here.high, here.low - there.high);
    // Along a row, what's far above or below it isn't next: from its end nobody expects to be at the top of the page.
    if ((way === "left" || way === "right") && aside > Math.max(FAR, ahead * 1.5)) return;
    const score = ahead + (aside && 120 + aside * 3) + Math.abs((there.low + there.high) / 2 - middle) * 0.22;
    if (score < least) [best, least] = [index, score];
  });
  return best;
}

/**
 * Milliseconds until the next step while a key is held: a breath after the
 * first, so that one press is one step, and then quicker and quicker, up to
 * where the eye can still count.
 */
export const pace = (steps: number) => (steps <= 1 ? 340 : Math.max(78, 168 - steps * 12));

/** Past this a stick says a way, and it goes on saying it until it's back under the second. A stick at rest is never quite still. */
const [SAYS, STOPS] = [0.55, 0.35];
export function leaning(x: number, y: number, before: Way | null): Way | null {
  const most = Math.max(Math.abs(x), Math.abs(y));
  if (most < (before ? STOPS : SAYS)) return null;
  // Held to a corner it keeps to the way it was going, or it would stagger.
  const sideways = before === "left" || before === "right" ? Math.abs(x) > Math.abs(y) * 0.7 : Math.abs(x) > Math.abs(y) * (before ? 1.4 : 1);
  return sideways ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up";
}

/*
 * Which of a lot of places are inside a line that's being drawn. The line always
 * closes to where it began, so one more point of it only adds a triangle or
 * takes one away: from the beginning, to where it was, to where it is. What's
 * in there turns over, and nothing else has to be asked.
 */

/** Turns over the 0s and 1s of the places inside a triangle. A place on an edge belongs to one side of it only, whichever triangle asks. */
export function turnOver(within: Uint8Array, xs: ArrayLike<number>, ys: ArrayLike<number>, ax: number, ay: number, bx: number, by: number, cx: number, cy: number) {
  const [low, high] = [Math.min(ay, by, cy), Math.max(ay, by, cy)];
  const [left, right] = [Math.min(ax, bx, cx), Math.max(ax, bx, cx)];
  for (let index = 0; index < within.length; index += 1) {
    const y = ys[index];
    if (!(y >= low && y <= high)) continue;
    const x = xs[index];
    if (!(x >= left && x <= right)) continue;
    if (crosses(x, y, ax, ay, bx, by) !== crosses(x, y, bx, by, cx, cy) !== crosses(x, y, cx, cy, ax, ay)) within[index] ^= 1;
  }
}
/** Whether a line to the right from a place crosses an edge. Always worked out from the lower end, so it's the same from either side. */
const crosses = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => ay > y !== by > y && (ay < by ? x < ((bx - ax) * (y - ay)) / (by - ay) + ax : x < ((ax - bx) * (y - by)) / (ay - by) + bx);

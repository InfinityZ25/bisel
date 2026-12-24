/* The one loop everything here moves by. It runs while somebody has something to move, and not a picture longer. */

/** Given the seconds since the last picture. What answers false is done, and isn't asked again until it's run again. */
export type Mover = (seconds: number, now: number) => boolean;

const movers = new Set<Mover>();
let frame = 0;
let last = 0;

function tick(now: number) {
  // After a pause it carries on from where it was, and doesn't jump. Where a picture takes long it does, or everything would go in slow motion.
  const seconds = Math.min(0.2, Math.max(0.001, (now - last) / 1000));
  last = now;
  for (const mover of [...movers]) if (!mover(seconds, now)) movers.delete(mover);
  frame = movers.size ? requestAnimationFrame(tick) : 0;
}
export function run(mover: Mover) {
  movers.add(mover);
  if (frame) return;
  last = performance.now();
  frame = requestAnimationFrame(tick);
}
export const halt = (mover: Mover) => void movers.delete(mover);

export type Moving = { at: number; speed: number };

/** Pulls something with mass towards a place, for so many seconds. `createSpring` in Bisel has a loop of its own. These have one already, the road's, and only need the sums. */
export function spring(it: Moving, to: number, seconds: number, response: number, damping = 1) {
  const stiffness = ((2 * Math.PI) / response) ** 2;
  const friction = (4 * Math.PI * damping) / response;
  // In small steps, so a dropped frame can't throw it.
  for (let left = seconds; left > 0; left -= 1 / 240) {
    const step = Math.min(left, 1 / 240);
    it.speed += (-stiffness * (it.at - to) - friction * it.speed) * step;
    it.at += it.speed * step;
  }
}

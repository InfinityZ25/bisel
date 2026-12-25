/** What a frame of this screen lasts, in seconds, by the ones there have been. A fast screen shows a hundred and twenty a second. */
let usual = 1 / 60;

/**
 * The seconds since the frame before. The first one of a movement has none
 * before it and counts as a usual one: taken for a sixtieth on a faster
 * screen, whatever is let go of would leap as it starts.
 */
export function since(last: number | null, now: number) {
  if (!last) return usual;
  const took = (now - last) / 1000;
  // One long frame is a hitch and says little about the screen. A short one can only be as short as the screen allows.
  if (took > 0.004 && took < 0.04) usual = took < usual ? took : usual + (took - usual) / 16;
  return took;
}

/**
 * Calls once what was moving has kept still for 120 milliseconds, and for a
 * whole frame. Where frames come later than that, time by itself runs out
 * halfway through a movement, on the very screens that can least afford it.
 * Gives back how to call it off, for when it moves again.
 */
export function settled(then: () => void) {
  let wanted = true;
  // The first frame may still bring a change. Without one, there's nothing more to come in the second.
  setTimeout(() => wanted && requestAnimationFrame(() => requestAnimationFrame(() => wanted && then())), 120);
  return () => void (wanted = false);
}

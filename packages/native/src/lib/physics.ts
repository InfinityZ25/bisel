/*
 * How things follow a hand. Plain sums, the web's own from src/lib/spring.ts and
 * src/lib/steps.ts, and they run on either thread.
 */

export const between = (value: number, low: number, high: number) => {
  "worklet";
  return Math.max(low, Math.min(value, high));
};

/** Where a flick would come to rest, as a list slows down: a small fast one goes far. Points a second. */
export const project = (velocity: number, rate = 0.998) => {
  "worklet";
  return ((velocity / 1000) * rate) / (1 - rate);
};

/** The speed something's let go with, given when it last moved. Held still for a moment before that, it isn't thrown: not every phone says so by itself. */
export const speedOf = (velocity: number, moved: number) => {
  "worklet";
  return Date.now() - moved > 100 ? 0 : velocity;
};

/** Past an end it follows less and less, instead of stopping dead. */
export const rubberband = (over: number, size: number, give = 0.55) => {
  "worklet";
  return (over * size * give) / (size + give * Math.abs(over));
};

/** The other way round: how far past the end the hand would be for it to be drawn there. What's caught on its way back starts from this, so it doesn't jump under the finger. */
export const unrubberband = (drawn: number, size: number, give = 0.55) => {
  "worklet";
  const given = Math.min(Math.abs(drawn), size * 0.98);
  return (Math.sign(drawn) * given * size) / (give * (size - given));
};

/** Rounded to the step, without the tail of a float. */
export const snap = (value: number, min: number, max: number, step: number) => {
  "worklet";
  const from = Number.isFinite(min) ? min : 0;
  const decimals = Math.max((String(step).split(".")[1] ?? "").length, (String(from).split(".")[1] ?? "").length);
  return Math.max(min, Math.min(Number((from + Math.round((value - from) / step) * step).toFixed(decimals)), max));
};

/** How steps are felt when there are few of them: held on to near one, and let go half-way to the next. Takes how far the hand is from the nearest, in steps, and gives how far it's drawn. */
export const detent = (away: number) => {
  "worklet";
  return Math.sign(away) * 0.5 * (2 * Math.abs(away)) ** 2.4;
};
/** The other way round. */
export const undetent = (drawn: number) => {
  "worklet";
  return Math.sign(drawn) * 0.5 * (2 * Math.abs(drawn)) ** (1 / 2.4);
};

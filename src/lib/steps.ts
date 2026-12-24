export const between = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/** Rounded to the step, without the tail of a float. */
export function snap(value: number, min: number, max: number, step: number) {
  const from = Number.isFinite(min) ? min : 0;
  const decimals = Math.max(...[step, from].map((each) => (String(each).split(".")[1] ?? "").length));
  return between(Number((from + Math.round((value - from) / step) * step).toFixed(decimals)), min, max);
}

/**
 * How steps are felt when there are few of them. Near one it's held on to, and
 * half-way to the next it's let go. Takes how far the hand is from the nearest
 * step, in steps, and returns how far it's drawn.
 */
export const detent = (away: number) => Math.sign(away) * 0.5 * (2 * Math.abs(away)) ** 2.4;

/** The other way round: where the hand is for it to be drawn there. */
export const undetent = (drawn: number) => Math.sign(drawn) * 0.5 * (2 * Math.abs(drawn)) ** (1 / 2.4);

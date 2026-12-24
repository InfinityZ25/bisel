export const between = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

/** Rounded to the step, without the tail of a float. */
export function snap(value: number, min: number, max: number, step: number) {
  const from = Number.isFinite(min) ? min : 0;
  const decimals = Math.max(...[step, from].map((each) => (String(each).split(".")[1] ?? "").length));
  return between(Number((from + Math.round((value - from) / step) * step).toFixed(decimals)), min, max);
}

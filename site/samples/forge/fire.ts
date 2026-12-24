/* How iron looks when it's hot, and how long that lasts. */

/** Minutes don't matter to iron, but they do to a lifter: a record has cooled by the time the next set is due. */
export const COOLING = 60_000;
const { exp, min, max } = Math;
const within = (value: number, low = 0, high = 1) => min(high, max(low, value));

/**
 * How hot something is, from 0, cold, to 1, white, so many milliseconds after it
 * came out of the fire. It catches in under a second. Then it goes fast while
 * it's white and slowly once it's red, which is how iron does it, and what's
 * thin goes first. `mass` is 1 for the heaviest plate.
 */
export function heatAt(since: number, mass = 1): number {
  if (since < 0) return 0;
  const caught = within(since / 850);
  const rise = caught * caught * (3 - 2 * caught);
  const gone = max(0, since - 1400) / COOLING;
  if (gone >= 1) return 0;
  const quick = 2.1 / (0.45 + 0.55 * mass);
  // Down to nothing at the end, not almost.
  return 0.96 * rise * exp(-gone * quick) * (1 - gone ** 3);
}

/** From cold to white, as light, and the same in metal.ts: red comes long before green, and blue last. Linear, and more than 1 where it's too bright to look at. */
export function glowOf(heat: number): [number, number, number] {
  const h = within(heat);
  return [3.2 * h ** 1.7, 2.6 * h ** 5.4 + 0.09 * h * h, 2 * h ** 11];
}

const srgb = (light: number) => {
  // Brighter than a screen can be is white, not a brighter orange.
  const seen = 1 - exp(-light * 1.4);
  return Math.round(255 * (seen <= 0.0031308 ? 12.92 * seen : 1.055 * seen ** (1 / 2.4) - 0.055));
};
/** The same as a colour of the page. */
export function heatColor(heat: number): string {
  const [red, green, blue] = glowOf(heat);
  // Something with a colour has to be seen even when it's hardly warm.
  return `rgb(${srgb(red)} ${srgb(green)} ${srgb(blue)})`;
}

/**
 * What a button is forged from, by how hard the set was: dull red for an easy
 * one, and towards white for one with nothing left. What's written on it turns
 * dark where the iron is too bright for white. With a hand over it, it goes
 * away from what's written on it, and not towards it.
 */
export type Forged = { face: string; over: string; ink: string };
export function forged(effort: number): Forged {
  const hard = within((effort - 5) / 5);
  const bright = hard >= 0.68;
  const share = bright ? (hard - 0.68) / 0.32 : hard / 0.68;
  const at = (from: number, to: number) => (from + (to - from) * share).toFixed(3);
  const made = (light: [number, number], more: number, colour: string) => `oklch(${(Number(at(...light)) + more).toFixed(3)} ${colour})`;
  const [light, colour]: [[number, number], string] = bright ? [[0.74, 0.9], `${at(0.17, 0.1)} ${at(55, 82)}`] : [[0.43, 0.57], `${at(0.11, 0.18)} ${at(34, 41)}`];
  return { face: made(light, 0, colour), over: made(light, bright ? 0.035 : -0.035, colour), ink: bright ? "oklch(0.2 0.03 40)" : "white" };
}

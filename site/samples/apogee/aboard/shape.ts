/* Wren, in metres from the middle of her cabin: what she's drawn from, and what you bump into. */

/** The floor and the ceiling of the cabin, and how far from the middle its wall is. */
export const [FLOOR, CEILING, WALL] = [-2.6, 2.8, 3.05];
/** From the soles of your boots to the middle of you, and from there to the top of the helmet. */
export const [STAND, TALL] = [0.87, 1.02];
/** How low her feet stand, and how far out. */
export const FEET = -7.4;
export const SPREAD = 5.1;
/** The door, on the right. */
export const HATCH = { x: 3.3, y: -1.5, high: 2.1, wide: 1.25 };
/** Where the wings are held, and how large each piece of them is. */
export const WING = { high: 1.35, root: 4.15, each: 1.95, tall: 2.5, many: 4 };
/** Her engine. */
export const BELL = { top: -5, foot: -6.35, wide: 1.12 };
/** How far out her skin is at each height, from the bottom of the cabin to the tip of her nose. */
export const SKIN = [[3.06, -2.82], [3.16, -2.2], [3.25, -1.2], [3.29, 0], [3.25, 1.1], [3.12, 2.1], [2.88, 2.95], [2.48, 3.6], [1.95, 4.12], [1.3, 4.52], [0.98, 4.66], [0.86, 4.7]] as const;
export const skinAt = (high: number) => {
  const above = SKIN.findIndex(([, each]) => each >= high);
  if (above <= 0) return above ? 0.86 : 3.06;
  const [[from, low], [to, up]] = [SKIN[above - 1], SKIN[above]];
  return from + ((to - from) * (high - low)) / (up - low);
};
/** Her windows: which way each looks, from straight at us round to the right, how high it is and how wide. */
export const PORTS = [
  { turn: Math.PI, high: 0.75, wide: 0.72 },
  { turn: Math.PI - 0.72, high: 0.75, wide: 0.5 },
  { turn: Math.PI + 0.72, high: 0.75, wide: 0.5 },
  { turn: -0.52, high: 0.75, wide: 0.5 },
  { turn: 0.52, high: 0.75, wide: 0.5 },
];
/** Places in the cabin. */
export const SEAT = { x: -1.72, y: -1.5 };
export const TAP = { x: 0.95, y: -0.35 };
export const CORD = { x: 1.55, y: CEILING - 0.05, long: 0.62 };

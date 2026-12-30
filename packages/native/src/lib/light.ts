import type { ViewStyle } from "react-native";
import type { CSSAnimationKeyframes } from "react-native-reanimated";

import { seeThrough } from "./color";

/** How long the light takes to come round again, in milliseconds. */
export const ROUND = 2400;
/** How far the light, which leans, is behind at each point further down: the tangent of ten degrees. */
export const LEAN = 0.176;
/** How wide it is, as a part of the screen. */
export const WIDE = 0.32;

/** A light that leans, clear at both sides. */
export const beam = (color: string): ViewStyle => ({ backgroundImage: `linear-gradient(100deg, ${seeThrough(color, 0)}, ${color}, ${seeThrough(color, 0)})` });

const made = new Map<number, CSSAnimationKeyframes>();
/** From beyond one side of a screen this wide to beyond the other. The web's own way, and the same one for everything that's loading. */
export function sweep(screen: number): CSSAnimationKeyframes {
  let way = made.get(screen);
  if (!way) made.set(screen, (way = { from: { transform: [{ translateX: 1.84 * screen }] }, to: { transform: [{ translateX: -0.16 * screen }] } }));
  return way;
}

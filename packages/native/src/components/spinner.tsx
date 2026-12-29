"use client";

import type { StyleProp, ViewStyle } from "react-native";
import Animated, { type CSSAnimationKeyframes } from "react-native-reanimated";
import { Circle, Path, Svg } from "react-native-svg";

import { useTextScale } from "../icons/icon";
import { useStill, useTheme } from "../theme/provider";

export type SpinnerProps = {
  /** Across, in points. It grows with the letters beside it. */
  size?: number;
  color?: string;
  /** What is being waited for. Leave it out when words beside it already say so. */
  label?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const turn: CSSAnimationKeyframes = { from: { transform: [{ rotate: "0deg" }] }, to: { transform: [{ rotate: "360deg" }] } };
const breathe: CSSAnimationKeyframes = { from: { opacity: 1 }, to: { opacity: 0.35 } };

/** Work in progress. It turns fast: the same wait feels shorter. Asked to hold still, it fades and comes back. */
export function Spinner({ size = 16, color, label, style, testID }: SpinnerProps) {
  const { colors } = useTheme();
  const still = useStill();
  const drawn = size * useTextScale();
  const stroke = color ?? colors.ink3;
  return (
    <Animated.View
      testID={testID}
      {...(label ? { accessible: true, role: "progressbar" as const, "aria-label": label } : { "aria-hidden": true })}
      style={[{ width: drawn, height: drawn }, still ? { animationName: breathe, animationDuration: 900, animationDirection: "alternate", animationIterationCount: "infinite" } : { animationName: turn, animationDuration: 700, animationTimingFunction: "linear", animationIterationCount: "infinite" }, style]}
    >
      <Svg width={drawn} height={drawn} viewBox="0 0 16 16" fill="none">
        <Circle cx={8} cy={8} r={6.25} stroke={stroke} strokeWidth={1.75} opacity={0.2} />
        <Path d="M8 1.75A6.25 6.25 0 0 1 14.25 8" stroke={stroke} strokeWidth={1.75} strokeLinecap="round" />
      </Svg>
    </Animated.View>
  );
}

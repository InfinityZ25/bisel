import type { ComponentType } from "react";
import { useWindowDimensions } from "react-native";
import { Path, Svg } from "react-native-svg";

import { spoken } from "../lib/spoken";
import { useOwnTextScale, useTheme } from "../theme/provider";

export type IconProps = {
  /** 16 beside words, 18 in a bar. It grows with the letters beside it. */
  size?: number;
  color?: string;
  /** 1.75, and 2.25 for a mark of 14 or less, so that it doesn't fade. */
  strokeWidth?: number;
  /** What it says, for one with no words beside it. Without this a screen reader goes past it. */
  label?: string;
};
/** Any icon there is: one of ours, one of lucide-react-native's, or a component of yours that takes a size, a colour and a stroke. */
export type IconType = ComponentType<{ size?: number; color?: string; strokeWidth?: number }>;

/** How many times larger someone has their letters, whoever says so. */
export function useTextScale() {
  const own = useOwnTextScale();
  const { fontScale } = useWindowDimensions();
  return own ?? fontScale;
}

/** An icon from one line of path on 24 by 24, drawn with a round stroke, as Lucide's are. */
export const icon = (d: string) =>
  function Icon({ size = 16, color, strokeWidth = size > 14 ? 1.75 : 2.25, label }: IconProps) {
    const { colors } = useTheme();
    const drawn = size * useTextScale();
    return (
      <Svg width={drawn} height={drawn} viewBox="0 0 24 24" fill="none" stroke={color ?? colors.ink2} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" {...spoken(label ? { accessible: true, role: "img" as const, "aria-label": label } : { "aria-hidden": true })}>
        <Path d={d} />
      </Svg>
    );
  };

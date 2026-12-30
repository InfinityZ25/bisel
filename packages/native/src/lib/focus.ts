import { useMemo, useState } from "react";
import { Platform, type FocusEvent, type ViewStyle } from "react-native";

import { useTheme } from "../theme/provider";

/** For what takes the focus when another part of it shows the ring, or a browser would draw a second one. A device has no such word for it. */
export const noOutline = Platform.OS === "web" ? ({ outlineStyle: "none" } as unknown as ViewStyle) : undefined;

/**
 * The one ring round what has the keyboard: 2 points of `focus`, 2 away, or
 * inside where a neighbour or a clip would cover it. In a browser a click gives
 * the focus as well, and only the keyboard's is shown. On a device a finger
 * never gives it.
 */
export function useFocusRing({ inside = false } = {}) {
  const { colors } = useTheme();
  const [shown, setShown] = useState(false);
  return useMemo(
    () => ({
      shown,
      /** What to lay on whatever shows it. */
      style: shown ? ({ outlineStyle: "solid", outlineWidth: 2, outlineOffset: inside ? -2 : 2, outlineColor: colors.focus } as const) : noOutline,
      onFocus: (event: FocusEvent) => setShown(Platform.OS !== "web" || (event.target as unknown as { matches: (selector: string) => boolean }).matches(":focus-visible")),
      onBlur: () => setShown(false),
    }),
    [shown, inside, colors.focus],
  );
}

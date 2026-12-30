import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from "react-native";

import { useTheme } from "./provider";
import type { Theme } from "./theme";

type Styles = Record<string, ViewStyle | TextStyle | ImageStyle>;

/**
 * Styles that depend on the theme, made once for each theme and never while
 * something's drawn: the hook it gives back only looks them up. Write it outside
 * of the component, as a StyleSheet.
 *
 *   const useStyles = makeStyles(({ colors, radius }) => ({
 *     row: { backgroundColor: colors.surface, borderRadius: radius.item },
 *   }));
 */
export function makeStyles<Made extends Styles>(make: (theme: Theme) => Made): () => Made {
  const made = new WeakMap<Theme, Made>();
  return function useStyles() {
    const theme = useTheme();
    let styles = made.get(theme);
    if (!styles) {
      styles = StyleSheet.create(make(theme));
      made.set(theme, styles);
    }
    return styles;
  };
}

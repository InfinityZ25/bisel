"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { AccessibilityInfo, Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";

import { useTextScale } from "../icons/icon";
import { seeThrough } from "../lib/color";
import { needs } from "../lib/needs";
import { Press, reach, type PressProps } from "../lib/press";
import { easeTo } from "../lib/spring";
import { useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Text } from "./text";

const web = Platform.OS === "web";

/** How wide the mark is, with the letters as they come. The web's own: what a finger is owed comes from round it. */
const ACROSS = 18;
/** The size of the mark at the size someone has their letters. It stops at twice. */
export const useAcross = () => ACROSS * Math.min(useTextScale(), 2);

type Element = Parameters<typeof AccessibilityInfo.sendAccessibilityEvent>[0];
/** Takes whoever listens to something that has nothing to type in: a screen reader goes there, and in a browser so does the keyboard. */
export function attend(element: unknown) {
  if (!element) return;
  if (web) (element as { focus?: () => void }).focus?.();
  else AccessibilityInfo.sendAccessibilityEvent(element as Element, "focus");
}

/**
 * Whether a finger is on it, from 0 to 1, told on the thread that draws. The
 * mark is a small part of what's pressed, so the press can't colour it by
 * itself. What it gives goes to Watched and to the Press inside of that.
 */
export function useDown(disabled: boolean, slop: number) {
  const down = useSharedValue(0);
  const watching = useMemo(
    () => ({
      enabled: !disabled,
      // It never takes the finger from anyone.
      manualActivation: true,
      // A finger that has gone elsewhere isn't pressing it any more.
      shouldCancelWhenOutside: true,
      hitSlop: slop,
      onBegin: () => {
        "worklet";
        down.value = 1;
      },
      onFinalize: () => {
        "worklet";
        down.value = easeTo(0, 120);
      },
    }),
    [disabled, slop, down],
  );
  const watch = usePanGesture(watching);
  const presses = useMemo(() => (web ? { onPressIn: () => (down.value = 1), onPressOut: () => (down.value = easeTo(0, 120)) } : undefined), [down]);
  return { watch, presses, down };
}
export type Down = ReturnType<typeof useDown>;

/** Round what's pressed. In a browser the thread that draws is the only one, so there the press says it, and a gesture would keep the page from scrolling under a finger. */
export const Watched = ({ watch, children }: { watch: Down["watch"]; children: ReactNode }) => (web ? children : <GestureDetector gesture={watch}>{children}</GestureDetector>);

const useStyles = makeStyles(({ colors, halves, radius }) => ({
  off: { ...StyleSheet.absoluteFill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.lineField },
  wrong: { borderColor: colors.bad },
  down: { ...StyleSheet.absoluteFill, backgroundColor: seeThrough(colors.ink, 0.09) },
  downOff: { borderWidth: 1, borderColor: colors.ink3 },
  // Cut as the main button is, without the light that one throws: there may be forty of these.
  on: { ...StyleSheet.absoluteFill, backgroundColor: colors.accent, ...halves.primary.over },
  // However round the theme, never so round that it could be taken for one of several.
  square: { borderRadius: Math.min(radius.mark, 6) },
  round: { borderRadius: 999 },
}));

type MarkProps = {
  /** One of several, and not a yes or no. */
  round?: boolean;
  on: boolean;
  down: SharedValue<number>;
  invalid?: boolean;
  /** What's on it once it's on. */
  children?: ReactNode;
};

/** The box, or the ring. It's lit from one state to the other by what lies over it, so its edges are drawn once. */
export function Mark({ round = false, on, down, invalid = false, children }: MarkProps) {
  const { motion } = useTheme();
  const styles = useStyles();
  const across = useAcross();
  const corner = round ? styles.round : { borderRadius: styles.square.borderRadius * (across / ACROSS) };
  const lit = useSharedValue(on ? 1 : 0);
  // Off from the start, there's nothing yet to light.
  const was = useRef(on);
  if (on) was.current = true;
  useEffect(() => {
    lit.value = easeTo(on ? 1 : 0, motion.leave);
  }, [on, motion, lit]);
  const light = useAnimatedStyle(() => ({ opacity: lit.value }), needs([lit]));
  const shade = useAnimatedStyle(() => ({ opacity: down.value }), needs([down]));
  return (
    <View style={{ width: across, height: across }}>
      <View style={[styles.off, corner, invalid && !on && styles.wrong]} />
      {was.current && (
        <Animated.View style={[StyleSheet.absoluteFill, fixed.middle, light]}>
          <View style={[styles.on, corner]} />
          {children}
        </Animated.View>
      )}
      <Animated.View style={[styles.down, !on && styles.downOff, corner, shade]} />
    </View>
  );
}

type RowProps = Omit<PressProps, "children" | "style" | "sinks"> & {
  press: Down;
  mark: ReactNode;
  label?: string;
  description?: string;
  style?: StyleProp<ViewStyle>;
};

/** A mark and its words, and all of it can be pressed. */
export function Choice({ press, mark, label, description, disabled, style, ...props }: RowProps) {
  const across = useAcross();
  const labelled = label !== undefined;
  return (
    <Watched watch={press.watch}>
      <Press {...press.presses} {...props} disabled={disabled} sinks={false} hitSlop={labelled ? undefined : reach(across)} needsOffscreenAlphaCompositing={Boolean(disabled)} style={[labelled ? fixed.row : fixed.alone, disabled && fixed.off, style]}>
        {mark}
        {labelled && (
          <View style={fixed.words}>
            <Text style={fixed.still}>{label}</Text>
            {description !== undefined && <Text size="caption" tone="ink3" style={fixed.still}>{description}</Text>}
          </View>
        )}
      </Press>
    </Watched>
  );
}

const fixed = StyleSheet.create({
  middle: { alignItems: "center", justifyContent: "center" },
  alone: { alignSelf: "flex-start", borderRadius: 5 },
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44, borderRadius: 8 },
  words: { flexShrink: 1, minWidth: 0, paddingVertical: 4 },
  still: { userSelect: "none" },
  off: { opacity: 0.5 },
});

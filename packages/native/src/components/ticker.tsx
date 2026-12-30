"use client";

import { memo, useEffect, useLayoutEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, StyleSheet, View, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { digitAt, restTicker, turnTicker, type TickerPart } from "../lib/digits";
import { needs } from "../lib/needs";
import { easeTo, springTo } from "../lib/spring";
import { useTextScale } from "../icons/icon";
import { useOwnTextScale, useStill, useTheme } from "../theme/provider";
import { text } from "../theme/tokens";

import { Text, type TextProps, type TextSize } from "./text";

export type TickerProps = Pick<TextProps, "weight" | "tone" | "testID" | "aria-hidden" | "aria-label"> & {
  /** Already written out: "$1,240.50", "12:45", "3 of 8". */
  children: string | number;
  /** One of the seven, or so many points for the one figure a screen is about. */
  size?: TextSize | number;
  style?: StyleProp<ViewStyle>;
};

type Look = Pick<TextProps, "weight" | "tone"> & { size?: TextSize; line: number; /** How far a letter reaches past its own place, where they stand closer than they were cut. */ past: number; own?: TextStyle };

/** Large figures stand closer together, and a line of them is hardly taller than they are. */
const large = (size: number, scale = 1): TextStyle => ({ fontSize: size * scale, lineHeight: Math.round(size * 1.16) * scale, letterSpacing: size * -0.035 * scale });

/**
 * A figure whose digits roll to their new value, the way the number went. Give
 * it the text as you'd print it, in any format: that's how it's read aloud.
 * Following a hand, as beside a slider, it keeps up instead. It's a row of its
 * own and not a word in a sentence, so it can't stand inside of a Text.
 */
export function Ticker({ children, size = "body", weight = "semibold", tone, style, "aria-label": label, "aria-hidden": hidden, ...props }: TickerProps) {
  const words = String(children);
  const still = useStill();
  const { motion } = useTheme();
  const scale = useOwnTextScale();
  const line = (typeof size === "number" ? Math.round(size * 1.16) : text[size].lineHeight) * useTextScale();
  const [state, setState] = useState(() => restTicker(words));
  if (state.text !== words) setState(turnTicker(state, words, Date.now(), still));
  useEffect(() => {
    if (!state.parts) return;
    const timer = setTimeout(() => setState((now) => restTicker(now.text, now.at)), motion.roll + 80);
    return () => clearTimeout(timer);
  }, [state, motion]);
  const own = typeof size === "number" ? large(size, scale) : undefined;
  const past = Math.ceil(-(own?.letterSpacing ?? text[size as TextSize].letterSpacing) * (own ? 1 : (scale ?? 1)));
  const look: Look = { weight, tone, line, past, own, size: own ? "display" : (size as TextSize) };
  return (
    <View {...props} {...(hidden ? { "aria-hidden": true } : { accessible: true, accessibilityRole: "text", "aria-label": label ?? words })} style={[styles.row, style]}>
      {state.parts ? state.parts.map((part) => (part.roll === null ? <Mark key={part.key} part={part} {...look} /> : <Digit key={part.key} part={part} {...look} />)) : <Letters {...look}>{words}</Letters>}
    </View>
  );
}

const Letters = ({ line: _, past: __, own, style, children, ...look }: Look & { style?: StyleProp<TextStyle>; children: string }) => (
  <Text {...look} tabular aria-hidden style={[styles.letters, own, style]}>
    {children}
  </Text>
);

/**
 * One place in the figure. It comes and goes by fading, and by opening and
 * closing up, so that what stands beside it moves over instead of jumping. How
 * wide it is can only be known once it has been laid out, and that's asked
 * before anything is drawn.
 */
function Cell({ part: { entering, leaving }, line, past, children }: { part: TickerPart; line: number; past: number; children: ReactNode }) {
  const { motion } = useTheme();
  const inside = useRef<ComponentRef<typeof View>>(null);
  /** Only for those that come or go. The rest are as wide as they are. */
  const [wide, setWide] = useState<number | null>(null);
  const [opens] = useState(entering);
  const share = useSharedValue(entering ? 0 : 1);
  const shown = useSharedValue(entering ? 0 : 1);
  const coming = entering || leaving;
  useLayoutEffect(() => {
    if (coming && wide === null) setWide((inside.current as unknown as { offsetWidth?: number } | null)?.offsetWidth ?? null);
  }, [coming, wide]);
  useLayoutEffect(() => {
    shown.value = easeTo(leaving ? 0 : 1, motion.base);
    share.value = springTo(leaving ? 0 : 1, { ...motion.springs.glide, precision: 0.002, still: false });
  }, [leaving, motion, shown, share]);
  // Its clip is that little further out, and its neighbour stands where it would have.
  const room = useAnimatedStyle(() => (wide === null ? { opacity: shown.value } : { opacity: shown.value, width: (wide + past) * share.value, marginEnd: -past * share.value }), needs([wide, past, shown, share]));
  return (
    <Animated.View style={[styles.cell, { height: line, paddingEnd: past, marginEnd: -past }, wide !== null && (opens ? { width: 0, marginEnd: 0 } : { width: wide + past }), room]}>
      <View ref={inside} style={wide !== null && styles.aside}>{children}</View>
    </Animated.View>
  );
}

/** What isn't a digit. A phone leaves a space at the end of some words out of their width, so here it's one that counts. */
const Mark = memo(function Mark({ part, ...look }: Look & { part: TickerPart }) {
  return (
    <Cell part={part} line={look.line} past={look.past}>
      <Letters {...look}>{part.char.replaceAll(" ", "\u00a0")}</Letters>
    </Cell>
  );
});

/** One place of the number: a strip of digits behind a gap one digit tall. */
const Digit = memo(function Digit({ part, ...look }: Look & { part: TickerPart }) {
  const { motion } = useTheme();
  const { line, past } = look;
  const { roll, was, low, high } = part as TickerPart & { roll: number; low: number; high: number };
  // Where they're counted from stays the same. A change of mind adds some before them, and otherwise the strip would be drawn somewhere else for a frame.
  const [base] = useState(low);
  const at = useSharedValue(was ?? roll);
  useLayoutEffect(() => {
    at.value = springTo(roll, { ...motion.springs.roll, precision: 0.002, still: false });
  }, [roll, motion, at]);
  const strip = useAnimatedStyle(() => ({ transform: [{ translateY: (base - at.value) * line }] }), needs([base, line, at]));
  return (
    <Cell part={part} line={line} past={past}>
      {/* One that can't be seen gives the place its width. */}
      <Letters {...look} style={styles.room}>0</Letters>
      <Animated.View style={[styles.strip, { end: past }, strip]}>
        {Array.from({ length: high - low + 1 }, (_, index) => <Letters key={low + index} {...look} style={[styles.digit, { top: (low + index - base) * line }]}>{String(digitAt(low + index))}</Letters>)}
      </Animated.View>
    </Cell>
  );
});

const styles = StyleSheet.create({
  // A figure reads the same way in every language.
  row: { flexDirection: "row", direction: "ltr", alignSelf: "flex-start" },
  cell: { flexDirection: "row", flexShrink: 0, overflow: "hidden" },
  // As wide as it wants to be, whatever room there is yet.
  aside: { position: "absolute", top: 0, start: 0, ...(Platform.OS === "web" && ({ width: "max-content" } as unknown as ViewStyle)) },
  room: { opacity: 0 },
  strip: { position: "absolute", top: 0, bottom: 0, start: 0 },
  digit: { position: "absolute", start: 0, end: 0 },
  letters: { textAlign: "center" },
});

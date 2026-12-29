"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { needs } from "../lib/needs";
import { easeTo, springTo } from "../lib/spring";
import { useForward, useStill, useTheme } from "../theme/provider";

export type SwapProps = {
  /** What is showing. A new one takes its place. */
  id: string | number;
  /** Which way it goes: forward (1) comes in from the end, back (-1) from the start, and 0 stays put. */
  direction?: 1 | 0 | -1;
  /** What was there before it was a Swap, for something that only becomes one as it changes. */
  was?: { id: string | number; children: ReactNode; width?: number };
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * One thing taking the place of another: a step of a form, a label that changes,
 * the panel of a tab. The old one goes as the new one comes, and a third can
 * come while they do. Until something changes there's nothing here but what it
 * holds. Put it in an AutoSize when they aren't of the same height, and in a
 * Room when they aren't as wide.
 */
export function Swap({ id, direction = 0, was, style, children }: SwapProps) {
  const { motion } = useTheme();
  const [state, setState] = useState<{ id: SwapProps["id"]; turned: boolean; old: { id: SwapProps["id"]; children: ReactNode } | null }>(() => (was && was.id !== id ? { id, turned: true, old: was } : { id, turned: false, old: null }));
  /** What was last on the screen, and how wide it was. */
  const seen = useRef(children);
  const width = useRef<number | undefined>(was?.width);
  if (state.id !== id) setState({ id, turned: true, old: { id: state.id, children: seen.current } });
  useLayoutEffect(() => {
    seen.current = children;
  });
  const { old, turned } = state;
  useEffect(() => {
    if (!old) return;
    const timer = setTimeout(() => setState((now) => (now.old === old ? { ...now, old: null } : now)), motion.leave + 40);
    return () => clearTimeout(timer);
  }, [old, motion]);
  return (
    <View style={style}>
      {/* It keeps its own width, or it would be squeezed into that of what comes. */}
      {old && <Turn key={old.id} way={direction} leaving style={[styles.old, { width: width.current }]}>{old.children}</Turn>}
      <Turn key={id} way={direction} enters={turned} style={styles.own} onWidth={(now) => (width.current = now)}>{children}</Turn>
    </View>
  );
}

/** How far aside it comes from, and goes to, in points. */
const ASIDE = 12;

/** A fade isn't motion, so it's the same for everybody. What goes aside as well stays where it is for whoever asked for that. */
function Turn({ enters = false, leaving = false, way, onWidth, style, children }: { enters?: boolean; leaving?: boolean; way: number; onWidth?: (width: number) => void; style: StyleProp<ViewStyle>; children: ReactNode }) {
  const { motion } = useTheme();
  const still = useStill();
  const aside = still ? 0 : way * useForward() * ASIDE * motion.reach;
  const shown = useSharedValue(enters ? 0 : 1);
  const x = useSharedValue(enters ? aside : 0);
  // Which way it goes is said as it changes. Said otherwise later, that's about the next one.
  const latest = useRef(aside);
  latest.current = aside;
  /** Whether it isn't in its place. */
  const away = useRef(enters && aside !== 0);
  useLayoutEffect(() => {
    shown.value = easeTo(leaving ? 0 : 1, leaving ? motion.leave : motion.enter);
    if (leaving && latest.current) x.value = easeTo(-latest.current, motion.press);
    // Called back on its way out, it turns round where it is.
    else if (away.current) x.value = springTo(0, { ...motion.springs.quick, precision: 0.1, still });
    away.current = leaving && latest.current !== 0;
  }, [leaving, motion, still, shown, x]);
  const place = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: x.value }] }), needs([shown, x]));
  return (
    <Animated.View aria-hidden={leaving || undefined} onLayout={(event) => onWidth?.(event.nativeEvent.layout.width)} style={[style, leaving && styles.away, place]}>
      {children}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ own: { flexShrink: 1, minWidth: 0 }, old: { position: "absolute", top: 0, start: 0 }, away: { pointerEvents: "none" } });

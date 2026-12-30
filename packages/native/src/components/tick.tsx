"use client";

import { useEffect, useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withDelay } from "react-native-reanimated";

import { needs } from "../lib/needs";
import { easeTo, springTo } from "../lib/spring";
import { useStill, useTheme } from "../theme/provider";

/* The web's own tick, on 24 by 24: a short stroke and a long one, from the corner where they meet. */
const [SHORT, LONG] = [7.07, 15.56];
/** Where that corner is, in a tick and in the line that means some. */
const CORNER = { x: 9, y: 17, flat: 12 };

type TickProps = {
  /** How wide it is, in points. */
  size: number;
  /** How thick, on 24. */
  stroke?: number;
  color: string;
  /** Laid flat, for some and not all. Between the two it swings about its corner. */
  some?: boolean;
  /** Whether it's drawn as it comes, as a pen would. Otherwise it's simply there. */
  draws?: boolean;
  /** Milliseconds before the pen comes down. */
  wait?: number;
};

/**
 * @internal A tick that's drawn. It's two views and no svg: each is stretched
 * along itself and turned, so the phone moves them without painting anything
 * again, and a list of forty isn't forty pictures.
 */
export function Tick({ size, stroke = 3, color, some = false, draws = false, wait = 0 }: TickProps) {
  const { motion } = useTheme();
  const still = useStill();
  const [pen] = useState(draws && !still);
  /** A line grows both ways from its middle, and a tick from its short end. */
  const [outwards] = useState(some);
  const first = useSharedValue(pen ? 0 : 1);
  const reach = useSharedValue(pen ? 0 : some ? SHORT : LONG);
  const flat = useSharedValue(some ? 1 : 0);

  const begun = useRef(false);
  useEffect(() => {
    const long = easeTo(some ? SHORT : LONG, still ? 0 : some ? 160 : 220);
    if (begun.current) {
      flat.value = springTo(some ? 1 : 0, { ...motion.springs.quick, precision: 0.002, still });
      reach.value = long;
      return;
    }
    begun.current = true;
    if (!pen) return;
    first.value = withDelay(wait, some ? easeTo(1, 160) : easeTo(1, 90, "linear"));
    reach.value = withDelay(wait + (some ? 0 : 80), long);
  }, [some, still]);

  const unit = size / 24;
  const cap = stroke / 2;
  const short = useAnimatedStyle(() => {
    const [from, to] = outwards ? [-SHORT * first.value, 0] : [-SHORT, SHORT * (first.value - 1)];
    const share = first.value > 0.01 ? (to - from + 2 * cap) / (SHORT + 2 * cap) : 0;
    return {
      transform: [
        { translateX: (CORNER.x + (CORNER.flat - CORNER.x) * flat.value) * unit },
        { translateY: (CORNER.y + (CORNER.flat - CORNER.y) * flat.value) * unit },
        { rotate: `${45 * (1 - flat.value)}deg` },
        { translateX: (to + cap - share * cap) * unit },
        { scaleX: share },
      ],
    };
  }, needs([first, flat, unit, cap, outwards]));
  const long = useAnimatedStyle(() => {
    const share = reach.value > 0.01 ? (reach.value + 2 * cap) / (LONG + 2 * cap) : 0;
    return {
      transform: [
        { translateX: (CORNER.x + (CORNER.flat - CORNER.x) * flat.value) * unit },
        { translateY: (CORNER.y + (CORNER.flat - CORNER.y) * flat.value) * unit },
        { rotate: `${-45 * (1 - flat.value)}deg` },
        { translateX: cap * (share - 1) * unit },
        { scaleX: share },
      ],
    };
  }, needs([reach, flat, unit, cap]));

  const thick = { height: 2 * cap * unit, top: -cap * unit, borderRadius: cap * unit, backgroundColor: color };
  return (
    // A tick is the same tick from right to left.
    <View aria-hidden style={[styles.box, { width: size, height: size }]}>
      <Animated.View style={[styles.stroke, thick, { left: -(SHORT + cap) * unit, width: (SHORT + 2 * cap) * unit, transformOrigin: [(SHORT + cap) * unit, cap * unit, 0] }, short]} />
      <Animated.View style={[styles.stroke, thick, { left: -cap * unit, width: (LONG + 2 * cap) * unit, transformOrigin: [cap * unit, cap * unit, 0] }, long]} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { direction: "ltr", pointerEvents: "none" },
  stroke: { position: "absolute" },
});

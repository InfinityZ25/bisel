"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import Animated, { scrollTo, useAnimatedReaction, useAnimatedRef, useAnimatedStyle, useDerivedValue, useSharedValue } from "react-native-reanimated";

import { needs, needsOnWeb } from "../lib/needs";
import { between } from "../lib/physics";
import { springTo } from "../lib/spring";
import { useForward, useStill } from "../theme/provider";
import { dissolve } from "../theme/edges";

type Span = { x: number; width: number };
/** How far in from an end it's covered, and over how many points of the way it comes to be. The web's own. */
const [FADE, WITHIN] = [24, 40];

/** Where a Strip is, and how it brings something in it into view. `show` is for here and `lead` for a gesture, on the thread that draws. */
export function useStrip() {
  const still = useStill();
  const list = useAnimatedRef<Animated.ScrollView>();
  const room = useSharedValue(0);
  const length = useSharedValue(0);
  const scrolled = useSharedValue(0);
  /** While a hand leads it, it's scrolled from here, frame by frame, and whoever follows knows exactly where it is. */
  const led = useSharedValue(0);
  const leading = useSharedValue(false);
  const sizes = useRef({ room: 0, length: 0 });
  const last = useRef<Span | null>(null);
  /** How wide it is, once it holds more than that. */
  const [narrow, setNarrow] = useState(0);

  /** How far along it is, whoever moves it. */
  const at = useDerivedValue(() => (leading.value ? led.value : scrolled.value), needsOnWeb([leading, led, scrolled]));
  const lead = useCallback(
    ({ x, width }: Span) => {
      "worklet";
      const most = length.value - room.value;
      if (most <= 0.5) return;
      if (!leading.value) led.value = scrolled.value;
      leading.value = true;
      led.value = springTo(between(x + width / 2 - room.value / 2, 0, most), { response: 0.4, still }, (there) => {
        "worklet";
        if (there) leading.value = false;
      });
    },
    [length, room, leading, led, scrolled, still],
  );
  useAnimatedReaction(
    () => led.value,
    (now) => {
      if (leading.value) scrollTo(list, now, 0, false);
    },
    needsOnWeb([led, leading, list]),
  );

  const show = useCallback(
    (span: Span, how: "slides" | "once") => {
      last.current = span;
      const { room, length } = sizes.current;
      if (room && length > room + 0.5) list.current?.scrollTo({ x: between(span.x + span.width / 2 - room / 2, 0, length - room), animated: how === "slides" && !still });
    },
    [list, still],
  );
  const measured = useCallback(
    (part: Partial<typeof sizes.current>) => {
      Object.assign(sizes.current, part);
      const { room: wide, length: long } = sizes.current;
      if (!wide || !long) return;
      room.value = wide;
      length.value = long;
      setNarrow(long > wide + 0.5 ? wide : 0);
      if (last.current) show(last.current, "once");
    },
    [room, length, show],
  );
  return { list, room, length, scrolled, at, lead, show, measured, narrow };
}

export type StripProps = {
  strip: ReturnType<typeof useStrip>;
  /** The colour it lies on, solid. What's further along goes under it at each end. */
  ground: string;
  /** How round its ends are. */
  corner: number;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/**
 * A row that scrolls sideways when there isn't room for it all, and says at its
 * ends that there's more. As wide as what's in it, up to the width there is.
 */
export function Strip({ strip: { list, room, length, scrolled, at, measured, narrow }, ground, corner, style, contentStyle, children }: StripProps) {
  const forward = useForward();
  const start = useAnimatedStyle(() => ({ opacity: between(at.value / WITHIN, 0, 1) }), needs([at]));
  const end = useAnimatedStyle(() => ({ opacity: between((length.value - room.value - at.value) / WITHIN, 0, 1) }), needs([at, length, room]));
  return (
    <View style={[styles.clip, { borderRadius: corner }, style]}>
      <Animated.ScrollView
        ref={list}
        horizontal
        // What fits has nowhere to go, and an iPhone would let it be pulled all the same.
        alwaysBounceHorizontal={false}
        showsHorizontalScrollIndicator={false}
        overScrollMode="never"
        keyboardShouldPersistTaps="handled"
        onLayout={(event) => measured({ room: event.nativeEvent.layout.width })}
        onContentSizeChange={(width) => measured({ length: width })}
        onScroll={(event) => (scrolled.value = event.nativeEvent.contentOffset.x)}
        scrollEventThrottle={16}
        // From right to left the row is turned round, and not the way it's scrolled: each system counts that differently.
        contentContainerStyle={[{ flexDirection: forward === 1 ? "row" : "row-reverse" }, contentStyle]}
        style={styles.list}
      >
        {children}
      </Animated.ScrollView>
      {narrow > 0 && (
        <View style={[styles.ends, { borderRadius: Math.max(0, corner - 1) }]}>
          <Animated.View style={[styles.end, styles.left, dissolve(ground, 90), start]} />
          <Animated.View style={[styles.end, styles.right, dissolve(ground, 270), end]} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  clip: { overflow: "hidden", direction: "ltr", maxWidth: "100%" },
  list: { flexGrow: 0 },
  // Inside the line of what it lies on, or that would be covered as well.
  ends: { position: "absolute", inset: 1, overflow: "hidden", pointerEvents: "none" },
  end: { position: "absolute", top: 0, bottom: 0, width: FADE },
  left: { left: 0 },
  right: { right: 0 },
});

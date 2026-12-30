"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import type { PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { sideways } from "../lib/browser";
import { feel } from "../lib/feel";
import { needs, needsOnWeb } from "../lib/needs";
import { useAnswer, useSteady } from "../lib/own";
import { project, rubberband, speedOf } from "../lib/physics";
import { easeTo, springTo } from "../lib/spring";
import { useStill, useTheme } from "../theme/provider";

import type { useStrip } from "./strip";

type Key = string | number;
export type Place = { x: number; y: number; width: number; height: number };
/** What a browser has for something that's laid out. */
type Laid = { offsetLeft: number; offsetTop: number; offsetWidth: number; offsetHeight: number };
/** Whether it slides there, or is there at once. */
export type Going = "slides" | "once";

/**
 * Where a selection is, and how it gets to the next. Give each thing that can
 * be chosen `onLayout={glide.place(key)}`, straight inside of the group, and put
 * a Glide before them. `onGo` is told of each place it goes to, for a row that
 * has to scroll there as well.
 */
export function useGlide(selected: Key | null | undefined, { onGo }: { onGo?: (place: Place, how: Going) => void } = {}) {
  const { motion } = useTheme();
  const still = useStill();
  const places = useRef(new Map<Key, Place>());
  const elements = useRef(new Map<Key, Laid>());
  const listeners = useRef(new Map<Key, (event: LayoutChangeEvent) => void>());
  const latest = useRef(selected);
  const sent = useRef(0);
  /** Where a hand has sent it already, before what's chosen says so. */
  const thrown = useRef<Key | null>(null);
  const quiet = useRef(false);
  const [ready, setReady] = useState(false);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const width = useSharedValue(0);
  const height = useSharedValue(0);
  /** The same places for the other thread, which can't read what's kept here. */
  const all = useSharedValue<Record<string, Place>>({});
  /** From the first of them to the last. */
  const ends = useSharedValue<{ low: number; high: number } | null>(null);
  /** In a hand it's where the hand is, and nothing else moves it. */
  const held = useSharedValue(false);
  /** How large it's drawn: a little less while it's pressed. */
  const depth = useSharedValue(1);
  const tell = useSteady(onGo);

  const go = useCallback(
    (place: Place, how: Going) => {
      tell(place, how);
      if (held.value) return;
      const spring = { ...motion.springs.glide, still: still || how === "once" };
      x.value = springTo(place.x, spring);
      y.value = springTo(place.y, spring);
      width.value = springTo(place.width, spring);
      height.value = springTo(place.height, spring);
    },
    [motion, still, tell, held, x, y, width, height],
  );

  useLayoutEffect(() => {
    if (latest.current === selected) return;
    latest.current = selected;
    const place = selected === null || selected === undefined ? undefined : places.current.get(selected);
    const how = ready && !quiet.current ? "slides" : "once";
    quiet.current = false;
    if (!place) return setReady(false);
    sent.current = Date.now();
    // Thrown there, it's on its way with the speed of the hand.
    if (thrown.current === selected) tell(place, how);
    // Appearing is in place. Only moves slide.
    else go(place, how);
    thrown.current = null;
    setReady(true);
  }, [selected, ready, go, tell]);

  const place = (key: Key) => {
    const known = listeners.current.get(key);
    if (known) return known;
    const listen = (event: LayoutChangeEvent) => {
      const selected = latest.current ?? key;
      const before = places.current.get(selected);
      places.current.set(key, event.nativeEvent.layout);
      // A phone tells each that has moved. A browser only tells what has another size, and not the ones after it, so they're all asked.
      if (Platform.OS === "web") {
        elements.current.set(key, (event.nativeEvent as unknown as { target: Laid }).target);
        for (const [each, { offsetLeft: x, offsetTop: y, offsetWidth: width, offsetHeight: height }] of elements.current) if (width) places.current.set(each, { x, y, width, height });
      }
      const every = [...places.current.values()];
      all.value = Object.fromEntries(places.current);
      ends.value = { low: Math.min(...every.map((each) => each.x)), high: Math.max(...every.map((each) => each.x + each.width)) };
      const next = places.current.get(selected);
      if (selected !== latest.current || !next || (before && before.x === next.x && before.y === next.y && before.width === next.width && before.height === next.height)) return;
      // When only the room changes it stays with the one it's on, unless it's still on its way there.
      go(next, Date.now() - sent.current > motion.quick ? "once" : "slides");
      setReady(true);
    };
    listeners.current.set(key, listen);
    return listen;
  };
  /** Back to the one that's chosen, whatever was asked for. */
  const back = useSteady(() => {
    thrown.current = null;
    const own = latest.current === null || latest.current === undefined ? undefined : places.current.get(latest.current);
    if (own) go(own, "slides");
  });
  const arrived = useAnswer<Key | null | undefined>(selected, back);
  return {
    x,
    y,
    width,
    height,
    ends,
    all,
    held,
    depth,
    ready,
    place,
    places,
    back,
    arrived,
    /** The next one is chosen from the keyboard, so nothing moves. */
    once: () => void (quiet.current = true),
    /** A hand is about to choose this one, and has sent it there. */
    throwTo: (key: Key) => void (thrown.current = key),
  };
}

export type GlideProps = {
  glide: ReturnType<typeof useGlide>;
  /** Its face: a fill, a corner, an edge. */
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

/** How much it's squeezed by a hand, or by its own speed, that would take it past the last of them. */
const [SQUEEZE, GIVE] = [14, 0.25];

/** The selection of a group, sliding to whichever is chosen instead of jumping there. Until it has been measured it isn't there. */
export function Glide({ glide: { x, y, width, height, ends, depth, ready }, style, testID }: GlideProps) {
  const place = useAnimatedStyle(() => {
    // It can't leave its groove, so past an end it's pressed against it.
    const [before, after] = ends.value ? [ends.value.low - x.value, x.value + width.value - ends.value.high] : [0, 0];
    const less = rubberband(Math.max(before, after, 0), SQUEEZE, GIVE);
    const left = before > 0 ? x.value + before : after > 0 ? x.value - after + less : x.value;
    return { width: width.value - less, height: height.value, transform: [{ translateX: left }, { translateY: y.value }, { scale: depth.value }] };
  }, needs([x, y, width, height, ends, depth]));
  if (!ready) return null;
  return (
    // What was measured counts from the left whichever way it reads, and so has this.
    <View aria-hidden style={styles.ground}>
      <Animated.View testID={testID} style={[styles.thumb, style, place]} />
    </View>
  );
}

export type SlideOptions = {
  glide: ReturnType<typeof useGlide>;
  /** Those that can be chosen, by the names they were placed with. */
  among: readonly string[];
  /** The row they're in, if it scrolls: the ones out of sight come along. */
  strip?: ReturnType<typeof useStrip>;
  /** Which one it's over while it's in a hand, and null once it isn't. */
  onOver: (key: string | null) => void;
  onChoose: (key: string) => void;
};

/**
 * Lets the selection be taken in hand and slid over the others. It stays under
 * the finger, taking the width of whatever it's over, and let go it settles on
 * the nearest one that way. What comes back is for the usePanGesture of the one
 * that's chosen, and of no other: a finger anywhere else presses, or scrolls.
 */
export function useSlide({ glide, among, strip, onOver, onChoose }: SlideOptions) {
  const { x, width, all, held, depth, back, arrived, throwTo } = glide;
  const { at, lead } = strip ?? {};
  const { motion } = useTheme();
  const still = useStill();
  const names = among.join("\n");
  const from = useSharedValue(0);
  const pulled = useSharedValue(0);
  const scrolledAt = useSharedValue(0);
  const moved = useSharedValue(0);
  const nearest = useSharedValue<string | null>(null);

  const over = useSteady(onOver);
  const leave = useSteady((key: string | null) => {
    onOver(null);
    if (key === null) return back();
    throwTo(key);
    onChoose(key);
  });

  const [config, follow] = useMemo(() => {
    const keys = names.split("\n");
    const spots = () => {
      "worklet";
      const found: { key: string; x: number; width: number; middle: number }[] = [];
      for (const key of keys) {
        const place = all.value[key];
        if (place) found.push({ key, x: place.x, width: place.width, middle: place.x + place.width / 2 });
      }
      return found.sort((a, b) => a.middle - b.middle);
    };
    /** The one this is over, or nearest to. */
    const under = (middle: number) => {
      "worklet";
      let best: ReturnType<typeof spots>[number] | undefined;
      let least = Infinity;
      for (const spot of spots()) {
        const away = Math.abs(spot.middle - middle) - spot.width / 2;
        if (away < least) [best, least] = [spot, away];
      }
      return best;
    };
    const draw = (middle: number) => {
      "worklet";
      const found = spots();
      let [before, after] = [found[0], found[found.length - 1]];
      if (!before || !after) return;
      for (const spot of found) if (spot.middle <= middle) before = spot;
      for (let index = found.length - 1; index >= 0; index--) if (found[index]!.middle >= middle) after = found[index]!;
      // Between two it's between their widths.
      const way = after.middle - before.middle;
      const share = way > 0 && middle > before.middle && middle < after.middle ? (middle - before.middle) / way : middle >= after.middle ? 1 : 0;
      width.value = before.width + (after.width - before.width) * share;
      x.value = middle - width.value / 2;
    };
    const follow = () => {
      "worklet";
      const middle = from.value + pulled.value + (at ? at.value : 0) - scrolledAt.value;
      draw(middle);
      const spot = under(middle);
      if (!spot || spot.key === nearest.value) return;
      nearest.value = spot.key;
      feel("tick");
      scheduleOnRN(over, spot.key);
      if (lead) lead(spot);
    };
    const config = {
      ...sideways,
      // Along is its own, and up and down is still the list's.
      activeOffsetX: [-3, 3] as [number, number],
      failOffsetY: [-12, 12] as [number, number],
      onBegin: () => {
        "worklet";
        if (!still) depth.value = easeTo(motion.depth, motion.press);
      },
      onActivate: (event: PanGestureActiveEvent) => {
        "worklet";
        held.value = true;
        // Caught on its way somewhere, it's taken from there.
        const middle = x.value + width.value / 2;
        from.value = middle - event.translationX;
        pulled.value = event.translationX;
        scrolledAt.value = at ? at.value : 0;
        const spot = under(middle);
        nearest.value = spot ? spot.key : null;
        scheduleOnRN(over, nearest.value);
      },
      onUpdate: (event: PanGestureActiveEvent) => {
        "worklet";
        if (!held.value) return;
        moved.value = Date.now();
        pulled.value = event.translationX;
        follow();
      },
      onDeactivate: (event: PanGestureActiveEvent & { canceled?: boolean }) => {
        "worklet";
        if (!held.value) return;
        held.value = false;
        const thrown = event.canceled ? 0 : speedOf(event.velocityX, moved.value);
        const goal = event.canceled ? undefined : under(x.value + width.value / 2 + project(thrown, 0.99));
        if (!goal) return scheduleOnRN(leave, null);
        if (goal.key !== nearest.value) feel("tick");
        const { key } = goal;
        const spring = { damping: Math.abs(thrown) > 300 ? 0.82 : 1, still };
        // Said before it's sent, and an app may turn it down: once it's there that's asked.
        scheduleOnRN(leave, key);
        x.value = springTo(goal.x, { ...spring, velocity: thrown }, (there) => {
          "worklet";
          if (there) scheduleOnRN(arrived, key);
        });
        width.value = springTo(goal.width, { ...spring, velocity: 0 });
      },
      onFinalize: () => {
        "worklet";
        depth.value = easeTo(1, motion.release);
      },
    };
    return [config, follow] as const;
  }, [names, still, motion, at, lead, over, leave, arrived, x, width, all, held, depth, from, pulled, scrolledAt, moved, nearest]);

  // The row moves under a finger that holds still, and the selection stays with the finger.
  useAnimatedReaction(
    () => (at ? at.value : 0),
    (now, before) => {
      if (held.value && before !== null && now !== before) follow();
    },
    needsOnWeb([at, held, follow]),
  );
  return config;
}

const styles = StyleSheet.create({
  ground: { ...StyleSheet.absoluteFill, direction: "ltr", pointerEvents: "none" },
  thumb: { position: "absolute", top: 0, left: 0 },
});

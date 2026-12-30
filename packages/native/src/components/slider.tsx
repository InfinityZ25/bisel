"use client";

import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ComponentRef } from "react";
import { Platform, StyleSheet, View, type AccessibilityActionEvent, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture, type PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSequence, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { useTextScale } from "../icons/icon";
import { sideways } from "../lib/browser";
import { seeThrough } from "../lib/color";
import { feel } from "../lib/feel";
import { noOutline, useFocusRing } from "../lib/focus";
import { needs } from "../lib/needs";
import { useAnswer, useOwn, useSteady } from "../lib/own";
import { between, detent, rubberband, snap, undetent, unrubberband } from "../lib/physics";
import { attend } from "../lib/reader";
import { easeTo, springTo } from "../lib/spring";
import { useForward, useStill, useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { useField } from "./field";
import { Text } from "./text";

const [CAP, TRACK, ROW] = [20, 6, 44];
/** How far the thumb goes past its end, for a hand that's this far past it. */
const [OVER, GIVE] = [22, 0.3];

export type SliderMark = number | { value: number; label?: string };

export type SliderProps = Omit<ViewProps, "children" | "style"> & {
  value?: number;
  defaultValue?: number;
  /** On every step of the way. */
  onValueChange?: (value: number) => void;
  /** Once, when it's let go: the moment to save. */
  onValueCommit?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Writes the value with its unit, for the bubble and to be read aloud: 40 → "40 %". */
  format?: (value: number) => string;
  /** Shows the value over the thumb while it's held. A finger covers what's beside it. */
  bubble?: boolean;
  /** Places worth stopping at, with or without a word. The hand feels each go by. */
  marks?: readonly SliderMark[];
  /** Where the fill starts, when it isn't the lowest value: 0 on a scale from -50 to 50. */
  origin?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

const useStyles = makeStyles(({ colors, edges, radius }) => ({
  track: { ...edges.groove, borderRadius: 999, overflow: "hidden", position: "absolute", left: 0, right: 0, top: (ROW - TRACK) / 2, height: TRACK },
  shade: { ...StyleSheet.absoluteFill, ...edges.grooveOver, borderRadius: 999 },
  fill: { ...StyleSheet.absoluteFill, ...edges.fill, transformOrigin: "left" },
  thumb: { position: "absolute", left: 0, top: (ROW - CAP) / 2, width: CAP, height: CAP },
  grip: { ...StyleSheet.absoluteFill, ...edges.grip, borderRadius: 999 },
  halo: { position: "absolute", inset: -5, borderRadius: 999, backgroundColor: seeThrough(colors.accent, 0.18) },
  bubble: { position: "absolute", bottom: CAP + 7, alignSelf: "center", backgroundColor: colors.inverse, borderRadius: radius.item, paddingHorizontal: 8, paddingVertical: 3, transformOrigin: "50% 120%" },
  tick: { width: 1, height: 5, backgroundColor: colors.lineStrong, marginBottom: 2 },
}));

type Slide = { at: SharedValue<number>; room: SharedValue<number>; min: number; max: number; step: number; places: readonly number[]; testID?: string; disabled: boolean; leans: boolean; say: (value: number) => void; commit: (value: number) => void; arrived: (value: number) => void };

/**
 * The hand's side of a slider. It's kept apart and made once, because the value
 * changes with every step of a drag and a gesture is dear to make again.
 */
function useSlide({ at, room, min, max, step, places, testID, disabled, leans, say, commit, arrived }: Slide) {
  const still = useStill();
  const forward = useForward();
  /** How many points past its end it's being pulled. */
  const past = useSharedValue(0);
  /** What's left of the way to a finger that came down elsewhere. */
  const behind = useSharedValue(0);
  /** From 0 to 1, how much it's in a hand. */
  const taken = useSharedValue(0);
  const lean = useSharedValue(0);
  const held = useSharedValue(false);
  const said = useSharedValue(min);
  const pointer = useSharedValue(0);
  /** The distance it was taken at. */
  const grip = useSharedValue(0);
  /** Where on it the finger came down. */
  const began = useSharedValue(0);

  const [onPan, onTap] = useMemo(() => {
    const span = max - min || 1;
    const each = step / span;
    /** Few and far between, its steps are felt. */
    const coarse = () => {
      "worklet";
      return room.value * each > 14;
    };
    const valueAt = (place: number) => {
      "worklet";
      return snap(min + place * span, min, max, step);
    };
    /** What a hand at this place makes of the thumb. */
    const seat = (raw: number) => {
      "worklet";
      const inside = between(raw, 0, 1);
      const next = valueAt(inside);
      const near = (next - min) / span;
      return { next, at: coarse() ? near + detent((inside - near) / each) * each : inside, past: still ? 0 : rubberband((raw - inside) * room.value, OVER, GIVE) };
    };
    /** The other way: where the hand would be for the thumb to stand here. */
    const under = (place: number) => {
      "worklet";
      const inside = between(place, 0, 1);
      if (place !== inside) return inside + unrubberband((place - inside) * room.value, OVER, GIVE) / room.value;
      const near = (valueAt(inside) - min) / span;
      return coarse() ? near + undetent((inside - near) / each) * each : inside;
    };
    const along = (x: number) => {
      "worklet";
      const way = (x - CAP / 2) / room.value;
      return forward === 1 ? way : 1 - way;
    };
    const follow = () => {
      "worklet";
      const { next, at: place, past: over } = seat(pointer.value + grip.value);
      at.value = place;
      past.value = over;
      const before = said.value;
      if (next === before) return;
      said.value = next;
      if (next === min || next === max) feel("tap");
      else if (coarse() || places.some((mark) => (before < mark && next >= mark) || (before > mark && next <= mark))) feel("tick");
      scheduleOnRN(say, next);
    };
    const take = (x: number) => {
      "worklet";
      held.value = true;
      pointer.value = along(x);
      const drawn = at.value + behind.value + past.value / room.value;
      const onThumb = Math.abs(drawn - pointer.value) * room.value <= CAP / 2 + 12;
      // By the thumb, it keeps the distance it was taken at. Elsewhere the value is the finger's at once, and the thumb closes the distance while the finger goes on.
      grip.value = onThumb ? under(drawn) - pointer.value : 0;
      if (onThumb) behind.value = 0;
      else {
        behind.value = drawn - seat(pointer.value).at;
        behind.value = springTo(0, { response: 0.26, precision: 0.001, still });
      }
      return onThumb;
    };
    const letGo = () => {
      "worklet";
      held.value = false;
      scheduleOnRN(commit, said.value);
      past.value = springTo(0, { response: 0.32, damping: 0.62, precision: 0.1, still });
      at.value = springTo((said.value - min) / span, { response: 0.24, precision: 0.0005, still }, (there) => {
        "worklet";
        if (there) scheduleOnRN(arrived, said.value);
      });
      lean.value = springTo(0, { response: 0.3, damping: 0.6, precision: 0.05, still });
    };
    const down = () => {
      "worklet";
      taken.value = easeTo(1, 150);
    };
    const up = () => {
      "worklet";
      taken.value = easeTo(0, 150);
    };
    return [
      {
        ...sideways,
        testID,
        enabled: !disabled,
        // A finger on it may be about to scroll the page. It's the slider's once it goes along it.
        activeOffsetX: [-5, 5] as [number, number],
        failOffsetY: [-10, 10] as [number, number],
        onBegin: (event: { x: number }) => {
          "worklet";
          began.value = event.x;
          down();
        },
        onActivate: (event: PanGestureActiveEvent) => {
          "worklet";
          // From where it came down, and not from where it was sure: a gesture only counts its way from there.
          take(began.value);
          pointer.value = along(event.x);
          follow();
        },
        onUpdate: (event: PanGestureActiveEvent) => {
          "worklet";
          pointer.value = along(event.x);
          // Held still, nothing more is heard from the hand, so it's told beforehand to stand up again.
          if (leans && !still) lean.value = withSequence(springTo(between(event.velocityX / 90, -14, 14), { response: 0.2, precision: 0.05, still: false }), withDelay(80, springTo(0, { response: 0.3, damping: 0.6, precision: 0.05, still: false })));
          follow();
        },
        onDeactivate: letGo,
        onFinalize: up,
      },
      {
        ...sideways,
        testID: testID && `${testID}-tap`,
        enabled: !disabled,
        maxDuration: 100_000,
        maxDistance: 5,
        onActivate: (event: { x: number }) => {
          "worklet";
          // Taken by the thumb and let go, nothing has changed.
          if (!take(event.x)) follow();
          letGo();
        },
      },
    ];
  }, [min, max, step, places, testID, disabled, leans, still, forward, say, commit, arrived]);
  const pan = usePanGesture(onPan);
  const tap = useTapGesture(onTap);
  return { gesture: useSimultaneousGestures(pan, tap), past, behind, taken, lean, held, said };
}

/**
 * A number where the feel matters more than the figure. Press anywhere on it and
 * the thumb comes to the finger. A hand moves it exactly as it moves, past an
 * end it gives a little, and whatever else changes the value sends it there on a
 * spring.
 */
export function Slider({ value, defaultValue, onValueChange, onValueCommit, min = 0, max = 100, step = 1, format = String, bubble = false, marks, origin, disabled: off, style, "aria-label": label, accessibilityHint, onLayout, ...props }: SliderProps) {
  const [now, change] = useOwn(value, defaultValue ?? min, onValueChange);
  const { colors } = useTheme();
  const styles = useStyles();
  const still = useStill();
  const forward = useForward();
  const ring = useFocusRing();
  const large = Math.min(useTextScale(), 1.5);
  const { named, disabled, control } = useField({ "aria-label": label, accessibilityHint, disabled: off });
  const element = useRef<ComponentRef<typeof View>>(null);
  // A press on the label of its Field comes here.
  useImperativeHandle(control, () => ({ focus: () => attend(element.current) }), []);
  const span = max - min || 1;
  const share = (each: number) => (between(each, min, max) - min) / span;
  const target = share(now);
  const stops = marks?.map((mark) => (typeof mark === "number" ? { value: mark, label: undefined } : mark));
  const spots = stops?.map((stop) => stop.value).join() ?? "";
  const places = useMemo(() => (spots ? spots.split(",").map(Number) : []), [spots]);

  const latest = useRef(now);
  latest.current = now;
  const say = useSteady((next: number) => {
    latest.current = next;
    change(next);
  });
  const commit = useSteady(onValueCommit);
  /** An app may have kept it to less than was asked, and then the thumb comes back from where the hand left it. */
  const arrived = useAnswer(now, () => {
    if (held.value) return;
    said.value = now;
    at.value = springTo(target, { response: 0.36, precision: 0.0005, still });
  });
  /** How far the thumb can go, in points. */
  const room = useSharedValue(0);
  const [length, setLength] = useState(0);
  /** Where the thumb is along the way, from 0 to 1. */
  const at = useSharedValue(target);
  const { gesture, past, behind, taken, lean, held, said } = useSlide({ at, room, min, max, step, places, testID: props.testID, disabled, leans: bubble, say, commit, arrived });

  // Changed by anything but the hand on it, it glides to its new place.
  const first = useRef(true);
  useEffect(() => {
    said.value = now;
    if (first.current) first.current = false;
    else if (!held.value) at.value = springTo(target, { response: 0.36, precision: 0.0005, still });
  }, [now, target, still, at, held, said]);

  const thumb = useAnimatedStyle(() => {
    const x = (at.value + behind.value) * room.value + past.value;
    return { transform: [{ translateX: forward === 1 ? x : room.value - x }] };
  }, needs([at, behind, room, past, forward]));
  const start = origin === undefined ? null : share(origin);
  const fill = useAnimatedStyle(() => {
    const whole = room.value + CAP;
    const end = ((at.value + behind.value) * room.value + past.value + CAP / 2) / whole;
    const begin = start === null ? 0 : (start * room.value + CAP / 2) / whole;
    const [low, high] = [Math.min(begin, end), Math.max(begin, end)];
    return { transform: [{ translateX: (forward === 1 ? low : 1 - high) * whole }, { scaleX: Math.max(high - low, 0.0001) }] };
  }, needs([at, behind, room, past, start, forward]));
  // Pulled past its end the track gives a little, and thins as it stretches. In a hand it's thicker.
  const track = useAnimatedStyle(() => {
    const pull = Math.min(1, Math.abs(past.value) / 12);
    const way = past.value > 0 === (forward === 1) ? 1 : -1;
    return { transform: [{ translateX: way * pull * 0.02 * (room.value + CAP) }, { scaleX: 1 + pull * 0.04 }, { scaleY: (1 + taken.value * (still ? 0 : 1 / 3)) * (1 - pull * 0.16) }] };
  }, needs([past, taken, room, forward, still]));
  const face = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (still ? 0 : 0.1) * taken.value }] }), needs([taken, still]));
  const halo = useAnimatedStyle(() => ({ opacity: taken.value }), needs([taken]));
  const over = useAnimatedStyle(() => ({ opacity: taken.value, transform: [{ rotate: `${lean.value}deg` }, { scale: 0.9 + 0.1 * taken.value }] }), needs([taken, lean]));

  const go = (next: number) => {
    const to = snap(next, min, max, step);
    if (to === latest.current) return;
    say(to);
    commit(to);
  };
  /** A tenth of the way, or a step where there are fewer than ten: a hundred presses to cross a slider is no way in. */
  const stride = Math.max(step, snap(span / 10, 0, span, step));
  const keys: Record<string, number> = { ArrowRight: step * forward, ArrowLeft: -step * forward, ArrowUp: step, ArrowDown: -step, PageUp: stride, PageDown: -stride, Home: -span, End: span };
  return (
    <GestureDetector gesture={gesture}>
      <View
        {...props}
        {...named}
        ref={element}
        accessible
        // Not role="slider": on an iPhone that one can be found and not moved, up to React Native 0.88.
        accessibilityRole="adjustable"
        aria-disabled={disabled || undefined}
        needsOffscreenAlphaCompositing={disabled}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={now}
        aria-valuetext={format(now)}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
        onAccessibilityAction={({ nativeEvent }: AccessibilityActionEvent) => go(latest.current + (nativeEvent.actionName === "increment" ? stride : -stride))}
        onLayout={(event: LayoutChangeEvent) => {
          const next = event.nativeEvent.layout.width - CAP;
          room.value = next;
          setLength(next);
          onLayout?.(event);
        }}
        {...(Platform.OS === "web" && {
          focusable: !disabled,
          tabIndex: disabled ? -1 : 0,
          onKeyDown: (event: { nativeEvent: { key: string }; preventDefault: () => void }) => {
            const by = keys[event.nativeEvent.key];
            if (by === undefined || disabled) return;
            event.preventDefault();
            go(latest.current + by);
          },
        })}
        onFocus={ring.onFocus}
        onBlur={ring.onBlur}
        style={[fixed.box, stops && { height: ROW / 2 + 18 + (stops.some((stop) => stop.label !== undefined) ? 8 + 16 * large : 4) }, disabled && fixed.off, style, noOutline]}
      >
        {/* Until it knows how wide it is there's only the track. */}
        <Animated.View style={[styles.track, track]}>
          {length > 0 && <Animated.View style={[styles.fill, fill]} />}
          <View style={styles.shade} />
        </Animated.View>
        {stops?.map((stop) => (
          <View key={stop.value} aria-hidden style={[fixed.mark, { left: CAP / 2 + (forward === 1 ? share(stop.value) : 1 - share(stop.value)) * length - 40 }]}>
            <View style={styles.tick} />
            {stop.label !== undefined && <Text size="micro" weight="regular" tone={stop.value === now ? "ink" : "ink3"} maxFontSizeMultiplier={1.5} numberOfLines={1}>{stop.label}</Text>}
          </View>
        ))}
        {length > 0 && (
          <Animated.View testID={props.testID && `${props.testID}-thumb`} style={[styles.thumb, thumb]}>
            <Animated.View style={[StyleSheet.absoluteFill, halo]}>
              <View style={styles.halo} />
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, face]}>
              <View style={[styles.grip, ring.shown && { outlineStyle: "solid", outlineWidth: 2, outlineOffset: 2, outlineColor: colors.focus }]} />
            </Animated.View>
            {bubble && (
              <Animated.View aria-hidden style={[styles.bubble, over]}>
                <Text size="caption" weight="medium" tone="inverse" tabular numberOfLines={1} maxFontSizeMultiplier={1.5} style={fixed.figure}>{format(now)}</Text>
              </Animated.View>
            )}
          </Animated.View>
        )}
      </View>
    </GestureDetector>
  );
}

const fixed = StyleSheet.create({
  // A finger gets all of its height, and the eye only sees the middle, so it takes up less than it has.
  box: { height: ROW, marginVertical: -10, alignSelf: "stretch", direction: "ltr", ...(Platform.OS === "web" && ({ cursor: "pointer" } as object)) },
  mark: { position: "absolute", top: ROW / 2 + 8, width: 80, alignItems: "center" },
  figure: { minWidth: 20, textAlign: "center" },
  off: { opacity: 0.5 },
});

"use client";

import { memo, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, StyleSheet, View, type AccessibilityActionEvent, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, useTapGesture, type PanGestureEvent } from "react-native-gesture-handler";
import Animated, { useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from "react-native-reanimated";
import { Defs, Path, RadialGradient, Stop, Svg } from "react-native-svg";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";

import { seeThrough } from "../lib/color";
import { feel } from "../lib/feel";
import { noOutline, useFocusRing } from "../lib/focus";
import { blend, useMetal } from "../lib/metal";
import { needs, needsOnWeb } from "../lib/needs";
import { useOwn, useSteady } from "../lib/own";
import { between, detent, rubberband, snap, undetent, unrubberband } from "../lib/physics";
import { FINGER } from "../lib/press";
import * as say from "../lib/say";
import { easeTo, springTo } from "../lib/spring";
import { useForward, useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { useField } from "./field";
import { Text } from "./text";

/** The arc runs three quarters of the way round, open at the bottom. Angles are clockwise from the top. */
const SWEEP = 270;
const START = -SWEEP / 2;
/** How far a hand goes up or down to turn a knob from one end to the other. */
const TRAVEL = 200;
/** The slowest it goes, for a finger that has moved well away to one side. */
const FINE = 1 / 8;
/** How far to the side a finger has to be before it counts, and where it's as fine as it gets. */
const [ASIDE, FAR] = [48, 140];
/** Once it has gone this far along a line it isn't on its way round, whatever it does next. */
const SETTLED = 60;
/** How far it goes past an end, for a hand that is this far past it, in points. */
const [OVER, GIVE] = [70, 0.4];
/** Twice within this long is twice, in milliseconds. */
const TWICE = 350;

const round = (value: number) => {
  "worklet";
  return Math.round(value * 100) / 100;
};
const angleOf = (share: number) => {
  "worklet";
  return START + share * SWEEP;
};
/** From one angle to another, the short way round. */
const turnTo = (from: number, to: number) => {
  "worklet";
  return ((((to - from) % 360) + 540) % 360) - 180;
};
const degrees = (radians: number) => {
  "worklet";
  return (radians * 180) / Math.PI;
};

function arc(centre: number, radius: number, from: number, to: number) {
  "worklet";
  // An arc of no length isn't drawn at all; a very short one is a dot.
  const end = Math.max(to, from + 0.0004);
  const [a, b] = [(angleOf(from) * Math.PI) / 180, (angleOf(end) * Math.PI) / 180];
  return `M${round(centre + radius * Math.sin(a))} ${round(centre - radius * Math.cos(a))}A${radius} ${radius} 0 ${(end - from) * SWEEP > 180 ? 1 : 0} 1 ${round(centre + radius * Math.sin(b))} ${round(centre - radius * Math.cos(b))}`;
}

/** Everything's place, from the size alone, in points: strokes stay sharp and small knobs keep a cap you can hold. The web's own sums. */
function plan(size: number, ring: boolean, ticked: boolean) {
  const centre = size / 2;
  if (ring) {
    const width = round(between(size * 0.058, 7, 16));
    const thumb = round(between(size * 0.105, 18, 30));
    const radius = round(centre - thumb / 2 - 1);
    const tick = ticked ? round(between(size * 0.035, 4, 10)) : 0;
    const ticks = round(radius - width / 2 - between(size * 0.03, 4, 9) - tick / 2);
    return { size, centre, width, thumb, radius, tick, ticks, inner: round(ticked ? ticks - tick / 2 - 4 : radius - width / 2 - 6) };
  }
  const width = round(between(size * 0.055, 2, 6));
  const tick = ticked ? round(between(size * 0.06, 3, 8)) : 0;
  const ticks = round(centre - tick / 2);
  const radius = round(centre - width / 2 - (ticked ? tick + between(size * 0.03, 2, 5) : 0));
  return { size, centre, width, thumb: 0, radius, tick, ticks, inner: round(radius - width / 2 - between(size * 0.055, 2.5, 7)) };
}
type Plan = ReturnType<typeof plan>;

export type DialProps = Omit<ViewProps, "children" | "style"> & {
  /** "knob" is one of many on a desk. "ring" is the one thing on a card, with room in the middle. */
  look?: "knob" | "ring";
  value?: number;
  /** Where it starts, and where a double tap takes it back to. */
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  /** On every step of the way. */
  onValueChange?: (value: number) => void;
  /** Once, when it's let go: the moment to save. */
  onValueCommit?: (value: number) => void;
  /** Writes the value with its unit, for the bubble and to be read aloud: 21 → "21 °C". */
  format?: (value: number) => string;
  /** Where the light starts, when it isn't the lowest value: 0 for a balance, the present temperature for a heater. */
  origin?: number;
  /** A second place on the scale that nobody turns: the temperature it is, against the one that's wanted. */
  mark?: number;
  /** A line every so many units. The hand feels each go by. */
  ticks?: number;
  /** Shows the value over a knob while it's held. */
  bubble?: boolean;
  /** Across, in points: from 32 to 280. It never outgrows its column. A small one still has 44 for the finger. */
  size?: number;
  disabled?: boolean;
  /** In the middle of a ring: a figure, a button. */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

/** What the hand on it is doing, kept on the thread that draws. */
type Hand = {
  /** Round, by the angle; or along a line, up and down or across. A knob finds out which from the hand. */
  way: "round" | "line" | null;
  axis: "x" | "y";
  /** Where it is, from 0 to 1 and past both, and where it was taken. */
  raw: number;
  begun: number;
  /** Whether it was on its way somewhere, and whether it has been turned since. */
  going: boolean;
  meant: boolean;
  /** Whether it has moved at all, and whether it has said anything. */
  moved: boolean;
  told: boolean;
  /** Its middle, on the screen. */
  cx: number;
  cy: number;
  /** Where the finger came down, and where it was last. */
  x0: number;
  y0: number;
  x: number;
  y: number;
  angle: number;
  /** How far it has gone round the middle, and how far its direction has turned meanwhile: both together make a circle. */
  swept: number;
  turned: number;
  headingAngle: number | null;
  headingX: number;
  headingY: number;
  /** Whether it has gone far enough along its line to be sure of it. */
  settled: boolean;
};

type Turn = { place: Plan; ring: boolean; min: number; max: number; step: number; ticks?: number; origin?: number; testID?: string; disabled: boolean; now: number; say: (value: number) => void; commit: (value: number, told: boolean) => void; home: () => void };

/**
 * The hand's side of a dial. It's kept apart and made once, because the value
 * changes with every step and a gesture is dear to make again.
 */
function useTurn({ place, ring, min, max, step, ticks, origin, testID, disabled, now, say, commit, home }: Turn) {
  const still = useStill();
  const first = (between(now, min, max) - min) / (max - min || 1);
  /** Where it's turned to, from 0 to 1. */
  const at = useSharedValue(first);
  /** How far past its end it's being pulled. */
  const pull = useSharedValue(0);
  /** What's left of the way to a finger that came down elsewhere, or that crossed the middle. */
  const behind = useSharedValue(0);
  /** From 0 to 1, how much it's in a hand. */
  const taken = useSharedValue(0);
  const held = useSharedValue(false);
  const said = useSharedValue(now);
  /** Where it's going by itself, and nowhere while it's in a hand. */
  const aim = useSharedValue(first);
  const tapped = useSharedValue(0);
  const hand = useSharedValue<Hand | null>(null);
  const turned = useDerivedValue(() => at.value + behind.value + pull.value, needsOnWeb([at, behind, pull]));
  const { centre, radius, inner } = place;

  const [onPan, onTap] = useMemo(() => {
    const span = max - min || 1;
    const each = step / span;
    /** Few and far between, its steps are felt. */
    const coarse = each * SWEEP > 11;
    const length = (radius * SWEEP * Math.PI) / 180;
    const shareOf = (value: number) => {
      "worklet";
      return (between(value, min, max) - min) / span;
    };
    /** What a hand here, which may be past an end, makes of it. */
    const seat = (raw: number) => {
      "worklet";
      const inside = between(raw, 0, 1);
      const next = snap(min + inside * span, min, max, step);
      const near = shareOf(next);
      return { next, at: coarse ? near + detent((inside - near) / each) * each : inside, past: still ? 0 : rubberband((raw - inside) * length, OVER, GIVE) / length };
    };
    /** The other way: where the hand would be for it to be drawn here. */
    const under = (drawn: number) => {
      "worklet";
      const inside = between(drawn, 0, 1);
      if (drawn !== inside) return inside + unrubberband((drawn - inside) * length, OVER, GIVE) / length;
      const near = shareOf(snap(min + inside * span, min, max, step));
      return coarse ? near + undetent((inside - near) / each) * each : inside;
    };
    /** Whether a line of the scale, or the middle of a balance, was passed on the way. */
    const passed = (before: number, next: number) => {
      "worklet";
      if (origin !== undefined && next !== before && (before - origin) * (next - origin) <= 0) return true;
      return ticks !== undefined && Math.floor((next - min) / ticks + 1e-6) !== Math.floor((before - min) / ticks + 1e-6);
    };
    const tell = (next: number) => {
      "worklet";
      const before = said.value;
      if (next === before) return false;
      said.value = next;
      if (next === min || next === max) feel("tap");
      else if (coarse || passed(before, next)) feel("tick");
      scheduleOnRN(say, next);
      return true;
    };
    const follow = (raw: number, meant: boolean) => {
      "worklet";
      const { next, at: drawn, past } = seat(raw);
      at.value = drawn;
      pull.value = past;
      return meant && tell(next);
    };
    /** What's on screen catches up with a sudden change of `raw` while the hand goes on. */
    const close = (raw: number) => {
      "worklet";
      const to = seat(raw);
      const gap = at.value + behind.value + pull.value - to.at - to.past;
      behind.value = still || Math.abs(gap) < 0.002 ? 0 : gap;
      if (behind.value !== 0) behind.value = springTo(0, { response: 0.26, precision: 0.001, still });
    };
    const settle = (told: boolean) => {
      "worklet";
      at.value += behind.value;
      behind.value = 0;
      aim.value = shareOf(said.value);
      pull.value = springTo(0, { response: 0.32, damping: 0.62, precision: 0.0004, still });
      at.value = springTo(aim.value, { response: 0.24, precision: 0.0004, still });
      scheduleOnRN(commit, said.value, told);
    };
    const isCircle = (it: Hand, x: number, y: number, angle: number) => {
      "worklet";
      if (Math.hypot(x - it.headingX, y - it.headingY) >= 5) {
        const next = degrees(Math.atan2(y - it.headingY, x - it.headingX));
        if (it.headingAngle !== null) it.turned += turnTo(it.headingAngle, next);
        it.headingAngle = next;
        it.headingX = x;
        it.headingY = y;
      }
      it.swept += turnTo(it.angle, angle);
      return Math.abs(it.swept) > 32 && Math.abs(it.turned) > 32 && it.swept * it.turned > 0;
    };
    return [
      {
        testID,
        enabled: !disabled,
        // It's the hand's at once: nobody scrolls a page by its knobs.
        minDistance: 0,
        maxPointers: 1,
        onBegin: (event: PanGestureEvent) => {
          "worklet";
          const drawn = at.value + behind.value + pull.value;
          const now = (angleOf(drawn) * Math.PI) / 180;
          // Taken by its thumb, it's told where the finger is on that, and the middle is an arm's length away.
          const half = ring ? FINGER / 2 : Math.max(centre, FINGER / 2);
          const cx = event.absoluteX - (event.x - half) - (ring ? radius * Math.sin(now) : 0);
          const cy = event.absoluteY - (event.y - half) + (ring ? radius * Math.cos(now) : 0);
          const [x, y] = [event.absoluteX, event.absoluteY];
          const raw = under(drawn);
          // The rim of a small knob is under every finger there is, so only a large one is turned by it from the start.
          const rim = inner >= 36 && Math.hypot(x - cx, y - cy) > inner + 1;
          hand.value = { way: ring || rim ? "round" : null, axis: "y", raw, begun: raw, going: at.value !== aim.value, meant: false, moved: false, told: false, cx, cy, x0: x, y0: y, x, y, angle: degrees(Math.atan2(x - cx, cy - y)), swept: 0, turned: 0, headingAngle: null, headingX: x, headingY: y, settled: false };
          held.value = true;
          aim.value = -1;
          taken.value = easeTo(1, 150);
          // Caught on its way somewhere it stops, but that alone says nothing: it only takes a new value if it's turned.
          behind.value = 0;
          follow(raw, false);
        },
        onUpdate: (event: { absoluteX: number; absoluteY: number }) => {
          "worklet";
          if (!hand.value) return;
          const it = { ...hand.value, moved: true };
          const [x, y] = [event.absoluteX, event.absoluteY];
          const angle = degrees(Math.atan2(x - it.cx, it.cy - y));
          const [dx, dy] = [x - it.x0, y - it.y0];
          if (it.way === null) {
            if (Math.hypot(dx, dy) < 3) return;
            it.way = "line";
            it.axis = Math.abs(dx) > Math.abs(dy) * 1.2 ? "x" : "y";
          }
          it.meant = it.meant || !it.going || Math.hypot(dx, dy) >= 4;
          if (it.way === "round") {
            // Further from the middle the same way round is a longer way, and that's what makes it finer.
            const by = turnTo(it.angle, angle);
            it.raw += by / SWEEP;
            // Once round past an end is the same place again.
            if (it.raw > 1 + 360 / SWEEP) it.raw -= 360 / SWEEP;
            else if (it.raw < -360 / SWEEP) it.raw += 360 / SWEEP;
            // Across the middle the angle flips over: it's followed, not jumped to.
            if (Math.abs(by) > 40) close(it.raw);
          } else {
            const across = it.axis === "x";
            // There's no Shift under a thumb. Away to one side of its line, it goes slower.
            const rate = 1 - (1 - FINE) * between((Math.abs(across ? dy : dx) - ASIDE) / (FAR - ASIDE), 0, 1);
            it.raw = between(it.raw + ((across ? x - it.x : it.y - y) / TRAVEL) * rate, -0.4, 1.4);
            if (Math.abs(across ? dx : dy) > SETTLED) it.settled = true;
            if (!it.settled && isCircle(it, x, y, angle)) {
              it.way = "round";
              it.raw = it.begun + it.swept / SWEEP;
              close(it.raw);
            }
          }
          it.x = x;
          it.y = y;
          it.angle = angle;
          if (follow(it.raw, it.meant)) it.told = true;
          hand.value = it;
        },
        onFinalize: (event: { canceled?: boolean }) => {
          "worklet";
          const it = hand.value;
          if (!it) return;
          hand.value = null;
          held.value = false;
          taken.value = easeTo(0, 150);
          settle(it.told);
          // Twice in one place takes it back. A press that never moved ends as one that was called off.
          const rested = !(it.moved && event.canceled) && Math.hypot(it.x - it.x0, it.y - it.y0) < 4;
          const now = Date.now();
          const twice = rested && now - tapped.value < TWICE;
          tapped.value = rested && !twice ? now : 0;
          if (twice) scheduleOnRN(home);
        },
      },
      {
        testID: testID && `${testID}-tap`,
        enabled: !disabled,
        maxDuration: 100_000,
        // A finger on the ring, but not on its thumb, may be about to scroll the page.
        maxDistance: 8,
        onActivate: (event: { x: number; y: number }) => {
          "worklet";
          const [x, y] = [event.x - centre, event.y - centre];
          if (Math.hypot(x, y) < inner) return;
          // Pressed in the opening at the bottom it goes to the nearer end.
          const { next } = seat(between((turnTo(0, degrees(Math.atan2(x, -y))) - START) / SWEEP, 0, 1));
          settle(tell(next));
        },
      },
    ];
  }, [centre, radius, inner, ring, min, max, step, ticks, origin, testID, disabled, still, say, commit, home, at, pull, behind, taken, held, said, aim, tapped, hand]);
  const pan = usePanGesture(onPan as Parameters<typeof usePanGesture>[0]);
  const tap = useTapGesture(onTap as Parameters<typeof useTapGesture>[0]);
  return { pan, tap, at, turned, taken, held, said, aim };
}

const dialWords = { takeBack: say.takeBack, increase: say.increase, decrease: say.decrease };

/**
 * A number you turn. Drag a knob up or down, or go round it, and it follows
 * whichever you do; further to the side it's finer, and a double tap takes it
 * back. A ring has a thumb to pull along its arc.
 */
export function Dial({ look = "knob", value, defaultValue, min = 0, max = 100, step = 1, onValueChange, onValueCommit, format = String, origin, mark, ticks, bubble = false, size = look === "ring" ? 240 : 56, disabled: off, style, children, "aria-label": label, accessibilityHint, onLayout, ...props }: DialProps) {
  const ring = look === "ring";
  const t = useWords(dialWords);
  const [now, change] = useOwn(value, defaultValue ?? origin ?? min, onValueChange);
  const { named, disabled } = useField({ "aria-label": label, accessibilityHint, disabled: off });
  const { colors } = useTheme();
  const { dial } = useMetal();
  const styles = useStyles();
  const still = useStill();
  const forward = useForward();
  const focus = useFocusRing();
  const [room, setRoom] = useState(Number.POSITIVE_INFINITY);
  const span = max - min || 1;
  const share = (each: number) => (between(each, min, max) - min) / span;
  const across = Math.min(size, room);
  const place = useMemo(() => plan(across, ring, Boolean(ticks)), [across, ring, ticks]);

  const latest = useRef(now);
  latest.current = now;
  const say = useSteady((next: number) => {
    latest.current = next;
    change(next);
  });
  /** How many times it's been let go. An app that keeps the value may have refused the last one, and then it goes back. */
  const [released, setReleased] = useState(0);
  const commit = useSteady((next: number, told: boolean) => {
    if (told) onValueCommit?.(next);
    setReleased((times) => times + 1);
  });
  const go = (next: number) => {
    const to = snap(next, min, max, step);
    if (to === latest.current) return;
    say(to);
    onValueCommit?.(to);
  };
  /** Where a double tap takes it back to. */
  const usual = defaultValue ?? origin;
  const home = useSteady(() => void (usual !== undefined && go(usual)));
  const { pan, tap, at, turned, taken, held, said, aim } = useTurn({ place, ring, min, max, step, ticks, origin, testID: props.testID, disabled, now, say, commit, home });

  // Changed by anything but the hand on it, it turns to its new place. From the keyboard it's there at once.
  const target = share(now);
  const quiet = useRef(false);
  const drawn = useRef(false);
  useEffect(() => {
    if (!drawn.current) return void (drawn.current = true);
    const jump = still || quiet.current;
    quiet.current = false;
    scheduleOnUI(() => {
      "worklet";
      if (held.value) return;
      said.value = now;
      if (aim.value === target) return;
      aim.value = target;
      at.value = jump ? target : springTo(target, { response: 0.4, precision: 0.0004, still });
    });
  }, [now, target, released, still, at, held, said, aim]);
  const [source, other] = [share(origin ?? min), share(mark ?? min)];
  const from = useSharedValue(source);
  const second = useSharedValue(other);
  useEffect(() => void (from.value = springTo(source, { response: 0.4, precision: 0.0004, still })), [source, still, from]);
  useEffect(() => void (second.value = springTo(other, { response: 0.4, precision: 0.0004, still })), [other, still, second]);

  const { centre, radius, width, inner, thumb } = place;
  const arm = useAnimatedStyle(() => {
    const angle = (angleOf(turned.value) * Math.PI) / 180;
    return { transform: [{ translateX: radius * Math.sin(angle) }, { translateY: -radius * Math.cos(angle) }] };
  }, needs([turned, radius]));
  const line = useAnimatedStyle(() => ({ transform: [{ rotate: `${angleOf(turned.value)}deg` }] }), needs([turned]));
  const marked = useAnimatedStyle(() => ({ transform: [{ rotate: `${angleOf(second.value)}deg` }] }), needs([second]));
  const grown = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (still ? 0 : ring ? 0.1 : 0.04) * taken.value }] }), needs([taken, still, ring]));
  const halo = useAnimatedStyle(() => ({ opacity: taken.value }), needs([taken]));
  const over = useAnimatedStyle(() => ({ opacity: taken.value, transform: [{ scale: 0.9 + 0.1 * taken.value }] }), needs([taken]));

  /** What a swipe with a screen reader does: a step where there are few of them, and otherwise a tenth of the way. The single step is then an action of its own. */
  const many = span / step > 40;
  const stride = many ? Math.max(step, snap(span / 10, 0, span, step)) : step;
  const acts: Record<string, number> = { increment: stride, decrement: -stride, more: step, less: -step };
  const keys: Record<string, number> = { ArrowRight: step, ArrowLeft: -step, ArrowUp: step, ArrowDown: -step, PageUp: stride, PageDown: -stride, Home: -span, End: span };
  const spoken = (
    <View
      {...props}
      {...named}
      accessible
      accessibilityRole="adjustable"
      aria-disabled={disabled || undefined}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={now}
      aria-valuetext={format(now)}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }, ...(many ? [{ name: "more", label: t.increase }, { name: "less", label: t.decrease }] : []), ...(usual !== undefined ? [{ name: "home", label: t.takeBack }] : [])]}
      onAccessibilityAction={({ nativeEvent }: AccessibilityActionEvent) => {
        if (disabled) return;
        if (nativeEvent.actionName === "home") home();
        else if (acts[nativeEvent.actionName] !== undefined) go(latest.current + acts[nativeEvent.actionName]!);
      }}
      {...(Platform.OS === "web" && {
        focusable: !disabled,
        tabIndex: disabled ? -1 : 0,
        onKeyDown: (event: { nativeEvent: { key: string }; preventDefault: () => void }) => {
          const { key } = event.nativeEvent;
          const back = key === "Backspace" || key === "Delete";
          if (disabled || (!back && keys[key] === undefined)) return;
          event.preventDefault();
          quiet.current = true;
          if (back) home();
          else go(latest.current + keys[key]!);
        },
      })}
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      style={[{ position: "absolute" }, ring ? StyleSheet.absoluteFill : { inset: Math.min(0, (across - FINGER) / 2) }, fixed.taken, noOutline]}
    />
  );
  const outline = focus.shown && { outlineStyle: "solid" as const, outlineWidth: 2, outlineOffset: 2, outlineColor: colors.focus };
  return (
    <View
      needsOffscreenAlphaCompositing={disabled}
      onLayout={(event: LayoutChangeEvent) => {
        setRoom(event.nativeEvent.layout.width);
        onLayout?.(event);
      }}
      style={[fixed.box, { width: size, height: across }, !ring && outline, disabled && fixed.off, style]}
    >
      {ring ? <GestureDetector gesture={tap}>{spoken}</GestureDetector> : null}
      <Track place={place} />
      <Light {...{ place, ring, turned, from, taken }} whole={origin === undefined && !ring} butt={ring && origin !== undefined} step={ticks ? ticks / span : 0} />
      {mark !== undefined && (
        <Animated.View aria-hidden style={[StyleSheet.absoluteFill, fixed.seen, marked]}>
          <View style={[styles.second, { left: centre - 3.5, top: centre - radius - width / 2 - 2, height: width + 4 }]}>
            <View style={styles.secondLine} />
          </View>
        </Animated.View>
      )}
      {ring ? (
        <GestureDetector gesture={pan}>
          <Animated.View aria-hidden testID={props.testID && `${props.testID}-thumb`} style={[fixed.hand, fixed.taken, { left: centre - FINGER / 2, top: centre - FINGER / 2 }, arm]}>
            <Animated.View style={[{ width: thumb, height: thumb }, grown]}>
              <Animated.View style={[StyleSheet.absoluteFill, halo]}>
                <View style={styles.halo} />
              </Animated.View>
              <View style={[styles.grip, outline]} />
            </Animated.View>
          </Animated.View>
        </GestureDetector>
      ) : (
        <>
          <Animated.View aria-hidden style={[fixed.cap, { inset: centre - inner }, grown]}>
            <Cap across={2 * inner} />
            <Animated.View style={[StyleSheet.absoluteFill, line]}>
              <View style={[styles.line, { backgroundColor: dial, left: inner - Math.max(2, across * 0.035) / 2, top: Math.max(2.5, 2 * inner * 0.11), width: Math.max(2, across * 0.035), height: 2 * inner * 0.28 }]} />
            </Animated.View>
          </Animated.View>
          <GestureDetector gesture={pan}>{spoken}</GestureDetector>
          {bubble && (
            <Animated.View aria-hidden style={[fixed.over, { bottom: across + 10 }, over]}>
              <View style={styles.bubble}>
                <Text size="caption" weight="medium" tone="inverse" tabular numberOfLines={1} maxFontSizeMultiplier={1.5}>{format(now)}</Text>
              </View>
            </Animated.View>
          )}
        </>
      )}
      {ring && children !== undefined && <View style={[fixed.centre, { inset: centre - inner, borderRadius: inner, direction: forward === 1 ? "ltr" : "rtl" }]}>{children}</View>}
    </View>
  );
}

/** What it runs in: a groove, darker where its upper edge shades it. It's drawn once. */
const Track = memo(function Track({ place: { size, centre, radius, width } }: { place: Plan }) {
  const { colors } = useTheme();
  const { day } = useMetal();
  const lip = lipOf(width);
  const whole = arc(centre, radius, 0, 1);
  return (
    <Svg aria-hidden width={size} height={size} fill="none" strokeLinecap="round" style={fixed.drawn}>
      <Path d={whole} strokeWidth={width} stroke={day ? blend(colors.groove, colors.ink, 0.11) : blend(colors.groove, "#000000", 0.45)} />
      <Path d={whole} strokeWidth={round(width - lip)} transform={`translate(0 ${lip / 2})`} stroke={colors.groove} />
    </Svg>
  );
});
/** The lit upper edge of the light, and the shaded one of the groove. */
const lipOf = (width: number) => round(Math.min(1.5, width * 0.28));

const TurnedPath = /* @__PURE__ */ Animated.createAnimatedComponent(Path);

/** How much of a blurred line is there, this far from its middle: it's 1.6 widths thick, and blurred by nine tenths of one. */
const glowAt = (away: number) => 1 / (1 + Math.exp((1.7 * (away - 0.8)) / 0.9)) - 1 / (1 + Math.exp((1.7 * (away + 0.8)) / 0.9));
/** How far it reaches, in widths of the line. */
const REACH = 2.8;
/** An iPhone has no blur. So the glow is one wide line painted across with what a blur would leave, and half of a round one at each end. */
const FADES = Array.from({ length: 15 }, (_, index) => (index / 14) * 2 - 1);

type Lit = { place: Plan; ring: boolean; turned: SharedValue<number>; from: SharedValue<number>; taken: SharedValue<number>; whole: boolean; butt: boolean; step: number };

/** What's lit of it, from where it starts to where it stands. It's the only part that's drawn again as it turns. */
const Light = memo(function Light({ place: { size, centre, radius, width, tick, ticks }, ring, turned, from, taken, whole, butt, step }: Lit) {
  const { colors } = useTheme();
  const { dial } = useMetal();
  const lip = lipOf(width);
  const pad = ring ? 0 : Math.ceil(width * REACH);
  const lines = useMemo(
    () =>
      step
        ? Array.from({ length: Math.min(181, Math.floor(1 / step + 1e-6) + 1) }, (_, index) => {
            const angle = (angleOf(index * step) * Math.PI) / 180;
            const [near, far] = [ticks - tick / 2, ticks + tick / 2];
            return `M${round(centre + near * Math.sin(angle))} ${round(centre - near * Math.cos(angle))}L${round(centre + far * Math.sin(angle))} ${round(centre - far * Math.cos(angle))}`;
          })
        : [],
    [step, tick, ticks, centre],
  );
  const lit = useAnimatedProps(() => ({ d: arc(centre, radius, Math.min(turned.value, from.value), Math.max(turned.value, from.value)) }), needs([turned, from, centre, radius]));
  const passed = useAnimatedProps(() => {
    const [low, high] = [Math.min(turned.value, from.value), Math.max(turned.value, from.value)];
    return { d: high - low < 0.002 || !step ? "M0 0" : lines.slice(Math.max(0, Math.ceil(low / step - 0.02)), Math.floor(high / step + 0.02) + 1).join("") };
  }, needs([turned, from, lines, step]));
  const glow = useAnimatedStyle(() => ({ opacity: 0.5 + 0.45 * taken.value }), needs([taken]));
  const [begins, ends] = [
    useAnimatedStyle(() => ({ transform: [{ rotate: `${angleOf(Math.min(turned.value, from.value))}deg` }, { scaleX: -1 }] }), needs([turned, from])),
    useAnimatedStyle(() => ({ transform: [{ rotate: `${angleOf(Math.max(turned.value, from.value))}deg` }] }), needs([turned, from])),
  ];
  const id = useId().replace(/\W/g, "");
  const reach = REACH * width;
  // At nothing there'd be a dot of light left.
  const shown = useAnimatedStyle(() => ({ opacity: whole ? between(Math.abs(turned.value - from.value) * 60, 0, 1) : 1 }), needs([turned, from, whole]));
  return (
    <>
      {lines.length > 0 && (
        <Svg aria-hidden width={size} height={size} style={fixed.drawn}>
          <Path d={lines.join("")} stroke={colors.lineStrong} strokeWidth={1} />
        </Svg>
      )}
      <Animated.View aria-hidden style={[fixed.light, { inset: -pad }, shown]}>
        {!ring && (
          <Animated.View style={[StyleSheet.absoluteFill, glow]}>
            {[begins, ends].map((end, index) => (
              <Animated.View key={index} style={[StyleSheet.absoluteFill, end]}>
                <Svg width={reach} height={2 * reach} style={{ position: "absolute", left: pad + centre, top: pad + centre - radius - reach }}>
                  <Defs>
                    <RadialGradient id={`${id}${index}`} gradientUnits="userSpaceOnUse" cx={0} cy={reach} fx={0} fy={reach} r={reach}>
                      {FADES.slice(7).map((at) => <Stop key={at} offset={at} stopColor={dial} stopOpacity={glowAt(at * REACH)} />)}
                    </RadialGradient>
                  </Defs>
                  <Path d={`M0 0A${reach} ${reach} 0 0 1 0 ${2 * reach}Z`} fill={`url(#${id}${index})`} />
                </Svg>
              </Animated.View>
            ))}
            <Svg width={size + 2 * pad} height={size + 2 * pad} viewBox={`${-pad} ${-pad} ${size + 2 * pad} ${size + 2 * pad}`} fill="none" style={fixed.drawn}>
              <Defs>
                <RadialGradient id={`${id}g`} gradientUnits="userSpaceOnUse" cx={centre} cy={centre} fx={centre} fy={centre} r={radius + reach}>
                  {FADES.map((at) => <Stop key={at} offset={(radius + at * reach) / (radius + reach)} stopColor={dial} stopOpacity={glowAt(Math.abs(at) * REACH)} />)}
                </RadialGradient>
              </Defs>
              <TurnedPath animatedProps={lit} stroke={`url(#${id}g)`} strokeWidth={round(2 * reach)} />
            </Svg>
          </Animated.View>
        )}
        <Svg width={size + 2 * pad} height={size + 2 * pad} viewBox={`${-pad} ${-pad} ${size + 2 * pad} ${size + 2 * pad}`} fill="none" strokeLinecap={butt ? "butt" : "round"}>
          <TurnedPath animatedProps={lit} stroke={blend("#ffffff", dial, 0.78)} strokeWidth={width} />
          <TurnedPath animatedProps={lit} stroke={dial} strokeWidth={round(width - lip)} transform={`translate(0 ${lip / 2})`} />
          {lines.length > 0 && <TurnedPath animatedProps={passed} stroke={dial} strokeWidth={1} strokeLinecap="butt" />}
        </Svg>
      </Animated.View>
    </>
  );
});

/** Brushed metal is darker along one line through its middle, and it falls off to each side. React Native has no gradient that goes round, so it's wedges in wedges. */
const WEDGES = 8;
const wedge = (half: number, middle: number) => {
  const [a, b] = [((middle - half) * Math.PI) / 180, ((middle + half) * Math.PI) / 180];
  return `M50 50L${round(50 + 50 * Math.sin(a))} ${round(50 - 50 * Math.cos(a))}A50 50 0 0 1 ${round(50 + 50 * Math.sin(b))} ${round(50 - 50 * Math.cos(b))}Z`;
};
const SHEEN = Array.from({ length: WEDGES }, (_, index) => {
  const half = 90 * (1 - (index + 0.5) / WEDGES);
  return wedge(half, 135) + wedge(half, 315);
});

/** The knob itself: a bevelled edge and a flat face. The light on it stays where it is, and only the line turns. */
const Cap = memo(function Cap({ across }: { across: number }) {
  const { knob, face, day } = useMetal();
  const inset = Math.max(1.5, across * 0.07);
  return (
    <View style={[StyleSheet.absoluteFill, fixed.round, knob]}>
      <View style={[fixed.round, face, { position: "absolute", inset }]}>
        <Svg width="100%" height="100%" viewBox="0 0 100 100">
          {SHEEN.map((d) => <Path key={d} d={d} fill={day ? "#1b1a18" : "#ffffff"} fillOpacity={(day ? 0.05 : 0.07) / WEDGES} />)}
        </Svg>
      </View>
    </View>
  );
});

const useStyles = makeStyles((theme) => {
  const { colors, edges, radius } = theme;
  return {
    grip: { ...StyleSheet.absoluteFill, ...edges.grip, borderRadius: 999 },
    halo: { position: "absolute", inset: -6, borderRadius: 999, backgroundColor: seeThrough(colors.accent, 0.18) },
    bubble: { backgroundColor: colors.inverse, borderRadius: radius.item, paddingHorizontal: 8, paddingVertical: 3 },
    second: { position: "absolute", width: 7, borderRadius: 4, padding: 2, backgroundColor: colors.surface },
    secondLine: { flex: 1, borderRadius: 2, backgroundColor: colors.ink },
    line: { position: "absolute", borderRadius: 999 },
  };
});

const fixed = StyleSheet.create({
  // Clockwise is more, whichever way the words run.
  box: { maxWidth: "100%", borderRadius: 999, direction: "ltr" },
  drawn: { position: "absolute", left: 0, top: 0, pointerEvents: "none" },
  light: { position: "absolute", pointerEvents: "none" },
  seen: { pointerEvents: "none" },
  round: { borderRadius: 999 },
  cap: { position: "absolute", pointerEvents: "none" },
  hand: { position: "absolute", width: FINGER, height: FINGER, alignItems: "center", justifyContent: "center" },
  taken: Platform.OS === "web" ? ({ cursor: "grab" } as object) : {},
  over: { position: "absolute", left: -80, right: -80, alignItems: "center", pointerEvents: "none", transformOrigin: "50% 120%" },
  centre: { position: "absolute", alignItems: "center", justifyContent: "center", pointerEvents: "box-none" },
  off: { opacity: 0.5 },
});

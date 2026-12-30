"use client";

import { Fragment, memo, useEffect, useId, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, View, type AccessibilityActionEvent, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, useTapGesture, type PanGestureEvent } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from "react-native-reanimated";
import { Circle, Defs, G, Path, RadialGradient, Rect, Stop, Svg, Text as Letters, TextPath } from "react-native-svg";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";

import { useTextScale } from "../icons/icon";
import { oklchToHex } from "../lib/color";
import { feel } from "../lib/feel";
import { noOutline, useFocusRing } from "../lib/focus";
import { touch } from "../lib/haptics";
import { black, blend, cast, Hollow, layersOf, metalOf, nightOf, sheet, Soft, soot, white, type LampTone } from "../lib/metal";
import { needs, needsOnWeb } from "../lib/needs";
import { useOwn, useSteady } from "../lib/own";
import { between, detent, rubberband, snap, undetent } from "../lib/physics";
import { FINGER } from "../lib/press";
import * as say from "../lib/say";
import { easeTo, springTo } from "../lib/spring";
import { usePrefers, useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import { text as type } from "../theme/tokens";

import { useField } from "./field";
import { Text } from "./text";

/*
 * Both are drawn in ems, twenty of them high or wide. The throttle turns about
 * an axle behind the panel: its slot runs over a drum of this radius, and its
 * grip stands so far out from that. Seen from the front, a turn is a sine.
 */
const [DRUM, STEM, TILT] = [8.2, 3.4, 48];
const REACH = DRUM + STEM;
/** The arc goes round its middle, this far to each side of the top, with its grip outside the rim. */
const TURN = 112;
/** Where the grip of an arc is held, from its middle. */
const HELD = 8.65;
/** How far to the side a grip goes to get round the gate, in ems. */
const ASIDE = 1.8;
/** How far from a notch it's drawn into it, as a part of the whole way. */
const CATCH = 0.085;
/** What's round the works of a throttle, in points. */
const [EDGE, GAP] = [10, 10];

const round = (value: number) => {
  "worklet";
  return Math.round(value * 1000) / 1000;
};
const sine = (angle: number) => {
  "worklet";
  return Math.sin((angle * Math.PI) / 180);
};
const degrees = (radians: number) => {
  "worklet";
  return (radians * 180) / Math.PI;
};
const leaning = (at: number) => {
  "worklet";
  return -TILT + 2 * TILT * at;
};
/** How high above the middle the grip of the throttle is seen, in ems. */
const heightOf = (at: number) => {
  "worklet";
  return REACH * sine(leaning(at));
};
/** The other way round: how far along it is, to be seen that high. */
const alongAt = (height: number) => {
  "worklet";
  const top = heightOf(1);
  return (degrees(Math.asin(between(height, -top, top) / REACH)) + TILT) / (2 * TILT);
};
const turnTo = (from: number, to: number) => {
  "worklet";
  return ((((to - from) % 360) + 540) % 360) - 180;
};
/** An Android leaves out a scale of nothing, and with it the rest of what was asked. */
const some = (scale: number) => {
  "worklet";
  return Math.abs(scale) < 0.001 ? 0.001 : scale;
};

type Look = "throttle" | "arc";
export type LeverDetent = { value: number; /** What's written beside it. Left out, it's the value. */ label?: string };

export type LeverProps = Omit<ViewProps, "children" | "style"> & {
  /** "throttle" goes up and down over a drum. "arc" goes round a dial, as the telegraph on a ship's bridge does, and lights what it stands at. */
  look?: Look;
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  /** Notches it falls into, with what's written beside them. The hand feels each. It stands between them just as well, if the step lets it. */
  detents?: readonly LeverDetent[];
  /** It stops here on the way down, and goes on only once a hand takes it round to the side; with a screen reader, with another swipe. A press further down doesn't get past it. For reverse, or for off. */
  gate?: number;
  /** What's written at the foot of an arc, to each side of it, when the same words stand on both: "Astern" and "Ahead". */
  ends?: readonly [string, string];
  /** On every step of the way. */
  onValueChange?: (value: number) => void;
  /** Once, when it's let go. */
  onValueCommit?: (value: number) => void;
  /** As it falls into a notch: for a click. */
  onDetent?: (value: number) => void;
  /** As it comes up against the gate: for a thud. */
  onGate?: () => void;
  /** Writes the value to be read aloud. In a notch the notch's own words come first, unless these say them too. */
  format?: (value: number) => string;
  /** The colour of the line on its grip, and of what's lit where it stands. */
  tone?: LampTone;
  /** How high a throttle is, or how wide an arc, in points. An arc never outgrows its column. */
  size?: number;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** What the hand on it is doing, kept on the thread that draws. */
type Hand = {
  /** How far along a hand is that has gone from where it took hold, from 0 to 1 and past both. */
  raw: number;
  /** For a throttle: how high it was, and where the finger was then. For an arc: where its middle is, and at what angle the finger was last. */
  height: number;
  y: number;
  cx: number;
  cy: number;
  angle: number;
  /** Whether it's past the gate, and where the hand came up against it. */
  through: boolean;
  stopped: { x: number; away: number } | null;
  told: boolean;
};

type Pull = { look: Look; em: number; hold: { wide: number; tall: number }; lane: number; min: number; max: number; step: number; places: readonly number[]; gate?: number; testID?: string; disabled: boolean; first: number; say: (value: number) => void; commit: (value: number, told: boolean) => void; press: (value: number) => void; bump: () => void };

/** The hand's side of a lever, made once: the value changes with every step, and a gesture is dear to make again. */
function usePull({ look, em, hold, lane, min, max, step, places, gate, testID, disabled, first, say, commit, press, bump }: Pull) {
  const still = useStill();
  const span = max - min || 1;
  /** How far along it is, how far round the gate, and how far past its end it's being pulled. */
  const start = (between(first, min, max) - min) / span;
  const at = useSharedValue(start);
  const aside = useSharedValue(gate !== undefined && first < gate ? 1 : 0);
  const past = useSharedValue(0);
  const taken = useSharedValue(0);
  const held = useSharedValue(false);
  const said = useSharedValue(first);
  const aim = useSharedValue(start);
  const hand = useSharedValue<Hand | null>(null);
  const stood = useDerivedValue(() => at.value + past.value, needsOnWeb([at, past]));

  const [onPan, onTap] = useMemo(() => {
    const shareOf = (value: number) => {
      "worklet";
      return (between(value, min, max) - min) / span;
    };
    const notches = places.map(shareOf);
    // Close together, each holds up to half-way to the next.
    const reach = Math.min(CATCH, ...[...notches].sort((a, b) => a - b).flatMap((each, index, all) => (index ? [(each - all[index - 1]!) / 2 || CATCH] : [])));
    const shut = gate === undefined ? 0 : shareOf(gate);
    /** The notch that's nearest, if it's near enough to be drawn into. */
    const near = (place: number) => {
      "worklet";
      let best = -1;
      for (let i = 0; i < notches.length; i++) if (best < 0 || Math.abs(place - notches[i]!) < Math.abs(place - notches[best]!)) best = i;
      return best >= 0 && Math.abs(place - notches[best]!) < reach ? best : -1;
    };
    /** What a hand here makes of it: drawn towards a notch when it's near one. */
    const seat = (raw: number) => {
      "worklet";
      const inside = between(raw, 0, 1);
      const notch = near(inside);
      if (notch < 0) return { next: snap(min + inside * span, min, max, step), drawn: inside };
      const away = inside - notches[notch]!;
      const drawn = notches[notch]! + detent(away / (2 * reach)) * 2 * reach;
      return { next: Math.abs(away) < reach * 0.62 ? places[notch]! : snap(min + drawn * span, min, max, step), drawn };
    };
    /** The other way round: where the hand would be for it to stand there. */
    const under = (drawn: number) => {
      "worklet";
      const notch = near(drawn);
      return notch < 0 ? drawn : notches[notch]! + undetent((drawn - notches[notch]!) / (2 * reach)) * 2 * reach;
    };
    const tell = (next: number) => {
      "worklet";
      const before = said.value;
      if (next === before) return false;
      said.value = next;
      if (next === min || next === max) feel("tap");
      else if (places.some((place) => (before < place && next >= place) || (before > place && next <= place))) feel("tick");
      scheduleOnRN(say, next);
      return true;
    };
    return [
      {
        testID,
        enabled: !disabled,
        // The grip is the hand's at once. The rest of it scrolls the page as ever.
        minDistance: 0,
        maxPointers: 1,
        onBegin: (event: PanGestureEvent) => {
          "worklet";
          const drawn = at.value + past.value;
          at.value = drawn;
          past.value = 0;
          aim.value = -1;
          held.value = true;
          taken.value = easeTo(1, 150);
          const raw = under(drawn);
          const turned = -TURN + 2 * TURN * drawn;
          const out = (HELD + 0.8 * aside.value) * em;
          const cx = event.absoluteX - (event.x - hold.wide / 2) - out * sine(turned);
          const cy = event.absoluteY - (event.y - hold.tall / 2) + out * sine(90 - turned);
          hand.value = { raw, height: heightOf(raw), y: event.absoluteY, cx, cy, angle: degrees(Math.atan2(event.absoluteX - cx, cy - event.absoluteY)), through: gate !== undefined && said.value < gate, stopped: null, told: false };
        },
        onUpdate: (event: { absoluteX: number; absoluteY: number }) => {
          "worklet";
          if (!hand.value) return;
          const it = { ...hand.value };
          if (look === "arc") {
            const angle = degrees(Math.atan2(event.absoluteX - it.cx, it.cy - event.absoluteY));
            it.raw = between(it.raw + turnTo(it.angle, angle) / (2 * TURN), -0.4, 1.4);
            it.angle = angle;
          } else {
            const top = heightOf(1);
            const height = it.height + (it.y - event.absoluteY) / em;
            it.raw = alongAt(height) + (height - between(height, -top, top)) / (2 * top);
          }
          let to = it.raw;
          if (gate !== undefined && !it.through && it.raw < shut) {
            const here = { x: event.absoluteX, away: Math.hypot(event.absoluteX - it.cx, event.absoluteY - it.cy) };
            if (!it.stopped) {
              it.stopped = here;
              feel("thud");
              scheduleOnRN(bump);
            }
            const gone = (look === "arc" ? here.away - it.stopped.away : it.stopped.x - here.x) / (ASIDE * em);
            if (gone > 0.55) {
              it.through = true;
              aside.value = springTo(1, { response: 0.22, precision: 0.0004, still });
              feel("tap");
            } else {
              to = shut;
              aside.value = between(gone, 0, 1);
            }
          } else if (it.through && it.raw > shut + 0.004) {
            it.through = false;
            aside.value = springTo(0, { response: 0.22, precision: 0.0004, still });
          }
          if (!it.through && it.stopped && it.raw >= shut) {
            it.stopped = null;
            aside.value = springTo(0, { response: 0.22, precision: 0.0004, still });
          }
          const { next, drawn } = seat(to);
          at.value = drawn;
          const over = it.raw - to + (to - between(to, 0, 1));
          past.value = still ? 0 : rubberband(over, 0.05, 0.5);
          if (tell(next)) it.told = true;
          hand.value = it;
        },
        onFinalize: () => {
          "worklet";
          const it = hand.value;
          if (!it) return;
          hand.value = null;
          held.value = false;
          taken.value = easeTo(0, 150);
          aim.value = shareOf(said.value);
          past.value = springTo(0, { response: 0.3, damping: 0.6, precision: 0.0004, still });
          // It drops into its notch, and gives a little as it does.
          at.value = springTo(aim.value, { response: 0.2, damping: 0.6, precision: 0.0004, still });
          aside.value = springTo(gate !== undefined && said.value < gate ? 1 : 0, { response: 0.24, precision: 0.0004, still });
          scheduleOnRN(commit, said.value, it.told);
        },
      },
      {
        testID: testID && `${testID}-tap`,
        enabled: !disabled,
        maxDuration: 100_000,
        // Pressed anywhere else on it, it goes there. A finger that moves on was scrolling.
        maxDistance: 8,
        onActivate: (event: { x: number; y: number }) => {
          "worklet";
          const to = look === "arc" ? (degrees(Math.atan2(event.x - 10 * em, 10 * em - event.y)) + TURN) / (2 * TURN) : alongAt((EDGE + 10 * em - event.y) / em);
          scheduleOnRN(press, seat(to).next);
        },
      },
    ];
  }, [look, em, hold, min, max, span, step, places, gate, testID, disabled, still, say, commit, press, bump, at, aside, past, taken, held, said, aim, hand]);
  const pan = usePanGesture(onPan as Parameters<typeof usePanGesture>[0]);
  const tap = useTapGesture(onTap as Parameters<typeof useTapGesture>[0]);

  /** What a finger takes hold of, wherever that is by now. */
  const grip = useAnimatedStyle(() => {
    const turned = -TURN + 2 * TURN * stood.value;
    const out = HELD + 0.8 * aside.value;
    const [x, y] = look === "arc" ? [10 + out * sine(turned), 10 - out * sine(90 - turned)] : [lane - ASIDE * aside.value, 10 - heightOf(stood.value)];
    return { transform: [{ translateX: x * em - hold.wide / 2 }, { translateY: y * em - hold.tall / 2 }] };
  }, needs([stood, aside, look, em, hold, lane]));
  return { pan, tap, at, aside, taken, held, said, aim, stood, grip };
}

const leverWords = { increase: say.increase, decrease: say.decrease };

/**
 * A lever with some weight to it: power, speed, how much of something, with
 * notches it falls into and a gate before what's behind it. It stays where
 * it's left. For a plain amount, a Slider takes less room.
 */
export function Lever({ look = "throttle", value, defaultValue, min = 0, max = 100, step = 1, detents = none, gate, ends, onValueChange, onValueCommit, onDetent, onGate, format = String, tone = "accent", size = 260, disabled: off, style, "aria-label": label, accessibilityHint, onLayout, ...props }: LeverProps) {
  const arc = look === "arc";
  const t = useWords(leverWords);
  const [now, change] = useOwn(value, defaultValue ?? between(gate ?? 0, min, max), onValueChange);
  const { named, disabled } = useField({ "aria-label": label, accessibilityHint, disabled: off });
  const { colors } = useTheme();
  const styles = useStyles();
  const still = useStill();
  const focus = useFocusRing();
  const [room, setRoom] = useState(Number.POSITIVE_INFINITY);
  const em = (arc ? Math.min(size, room) : size) / 20;
  const span = max - min || 1;
  const share = (each: number) => (between(each, min, max) - min) / span;
  const beyond = (each: number) => gate !== undefined && each < gate;
  // An app writes its notches where it draws the lever, and they're the same ones every time.
  const written = JSON.stringify(detents);
  const kept = useMemo(() => JSON.parse(written) as LeverDetent[], [written]);
  const nearest = kept.reduce((best, each) => (Math.abs(each.value - now) < Math.abs(best - now) ? each.value : best), Number.POSITIVE_INFINITY);
  const spots = detents.map((each) => each.value).join();
  const places = useMemo(() => (spots ? spots.split(",").map(Number) : []), [spots]);
  const hold = useMemo(() => (arc ? { wide: Math.max(48, 1.8 * em), tall: Math.max(48, 2.7 * em) } : { wide: Math.max(FINGER, 5.5 * em + 8), tall: Math.max(FINGER, 2.7 * em) }), [arc, em]);
  /** How wide the drum is, and where the slot runs in it. */
  const wide = gate === undefined ? 6.4 : 6.4 + ASIDE;
  const lane = wide - 3.2;

  const letters = useLetters({ em, detents, min, max, room, rest: 2 * EDGE + 4 + wide * em + GAP + em + 6 });

  const latest = useRef(now);
  latest.current = now;
  const say = useSteady((next: number) => {
    latest.current = next;
    change(next);
    if (places.includes(next)) onDetent?.(next);
  });
  /** How many times it's been let go. An app that keeps the value may have refused the last one, and then it goes back. */
  const [released, setReleased] = useState(0);
  const commit = useSteady((next: number, told: boolean) => {
    if (told) onValueCommit?.(next);
    setReleased((times) => times + 1);
  });
  const bump = useSteady(onGate);
  /** From anywhere but a hand on the grip, the gate is a stop of its own: the next go takes it through, unless it's the same one still. */
  const admit = (next: number, same: boolean) => {
    const from = latest.current;
    return gate === undefined || next >= gate || from < gate || (from === gate && !same) ? next : gate;
  };
  const go = (asked: number, same: boolean) => {
    const before = latest.current;
    const next = admit(snap(asked, min, max, step), same);
    // A notch may lie between two steps.
    const to = places.includes(asked) && next !== gate ? asked : next;
    if (next === gate && asked < gate) {
      touch("thud");
      onGate?.();
    } else if (to !== before) touch(places.includes(to) ? "tick" : "tap");
    if (to === before) return;
    say(to);
    onValueCommit?.(to);
  };
  const press = useSteady((asked: number) => {
    const wasShut = latest.current === gate;
    // A press is no hand on the grip, and the gate holds.
    go(asked, true);
    // Already there, it shows which way is round.
    if (wasShut && beyond(asked) && !still) aside.value = springTo(0, { response: 0.4, damping: 0.4, velocity: 6, precision: 0.0004, still });
  });
  const { pan, tap, at, aside, taken, held, said, aim, stood, grip } = usePull({ look, em, hold, lane, min, max, step, places, gate, testID: props.testID, disabled, first: now, say, commit, press, bump });

  // Changed by anything but the hand on it, it goes to its new place. From the keyboard it's there at once.
  const [target, side] = [share(now), beyond(now) ? 1 : 0];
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
      at.value = jump ? target : springTo(target, { response: 0.42, damping: 0.86, precision: 0.0004, still });
      aside.value = jump ? side : springTo(side, { response: 0.42, damping: 0.86, precision: 0.0004, still });
    });
  }, [now, target, side, released, still, at, aside, held, said, aim]);

  const word = detents.find((each) => each.value === now)?.label;
  const text = format(now);
  // "Slow" is both ways on a ship, and "Slow ahead" isn't.
  const spoken = !word || text.toLowerCase().includes(word.toLowerCase()) ? text : format === String ? word : `${word}, ${text}`;
  const sorted = useMemo(() => [...places].sort((a, b) => a - b), [places]);
  /** From notch to notch, when there are any that way, and a tenth of the way when there aren't. */
  const tenth = Math.max(step, snap(span / 10, 0, span, step));
  const onwards = (way: 1 | -1) => (way === 1 ? sorted.find((each) => each > latest.current) : sorted.findLast((each) => each < latest.current)) ?? latest.current + way * tenth;
  /** Whether it can stand between two notches: then there's a way to get it there without a drag. */
  const free = places.length > 0 && sorted.some((each, index) => index > 0 && each - sorted[index - 1]! > step * 1.5);
  const keys: Record<string, () => number> = { ArrowRight: () => latest.current + step, ArrowUp: () => latest.current + step, ArrowLeft: () => latest.current - step, ArrowDown: () => latest.current - step, PageUp: () => onwards(1), PageDown: () => onwards(-1), Home: () => min, End: () => max };
  const outline = focus.shown && { outlineStyle: "solid" as const, outlineWidth: 2, outlineOffset: 2, outlineColor: colors.focus };
  const body = (
    <View
      {...props}
      {...named}
      accessible
      accessibilityRole="adjustable"
      aria-disabled={disabled || undefined}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={now}
      aria-valuetext={spoken}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }, ...(free ? [{ name: "more", label: t.increase }, { name: "less", label: t.decrease }] : []), ...(Platform.OS === "android" ? [{ name: "activate" }] : [])]}
      // Pressed twice with a screen reader, a phone would touch the middle of it, and send it there. An Android has an action for that, and nothing's done with it.
      onAccessibilityTap={stay}
      onAccessibilityAction={({ nativeEvent: { actionName } }: AccessibilityActionEvent) => {
        if (disabled) return;
        if (actionName === "increment" || actionName === "decrement") go(onwards(actionName === "increment" ? 1 : -1), false);
        else if (actionName === "more" || actionName === "less") go(latest.current + (actionName === "more" ? step : -step), false);
      }}
      {...(Platform.OS === "web" && {
        focusable: !disabled,
        tabIndex: disabled ? -1 : 0,
        onKeyDown: (event: { nativeEvent: { key: string; repeat?: boolean }; preventDefault: () => void }) => {
          const to = keys[event.nativeEvent.key];
          if (!to || disabled) return;
          event.preventDefault();
          quiet.current = true;
          go(to(), Boolean(event.nativeEvent.repeat));
        },
      })}
      onFocus={focus.onFocus}
      onBlur={focus.onBlur}
      style={[StyleSheet.absoluteFill, noOutline]}
    />
  );
  const holder = (
    <GestureDetector gesture={pan}>
      <Animated.View aria-hidden testID={props.testID && `${props.testID}-grip`} style={[fixed.hold, { width: hold.wide, height: hold.tall }, grip]} />
    </GestureDetector>
  );
  const measured = (event: LayoutChangeEvent) => {
    setRoom(event.nativeEvent.layout.width);
    onLayout?.(event);
  };
  if (arc)
    return (
      <View needsOffscreenAlphaCompositing={disabled} onLayout={measured} style={[fixed.arc, { width: size }, outline, disabled && fixed.off, style]}>
        <View style={{ height: 17.8 * em }}>
          <Face {...{ em, min, max, gate, tone, size }} detents={kept} start={ends?.[0]} end={ends?.[1]} at={nearest} />
          <Arm {...{ em, tone, stood, aside }} />
          <GestureDetector gesture={tap}>{body}</GestureDetector>
          {holder}
        </View>
      </View>
    );
  return (
    <View needsOffscreenAlphaCompositing={disabled} onLayout={measured} style={[styles.plate, fixed.throttle, { width: letters.width }, outline, disabled && fixed.off, style]}>
      <View aria-hidden style={[fixed.scene, { width: wide * em, height: 20 * em }]}>
        <Drum {...{ em, wide, lane }} shut={gate === undefined ? undefined : share(gate)} />
        <Works {...{ em, lane, tone, stood, aside, taken }} />
      </View>
      <Scale {...{ em, detents, min, max, gate, tone }} at={now} limit={letters.limit} />
      <GestureDetector gesture={tap}>{body}</GestureDetector>
      {/* It lies over all of it, where the works are, so that the grip is on top. */}
      <View style={[fixed.scene, { width: wide * em, height: 20 * em }, fixed.over]}>{holder}</View>
    </View>
  );
}

const none: readonly LeverDetent[] = [];
const stay = () => {};

/** Fine lines about as far apart as each other, that come out even between one notch and the next. */
const fine = (notches: number[]) =>
  [...new Set([0, ...notches, 1])]
    .sort((a, b) => a - b)
    .flatMap((from, index, all) => {
      const gap = (all[index + 1] ?? from) - from;
      const many = Math.max(1, Math.round(gap * 20));
      return Array.from({ length: gap ? many - 1 : 0 }, (_, line) => round(from + (gap * (line + 1)) / many));
    });

/** A drum behind an opening: it turns away from the light at both ends. The slot is cut into it, and what's behind the gate is painted. */
const Drum = memo(function Drum({ em, wide, lane, shut: gate }: { em: number; wide: number; lane: number; shut?: number }) {
  const { colors } = useTheme();
  const styles = useStyles();
  const day = metalOf(useTheme()).day;
  const slotAt = (at: number) => round(10 - DRUM * sine(leaning(at)));
  const slot = gate === undefined ? `M${lane} ${slotAt(1)}V${slotAt(0)}` : `M${lane} ${slotAt(1)}V${slotAt(gate)}H${lane - ASIDE}V${slotAt(0)}`;
  /** Where the grip stands when it's at the gate. */
  const shut = gate === undefined ? 0 : round(10 - heightOf(gate));
  // Lines on the drum, closer together the further it turns away.
  const knurls = Array.from({ length: 27 }, (_, index) => round(10 - DRUM * sine(-78 + index * 6)))
    .map((y) => `${shut && Math.abs(y - shut) < 2.2 ? "" : `M0.35 ${y}h0.9`}M${wide - 1.25} ${y}h0.9`)
    .join("");
  return (
    <>
      <View style={styles.drumLight} />
      <View style={styles.drumRing} />
      <View style={styles.drum}>
        <Svg width={wide * em} height={20 * em} viewBox={`0 0 ${wide} 20`} fill="none">
          <Path d={knurls} stroke={day ? soot(0.28) : black(0.6)} strokeWidth={0.11} />
          {gate !== undefined && (
            <>
              {/* It begins under the grip that's at the gate, and beside that one is painted which way is round. */}
              <Path d={`M0 ${round(shut + 1.6)}H${wide}V20H0Z`} fill={colors.lampBad} fillOpacity={0.22} />
              <Path d={`M1.85 ${shut - 0.5}H1.5Q1 ${shut - 0.5} 1 ${shut}V${round(shut + 1.05)}M0.5 ${round(shut + 0.6)}l0.5 0.55l0.5 -0.55`} stroke={day ? colors.bad : colors.lampBad} strokeWidth={0.24} strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}
          <Path d={slot} stroke={white(day ? 0.9 : 0.2)} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
          <Path d={slot} stroke={day ? oklchToHex(0.26, 0.006, 80) : oklchToHex(0.09, 0.004, 260)} strokeWidth={1.3} strokeLinecap="round" strokeLinejoin="round" />
        </Svg>
      </View>
    </>
  );
});

type Moving = { em: number; tone: LampTone; stood: SharedValue<number>; aside: SharedValue<number> };

/** How far apart the ribs of a grip are, in ems, and how much of them there is. */
const [RIB, RIBS] = [0.36, 5.5];

/** The stem, its shadow and its grip: every one is a picture that's moved, and nothing's drawn again. */
const Works = memo(function Works({ em, lane, tone, stood, aside, taken }: Moving & { lane: number; taken: SharedValue<number> }) {
  const theme = useTheme();
  const styles = useStyles();
  const { lean } = metalOf(theme);
  const night = metalOf(nightOf(theme));
  const still = useStill();
  const stem = useAnimatedStyle(() => {
    const angle = leaning(stood.value);
    return { transform: [{ translateX: -ASIDE * aside.value * em }, { translateY: -DRUM * sine(angle) * em }, { scaleY: some(-STEM * sine(angle)) }] };
  }, needs([stood, aside, em]));
  const grip = useAnimatedStyle(() => ({ transform: [{ translateX: -ASIDE * aside.value * em }, { translateY: -heightOf(stood.value) * em }, { scale: 1 + (still ? 0 : 0.03) * taken.value }] }), needs([stood, aside, taken, still, em]));
  // What's further from the panel throws its shadow further.
  const shade = useAnimatedStyle(() => ({ transform: [{ translateX: -ASIDE * aside.value * em }, { translateY: (-heightOf(stood.value) + 1.7 * sine(90 - leaning(stood.value)) - 0.3) * em }] }), needs([stood, aside, em]));
  const ribs = useAnimatedStyle(() => ({ transform: [{ translateY: leaning(stood.value) * -0.021 * em }] }), needs([stood, em]));
  const lines = Array.from({ length: Math.ceil(RIBS / RIB) }, (_, index) => index * RIB);
  return (
    <View style={{ position: "absolute", left: lane * em, top: 10 * em }}>
      <Animated.View style={[styles.stem, { left: -0.42 * em, width: 0.84 * em, height: em }, stem]} />
      <Animated.View style={[fixed.part, { left: (-2.6 + lean) * em, top: -1.3 * em }, shade]}>
        <Soft width={5.2 * em} height={2.6 * em} round={0.8 * em} blur={0.5 * em} color="#000000" strength={0.42} />
      </Animated.View>
      <Animated.View style={[styles.grip, { left: -2.75 * em, top: -1.35 * em, width: 5.5 * em, height: 2.7 * em, borderRadius: 0.7 * em }, cast(0.2 * em, 0.35 * em, -0.05 * em, black(0.5)), grip]}>
        {/* A line across its caps, to read it by. */}
        <View style={{ position: "absolute", left: 0, right: 0, top: "46%", height: "8%", backgroundColor: night.lamp(tone) }} />
        <View style={[fixed.rubber, { left: 0.72 * em, right: 0.72 * em }]}>
          <Animated.View style={[{ position: "absolute", left: 0, top: -1.4 * em }, ribs]}>
            <Svg width={4.1 * em} height={RIBS * em} viewBox={`0 0 4.1 ${RIBS}`}>
              <Rect width={4.1} height={RIBS} fill={oklchToHex(0.27, 0.006, 260)} />
              {lines.map((y) => (
                <Fragment key={y}>
                  <Rect y={y} width={4.1} height={0.07} fill={oklchToHex(0.36, 0.006, 260)} />
                  <Rect y={y + 0.24} width={4.1} height={0.12} fill={oklchToHex(0.1, 0.004, 260)} />
                </Fragment>
              ))}
            </Svg>
          </Animated.View>
          {/* The light stays where it is while the rubber turns under it. */}
          <View style={[StyleSheet.absoluteFill, styles.rubberLight]} />
        </View>
      </Animated.View>
    </View>
  );
});

type Marked = { em: number; detents: readonly LeverDetent[]; min: number; max: number; gate?: number; tone: LampTone; /** The notch it stands at, or the nearest. */ at: number };

/**
 * How large the words beside a throttle get, and how wide the plate has to be
 * for them. They grow for as long as there's room between one notch and the
 * next, and between the drum and the end of the column.
 */
function useLetters({ em, detents, min, max, room, rest }: Pick<Marked, "em" | "detents" | "min" | "max"> & { room: number; rest: number }) {
  const scale = useTextScale();
  const tops = detents.map((each) => -heightOf((between(each.value, min, max) - min) / (max - min || 1)) * em).sort((a, b) => a - b);
  const most = between(Math.min(scale, ...tops.slice(1).map((top, index) => (top - tops[index]!) / 16)), 1, 2.5);
  const longest = 1.04 * type.caption.fontSize * Math.max(0, ...detents.map((each) => widthOf(each.label ?? String(each.value))));
  const width = Math.ceil(rest + longest * most) + 2;
  return { width, limit: longest && room < width ? between((room - rest - 2) / longest, 1, most) : most };
}

/** What's written beside a throttle. */
function Scale({ em, detents, min, max, gate, tone, at, limit }: Marked & { limit: number }) {
  const theme = useTheme();
  const { colors } = theme;
  const lamp = metalOf(theme).lamp(tone);
  const share = (value: number) => (between(value, min, max) - min) / (max - min || 1);
  return (
    <View aria-hidden style={[fixed.scale, { height: 20 * em }]}>
      {fine(detents.map((each) => share(each.value))).map((each) => <View key={each} style={{ position: "absolute", start: 0, top: (10 - heightOf(each)) * em, width: 0.5 * em, height: 1, backgroundColor: colors.ink3, opacity: 0.7 }} />)}
      {detents.map((each) => {
        const on = each.value === at;
        const words = each.label ?? String(each.value);
        return (
          <View key={each.value} style={[fixed.label, { top: (10 - heightOf(share(each.value))) * em }]}>
            {/* A longer line where there's a notch. */}
            <View style={[{ width: em, height: 2, borderRadius: 1, backgroundColor: on ? lamp : colors.ink2 }, on && cast(0, 4, 0, blend(lamp, `${lamp.slice(0, 7)}00`, 0.4))]} />
            <Text size="caption" weight={on ? "semibold" : "regular"} tone={on ? "ink" : gate !== undefined && each.value < gate ? "bad" : "ink2"} numberOfLines={1} maxFontSizeMultiplier={limit} style={fixed.word}>{words}</Text>
          </View>
        );
      })}
    </View>
  );
}

const pointAt = (radius: number, angle: number, em = 1) => `${round((10 + radius * sine(angle)) * em)} ${round((10 - radius * sine(90 - angle)) * em)}`;
/** A stretch of the face, between where its words begin and the rim. */
const sector = (from: number, to: number) => `M${pointAt(6.9, from)}A6.9 6.9 0 0 1 ${pointAt(6.9, to)}L${pointAt(3, to)}A3 3 0 0 0 ${pointAt(3, from)}Z`;

/** A housing with a face let into it: enamel, with a lamp behind each place it can stand. */
const Face = memo(function Face({ em, detents, min, max, gate, start, end, tone, size, at }: Marked & { start?: string; end?: string; size: number }) {
  const theme = useTheme();
  const styles = useStyles();
  const id = useId().replace(/\W/g, "");
  const { colors } = theme;
  const metal = metalOf(theme);
  const { day } = metal;
  const lamp = metal.lamp(tone);
  const least = between(190 / size, 0.6, 0.9);
  const places = detents.map((each) => ({ ...each, angle: -TURN + (2 * TURN * (between(each.value, min, max) - min)) / (max - min || 1) })).sort((a, b) => a.angle - b.angle);
  const nearest = places.findIndex((each) => each.value === at);
  const ends = start !== undefined && end !== undefined ? [start, end] : null;
  const edges = places.map((each, index) => [index ? (places[index - 1]!.angle + each.angle) / 2 : each.angle - 14, index < places.length - 1 ? (each.angle + places[index + 1]!.angle) / 2 : each.angle + 14] as const);
  /** What no notch takes, at the bottom. */
  const foot = edges.length > 0 && edges.at(-1)![1] < 160 ? ([edges.at(-1)![1], edges[0]![0] + 360] as const) : null;
  const dark = day ? oklchToHex(0.3, 0.008, 80) : oklchToHex(0.12, 0.005, 260);
  const enamel = day ? colors.metalFace : blend(colors.canvas, "#ffffff", 0.05);
  const lit = edges[nearest];
  return (
    <View aria-hidden style={fixed.drawn}>
      <View style={[styles.housing, { left: 2.2 * em, top: 2.2 * em, width: 15.6 * em, height: 15.6 * em }]} />
      <Svg width={20 * em} height={17.8 * em} viewBox="0 0 20 17.8" style={fixed.drawn}>
        <Defs>
          {/* Glass over it: a sheet of light along the side the sun is on. */}
          <RadialGradient id={`${id}s`} gradientUnits="userSpaceOnUse" cx={10} cy={18.8} r={17.4} fx={10} fy={18.8}>
            <Stop offset={0.74} stopColor="#ffffff" stopOpacity={0} />
            <Stop offset={0.96} stopColor="#ffffff" stopOpacity={day ? 0.55 : 0.13} />
          </RadialGradient>
        </Defs>
        <Circle cx={10} cy={10 + 1.4 / em} r={7.1} fill={metal.light} />
        <Circle cx={10} cy={10} r={7.1 + 0.5 / em} fill={dark} stroke={day ? soot(0.22) : black(0.75)} strokeWidth={1 / em} />
        {foot && (ends ? [[foot[0], 180], [180, foot[1]]] : [foot]).map(([from, to]) => <Path key={from} d={sector(from!, to!)} fill={colors.metal} stroke={dark} strokeWidth={0.14} />)}
        {foot && !ends && [8.4, 11.6].map((x) => <Circle key={x} cx={x} cy={15.1} r={0.26} fill={colors.metalHigh} stroke={colors.metalRing} strokeWidth={0.06} />)}
        {places.map((each, index) => index !== nearest && <Path key={each.value} d={sector(...edges[index]!)} fill={gate !== undefined && each.value < gate ? blend(enamel, colors.lampBad, day ? 0.16 : 0.14) : enamel} stroke={dark} strokeWidth={0.14} />)}
        {/* By night the one that's lit lights the next ones a little as well. */}
        {lit && !day && layersOf(0.8, 24).map(({ out, alpha }) => out > 0 && <Path key={out} d={sector(...lit)} fill="none" stroke={lamp} strokeOpacity={alpha} strokeWidth={2 * out * 0.28 + 0.14} strokeLinejoin="round" />)}
        {lit && <Path d={sector(...lit)} fill={blend(lamp, "#ffffff", day ? 0.2 : 0.4)} stroke={dark} strokeWidth={0.14} />}
        {/* Written at their own size: letters one unit tall would be spaced by whole units. */}
        <G transform={`scale(${1 / em})`}>
          {foot && ends && [180, foot[0]].map((from, index) => <Word key={from} em={em} id={`${id}e${index}`} from={from} to={index ? 180 : foot[1]} least={least}>{ends[index]!}</Word>)}
          {places.map((each, index) => <Word key={each.value} em={em} id={`${id}w${index}`} from={edges[index]![0]} to={edges[index]![1]} least={least} on={index === nearest}>{each.label ?? String(each.value)}</Word>)}
        </G>
        <Circle cx={10} cy={10} r={7.1} fill={`url(#${id}s)`} />
        <Hollow id={`${id}h`} cx={10} cy={10} r={7.1} y={4 / em} blur={3.5 / em} spread={-2 / em} color={day ? "#1b1a18" : "#000000"} strength={day ? 0.3 : 0.75} />
      </Svg>
    </View>
  );
});

/** The arm: a pointer inside of the glass, and a grip outside of the rim. It turns as one. */
const Arm = memo(function Arm({ em, tone, stood, aside }: Moving) {
  const theme = useTheme();
  const styles = useStyles();
  const id = useId().replace(/\W/g, "");
  const metal = metalOf(theme);
  const { colors } = theme;
  const night = metalOf(nightOf(theme));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${-TURN + 2 * TURN * stood.value}deg` }] }), needs([stood]));
  const out = useAnimatedStyle(() => ({ transform: [{ translateY: -0.8 * aside.value * em }] }), needs([aside, em]));
  const whole = { position: "absolute", left: 0, top: 0, width: 20 * em, height: 20 * em } as const;
  return (
    <View aria-hidden style={fixed.drawn}>
      <View style={[whole, { left: metal.lean * 0.5 * em, top: 0.35 * em }]}>
        <Animated.View style={[whole, turn]}>
          <Soft width={1.8 * em} height={3.2 * em} round={0.9 * em} blur={0.24 * em} color="#000000" strength={0.4} style={{ left: 9.1 * em, top: 0 }} />
          <Soft width={0.6 * em} height={2.2 * em} blur={0.22 * em} color="#000000" strength={0.4} style={{ left: 9.7 * em, top: 7.7 * em }} />
        </Animated.View>
      </View>
      <Animated.View style={[whole, turn]}>
        <Svg width={1.1 * em} height={2.8 * em} viewBox="0 0 1.1 2.8" style={{ position: "absolute", left: 9.45 * em, top: 7.2 * em }}>
          <Path d="M0.55 0L1.1 1.176H0.792V2.8H0.308V1.176H0Z" fill={metal.lamp(tone)} />
        </Svg>
        {/* Where it comes over the rim to be held. */}
        <View style={[styles.neck, { left: 9.6 * em, top: 1.8 * em, width: 0.8 * em, height: 1.5 * em, borderRadius: 0.2 * em }]} />
        <Animated.View style={[styles.knob, { left: 9.1 * em, width: 1.8 * em, height: 2.7 * em, borderTopLeftRadius: 0.9 * em, borderTopRightRadius: 0.9 * em, borderBottomLeftRadius: 0.5 * em, borderBottomRightRadius: 0.5 * em }, out]}>
          <View style={{ position: "absolute", left: 0, right: 0, top: "58%", height: "12%", backgroundColor: night.lamp(tone) }} />
          <View style={[styles.collar, { top: "82%" }]} />
          <View style={[StyleSheet.absoluteFill, styles.knobLight]} />
        </Animated.View>
      </Animated.View>
      <Soft width={2.6 * em} height={2.6 * em} round={1.3 * em} blur={2.5} color="#000000" strength={0.35} style={{ left: 8.7 * em + 3 * metal.lean, top: 8.7 * em + 2 }} />
      <Svg width={2.6 * em + 2} height={2.6 * em + 2} viewBox={`0 0 ${2.6 * em + 2} ${2.6 * em + 2}`} style={{ position: "absolute", left: 8.7 * em - 1, top: 8.7 * em - 1 }}>
        <Defs>
          <RadialGradient id={`${id}k`} cx={0.5} cy={0.26} r={0.89} fx={0.5} fy={0.26}>
            <Stop offset={0} stopColor={blend(colors.metalHigh, "#ffffff", 0.3)} />
            <Stop offset={0.55} stopColor={colors.metal} />
            <Stop offset={1} stopColor={colors.metalLow} />
          </RadialGradient>
        </Defs>
        <Circle cx={1.3 * em + 1} cy={1.3 * em + 1} r={1.3 * em + 0.5} fill={`url(#${id}k)`} stroke={colors.metalRing} strokeWidth={1} />
      </Svg>
    </View>
  );
});

/** About how wide something is when it's written, in its own ems: near enough to find it a place. */
const widthOf = (text: string) => [...text].reduce((sum, char) => sum + (/[.,:;'’!\s]/.test(char) ? 0.23 : /[iljI]/.test(char) ? 0.3 : /[-ftr]/.test(char) ? 0.42 : /[mwMW]/.test(char) ? 0.9 : /[A-Z]/.test(char) ? 0.68 : /[\d…]/.test(char) ? 0.63 : 0.58), 0);
/** How large words are on the face. */
const LARGE = 1.08;
type Line = { text: string; radius: number };
/**
 * How a text gets into its sector: smaller and further out, where there's more
 * room, then in two lines, and in the end without its end. `wide` is the angle
 * it has, `least` how small it can get and still be read, and `most` how large
 * someone's letters let it be.
 */
function fitted(text: string, wide: number, low: boolean, least: number, most: number): { size: number; lines: Line[] } {
  // As much as there is at the feet of its letters, with a little to spare.
  const room = (radius: number) => (wide * Math.PI * (radius - 0.25)) / 180 - 0.3;
  const sizeOf = (lines: Line[]) => Math.min(lines.length > 1 ? 0.92 : most, ...lines.map((line) => room(line.radius) / widthOf(line.text)));
  // Under the middle, the line that's read first is the one nearer to it.
  const pair = (first: string, second: string) => [{ text: first, radius: low ? 4.75 : 5.7 }, { text: second, radius: low ? 5.7 : 4.75 }];
  const ways = [
    [{ text, radius: low ? 5.3 : 4.75 }],
    [{ text, radius: low ? 5.7 : 5.3 }],
    ...[...text.matchAll(/\s/g)].map(({ index }) => pair(text.slice(0, index), text.slice(index + 1))),
  ];
  // The first that's as large as they come, or else the one that comes nearest.
  const best = ways.reduce((one, other) => (sizeOf(other) > sizeOf(one) + 0.001 ? other : one));
  const size = round(Math.max(sizeOf(best), least));
  const cut = (line: Line) => {
    let { text } = line;
    if (widthOf(text) * size <= room(line.radius) + 0.01) return line;
    while (text && widthOf(`${text}…`) * size > room(line.radius)) text = text.slice(0, -1);
    return { ...line, text: `${text}…` };
  };
  return { size, lines: best.map(cut) };
}

/** Written round the face, between two angles: over the top it goes clockwise, and below the middle the other way, so that nothing is upside down. */
function Word({ em, id, from, to, least, on, children }: { em: number; id: string; from: number; to: number; least: number; on?: boolean; children: string }) {
  const theme = useTheme();
  const { boldText } = usePrefers();
  const { colors, fonts } = theme;
  const { day } = metalOf(theme);
  const grown = between(useTextScale(), 1, 1.5);
  const angle = (from + to) / 2;
  const low = Math.abs(angle) > 100;
  const { size, lines } = fitted(children, to - from, low, least, LARGE * grown);
  const [begin, end] = low ? [angle + 60, angle - 60] : [angle - 60, angle + 60];
  const ink = !on ? colors.ink2 : day ? oklchToHex(0.2, 0.01, 80) : oklchToHex(0.16, 0.01, 260);
  return lines.map(({ text, radius: middle }, index) => {
    // The path is under their feet, and it's their middle that has a place: that's where they stand as far apart as they should.
    const radius = round(middle + (low ? 0.35 : -0.35) * size);
    return (
      <Fragment key={index}>
        <Defs>
          <Path id={`${id}-${index}`} d={`M${pointAt(radius, begin, em)}A${radius * em} ${radius * em} 0 0 ${low ? 0 : 1} ${pointAt(radius, end, em)}`} />
        </Defs>
        <Letters {...fonts[boldText ? "bold" : "semibold"]} fontSize={round(size * em)} letterSpacing={round(0.58 * size * em * (radius / middle - 1))} fill={ink} textAnchor="middle">
          <TextPath href={`#${id}-${index}`} startOffset="50%">{text}</TextPath>
        </Letters>
      </Fragment>
    );
  });
}

const useStyles = makeStyles((theme) => {
  const { colors, radius } = theme;
  const metal = metalOf(theme);
  const night = nightOf(theme).colors;
  const { day } = metal;
  const drum = day ? colors.metalFace : blend(colors.metal, "#000000", 0.12);
  return {
    plate: { ...metal.plate, borderRadius: radius.card },
    housing: { ...metal.rim, position: "absolute", borderRadius: 999 },
    drumLight: { position: "absolute", left: 0, right: 0, bottom: -2, height: 2 * radius.item, borderBottomLeftRadius: radius.item, borderBottomRightRadius: radius.item, backgroundColor: metal.light },
    drumRing: { position: "absolute", inset: -1, borderWidth: 1, borderColor: day ? soot(0.28) : black(0.8), borderRadius: radius.item },
    drum: {
      ...sheet(180, [[blend(drum, "#000000", 0.54)], [blend(drum, "#000000", 0.22), 0.12], [drum, 0.34], [day ? "#ffffff" : blend(drum, "#ffffff", 0.12), 0.43], [drum, 0.54], [blend(drum, "#000000", 0.28), 0.87], [blend(drum, "#000000", 0.62)]]),
      ...StyleSheet.absoluteFill,
      borderRadius: radius.item - 1,
      overflow: "hidden",
    },
    stem: { ...sheet(90, [[blend(colors.metalLow, "#000000", 0.25)], [blend(colors.metalHigh, "#ffffff", 0.2), 0.36], [colors.metal, 0.62], [blend(colors.metalLow, "#000000", 0.3)]]), position: "absolute", top: 0, transformOrigin: "50% 0" },
    // Rubber, dark by day as well.
    grip: { ...sheet(180, [[blend(night.metalLow, "#000000", 0.2)], [blend(night.metalHigh, "#ffffff", 0.34), 0.26], [night.metal, 0.54], [blend(night.metalLow, "#000000", 0.45)]]), position: "absolute", borderWidth: 0.5, borderColor: black(0.55) },
    rubberLight: sheet(180, [[black(0.55)], [white(0.05), 0.14], [white(0.36), 0.27], [white(0.06), 0.46], [black(0.2), 0.66], [black(0.72)]]),
    neck: { ...sheet(90, [[colors.metalLow], [blend(colors.metalHigh, "#ffffff", 0.2), 0.38], [blend(colors.metalLow, "#000000", 0.25)]]), position: "absolute", borderWidth: 0.5, borderColor: colors.metalRing },
    knob: { position: "absolute", top: 0, overflow: "hidden", backgroundColor: oklchToHex(0.27, 0.006, 260), borderWidth: 0.5, borderColor: black(0.6) },
    collar: { position: "absolute", left: 0, right: 0, bottom: 0, backgroundColor: blend(night.metal, "#ffffff", 0.45) },
    knobLight: sheet(90, [[black(0.55)], [white(0.42), 0.3], [white(0.05), 0.58], [black(0.5)]]),
  };
});

const fixed = StyleSheet.create({
  // As high as what's on it, whatever stands beside it. The words are at the end of it, whichever that is.
  throttle: { flexDirection: "row", alignSelf: "flex-start", maxWidth: "100%", gap: GAP, padding: EDGE, paddingEnd: EDGE + 4 },
  arc: { maxWidth: "100%", borderRadius: 999, direction: "ltr" },
  // What's drawn doesn't turn round with the words.
  scene: { direction: "ltr" },
  over: { position: "absolute", start: EDGE, top: EDGE, pointerEvents: "box-none" },
  hold: { position: "absolute", left: 0, top: 0, ...(Platform.OS === "web" && ({ cursor: "grab" } as object)) },
  drawn: { position: "absolute", left: 0, top: 0, pointerEvents: "none" },
  part: { position: "absolute" },
  rubber: { position: "absolute", top: 0, bottom: 0, overflow: "hidden", borderLeftWidth: 1, borderRightWidth: 1, borderColor: black(0.5) },
  scale: { flex: 1, pointerEvents: "none" },
  label: { height: 0, flexDirection: "row", alignItems: "center", gap: 6 },
  word: { flexShrink: 1 },
  off: { opacity: 0.5 },
});

"use client";

import { memo, useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture, type PanGestureActiveEvent, type PanGestureEvent } from "react-native-gesture-handler";
import Animated, { defineAnimation, Easing, ReduceMotion, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withTiming, type AnimationObject, type SharedValue } from "react-native-reanimated";
import { Circle, Defs, G, LinearGradient, Path, RadialGradient, Stop, Svg } from "react-native-svg";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";

import { useTextScale } from "../icons/icon";
import { announce } from "../lib/announce";
import { oklchToHex, seeThrough } from "../lib/color";
import { touch } from "../lib/haptics";
import { black, blend, cast, metalOf, sheet, Soft, soot, white, type LampTone } from "../lib/metal";
import { needs, needsOnWeb } from "../lib/needs";
import { useOwn, useSteady } from "../lib/own";
import { between, project, rubberband, speedOf } from "../lib/physics";
import { FINGER, Press, type PressProps } from "../lib/press";
import * as say from "../lib/say";
import { easeTo, springTo } from "../lib/spring";
import { useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { useField } from "./field";
import { Text } from "./text";

/*
 * A plate six ems wide. The box over the switch is so wide, so long and so deep,
 * the eye is so far away, and it looks so far below the hinge. A phone can't turn
 * a box as one thing, so where each corner is seen is worked out here, in the
 * web's own sums, and the six sides are drawn between them.
 */
const [WIDE, LONG, DEEP, EYE, LOOK] = [4.4, 6.1, 2, 34, 1.5];
/** Where the hinge is on the plate, and the switch. */
const [HINGE, SWITCH] = [1.5, 4.5];
/** How long the lip is, and how far it stands away from the box. */
const [LIP, FLARE] = [0.7, 24];
/** Where it stays open by itself, and as far as it goes, in degrees. */
const [UP, MOST] = [112, 124];
/** How far the end of the switch goes to each side. */
const BAT = 2.1;
/** What the open cover needs above the plate, as a part of its width. */
const ROOM = 0.76;
/** How far above the plate it's drawn, in ems. */
const ABOVE = 4.7;

const radians = (angle: number) => {
  "worklet";
  return (angle * Math.PI) / 180;
};
/** How far below the hinge something so far along the box is seen, turned so far. */
const seenAt = (angle: number, along: number) => {
  "worklet";
  const [sin, cos] = [Math.sin(radians(angle)), Math.cos(radians(angle))];
  return LOOK + (along * cos - DEEP * sin - LOOK) * (EYE / (EYE - along * sin - DEEP * cos));
};
/** The other way round: how far it's turned for that to be seen there. */
const turnedTo = (seen: number, along: number) => {
  "worklet";
  let [low, high] = [0, MOST];
  for (let i = 0; i < 18; i++) {
    const middle = (low + high) / 2;
    if (seenAt(middle, along) > seen) low = middle;
    else high = middle;
  }
  return low;
};

type Falling = AnimationObject<number> & { velocity: number; last: number; down: boolean };
/** It has weight and a spring in its hinge: slow to set off, and it lands with a clack and gives a little. */
function fall(speed: number | undefined, landed: () => void): number {
  "worklet";
  return defineAnimation<Falling>(0 as unknown as Falling, () => {
    "worklet";
    return {
      // Nowhere, for now: Reanimated doesn't start what's already where this says, and a cover pulled right down would never be told that it's shut.
      current: Number.NaN,
      velocity: 0,
      last: 0,
      down: false,
      reduceMotion: false,
      onStart: (animation: Falling, value: number, now: number, previous: Falling | null) => {
        animation.current = value;
        animation.velocity = speed ?? previous?.velocity ?? 0;
        animation.last = now;
      },
      onFrame: (animation: Falling, now: number) => {
        let left = Math.min(Math.max(now - animation.last, 0), 64) / 1000;
        animation.last = now;
        for (; left > 0; left -= 1 / 240) {
          const step = Math.min(left, 1 / 240);
          animation.velocity -= (900 * Math.sin(radians(animation.current!)) + 300) * step;
          animation.current! += animation.velocity * step;
          if (animation.current! > 0) continue;
          if (!animation.down) landed();
          animation.down = true;
          animation.current = 0;
          animation.velocity *= -0.27;
          if (animation.velocity <= 24) return true;
        }
        return false;
      },
    } as unknown as Falling;
  }) as unknown as number;
}

/** The switch snaps over: it holds back, and then it's there. */
const snapOver = Easing.bezier(0.7, -0.05, 0.3, 1.35);

export type GuardedSwitchProps = Omit<PressProps, "children" | "onPress" | "role" | "sinks" | "tint" | "hover" | "wide" | "felt" | "style"> & {
  /** Engraved on the plate. Say what happens: "Cut the power". */
  label?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  /** "glass" lets you see how the switch stands. "striped" is metal, for what's worse. */
  cover?: "glass" | "striped";
  /** The colour of the glass, and of the lamp that's lit while it's on. */
  tone?: LampTone;
  /** How long the cover stays up when nobody's there, in milliseconds. After a throw it falls sooner, and with a screen reader on it waits for half a minute. */
  shutAfter?: number;
  /** How wide the plate is, in points. It grows with the letters on it, up to half as wide again. Open, its cover stands three quarters of that above it: leave it the room, or have it with `room`. */
  size?: number;
  /** Keeps that room free above it. For a card, a sheet, or whatever else cuts off what stands out of it. */
  room?: boolean;
  /** As the cover goes up: for a creak. */
  onLift?: () => void;
  /** As it hits the plate again: for a clack. */
  onShut?: () => void;
  style?: StyleProp<ViewStyle>;
};

const guardWords = { close: say.close, guardShut: say.guardShut, guardOpen: say.guardOpen, guardFell: say.guardFell };

/**
 * A switch under a cover, for what must never happen by accident. The first
 * press lifts the cover, or lift it by hand; the second throws the switch. Then
 * it falls shut by itself. For something held a moment, use HoldButton; for an
 * everyday setting, Switch.
 */
export function GuardedSwitch({ label, checked, defaultChecked = false, onCheckedChange, cover = "glass", tone = "bad", shutAfter = 4000, size = 104, room = false, onLift, onShut, disabled: off, style, testID, "aria-label": name, accessibilityHint, onLayout, ...props }: GuardedSwitchProps) {
  const t = useWords(guardWords);
  const [on, change] = useOwn(checked, defaultChecked, onCheckedChange);
  const { named, disabled } = useField({ "aria-label": name ?? label, accessibilityHint, disabled: off });
  const styles = useStyles();
  const still = useStill();
  const [wide, setWide] = useState(Number.POSITIVE_INFINITY);
  const across = Math.min(size * between(useTextScale(), 1, 1.5), wide);
  const em = across / 6;
  const [open, setOpen] = useState(false);

  /** How far the cover is turned, in degrees, and whether it's there to be seen: without motion it's in one place or the other, and fades in between. */
  const lid = useSharedValue(0);
  const there = useSharedValue(1);
  /** Which way the switch is thrown: -1 is off, and 1 is on. */
  const thrown = useSharedValue(on ? 1 : -1);
  const aim = useSharedValue(on ? 1 : -1);
  const held = useSharedValue(false);

  /** What it's doing, as of now and not as of the last time it was drawn. */
  const doing = useRef<"shut" | "open" | "falling">("shut");
  const lifted = useRef(Number.NEGATIVE_INFINITY);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const shut = useSteady(() => {
    if (doing.current === "shut") return;
    doing.current = "shut";
    setOpen(false);
    touch("tap");
    onShut?.();
  });
  /** Moved here for whoever has asked for less motion: it's gone from one place, and comes into the other. */
  const appear = (angle: number) => {
    lid.value = angle;
    there.value = 0;
    there.value = easeTo(1, 200);
  };
  const drop = (speed?: number, moved = false) => {
    clearTimeout(timer.current);
    // Shut already, and only its lip was moved: it still has to come down.
    if (doing.current === "open") doing.current = "falling";
    if (still) {
      if (moved) lid.value = 0;
      else appear(0);
      shut();
      return;
    }
    scheduleOnUI(() => {
      "worklet";
      lid.value = fall(speed, () => {
        "worklet";
        scheduleOnRN(shut);
      });
    });
  };
  /** Falls in a while, when it's left alone. */
  const wait = (time: number) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      announce(t.guardFell);
      drop();
    }, time);
  };
  const lift = (speed?: number, moved = false) => {
    const news = doing.current === "shut";
    doing.current = "open";
    lifted.current = Date.now();
    setOpen(true);
    if (still && moved) lid.value = UP;
    else if (still) appear(UP);
    else lid.value = springTo(UP, { response: 0.42, damping: 0.68, precision: 0.05, velocity: speed });
    wait(shutAfter);
    if (!news) return;
    touch("tap");
    onLift?.();
    if (Platform.OS === "web") return;
    // Whoever can't see it needs time to be told, and to find the switch again.
    AccessibilityInfo.isScreenReaderEnabled().then((reads) => {
      if (!reads || doing.current !== "open") return;
      announce(t.guardOpen);
      wait(Math.max(shutAfter, 30_000));
    }, () => {});
  };
  /** Twice in a hurry is still one press: the cover, and nothing else. */
  const hurried = () => Date.now() - lifted.current < 280;

  /** How many times the switch was let go. An app that keeps the value may have refused the last throw, and then it goes back. */
  const [released, setReleased] = useState(0);
  const turn = (next: boolean) => {
    if (next !== on) {
      touch("thud");
      change(next);
    }
    setReleased((times) => times + 1);
    wait(next !== on ? 1500 : shutAfter);
  };
  const press = useSteady(() => {
    // Coming down, it's in the way already.
    if (doing.current !== "open") lift();
    else if (!hurried()) turn(!on);
  });
  const pressCover = useSteady(() => {
    if (doing.current !== "open") lift();
    // Pressed and not moved, an open cover is simply shut, but not while it's still going up.
    else if (!hurried()) drop();
  });
  const letGo = useSteady((up: boolean, speed: number) => (up ? lift(speed, true) : drop(speed, true)));
  const leave = useSteady(() => {
    clearTimeout(timer.current);
    timer.current = undefined;
  });
  /** A finger that was at the switch and did nothing: it's left alone again. */
  const idle = useSteady(() => void (doing.current === "open" && timer.current === undefined && wait(shutAfter)));
  // Thrown by hand it's meant, however soon after the cover.
  const throwTo = useSteady(turn);

  const drawn = useRef(false);
  useEffect(() => {
    if (!drawn.current) return void (drawn.current = true);
    const target = on ? 1 : -1;
    scheduleOnUI(() => {
      "worklet";
      if (held.value || aim.value === target) return;
      aim.value = target;
      thrown.value = still ? target : withTiming(target, { duration: 190, easing: snapOver, reduceMotion: ReduceMotion.Never });
    });
  }, [on, released, still, held, aim, thrown]);

  const lip = useLip({ em, open, disabled, testID, still, lid, there, leave, letGo, press: pressCover });
  const bat = useBat({ em, off: disabled || !open, testID, on, still, thrown, aim, held, leave, idle, throwTo, press });

  return (
    <View
      onLayout={(event: LayoutChangeEvent) => {
        setWide(event.nativeEvent.layout.width);
        onLayout?.(event);
      }}
      needsOffscreenAlphaCompositing={disabled}
      // Up, it reaches over what's above it on the page.
      {...(Platform.OS === "web" && {
        onKeyDown: (event: { nativeEvent: { key: string }; preventDefault: () => void; stopPropagation: () => void }) => {
          if (event.nativeEvent.key !== "Escape" || doing.current !== "open") return;
          // What it's in stays open: Escape was for the cover.
          event.preventDefault();
          event.stopPropagation();
          drop();
        },
      })}
      style={[fixed.box, { width: size * between(useTextScale(), 1, 1.5) }, open && fixed.above, room && { paddingTop: across * ROOM }, disabled && fixed.off, style]}
    >
      <View>
        <Press {...props} testID={testID} {...named} accessibilityHint={[named.accessibilityHint, open ? t.guardOpen : t.guardShut].filter(Boolean).join(". ")} role="switch" aria-checked={on} disabled={disabled} sinks={false} onPress={press} accessibilityActions={open ? [{ name: "close", label: t.close }] : []} onAccessibilityAction={({ nativeEvent }) => void (nativeEvent.actionName === "close" && drop())} onAccessibilityEscape={open ? () => drop() : undefined} style={styles.plate}>
          <View aria-hidden style={{ height: 9 * em }}>
            <Plate em={em} />
            <Bat em={em} thrown={thrown} />
          </View>
          <Legend em={em} tone={tone} on={on}>{label}</Legend>
        </Press>
        <Cover {...{ em, cover, tone, lid, there }} />
        <GestureDetector gesture={lip}>
          <View aria-hidden style={[fixed.hand, lipAt(em, open)]} />
        </GestureDetector>
        {open && (
          <GestureDetector gesture={bat}>
            <View aria-hidden style={[fixed.hand, batAt(em, on)]} />
          </GestureDetector>
        )}
      </View>
    </View>
  );
}

/** Where a finger finds the lip while it's shut, with as much round it as a finger needs. Once it's up, it's the whole cover. */
function lipAt(em: number, open: boolean) {
  if (open) return { left: 0.4 * em, top: -ABOVE * em, width: 5.2 * em, height: (ABOVE + 0.9) * em };
  const [wide, tall] = [Math.max(FINGER, 2.2 * em), Math.max(FINGER, LIP * em)];
  return { left: 3 * em - wide / 2, top: (HINGE + seenAt(0, LONG) + LIP / 2) * em - tall / 2, width: wide, height: tall };
}
/** Under the cover it's out of reach. Up to its end there's room for a finger. */
function batAt(em: number, on: boolean) {
  const wide = Math.max(FINGER, 2.4 * em);
  return { left: 3 * em - wide / 2, top: (SWITCH - 2.2 - (on ? 1.2 : -1.2)) * em, width: wide, height: 4.4 * em };
}

type Lip = { em: number; open: boolean; disabled: boolean; testID?: string; still: boolean; lid: SharedValue<number>; there: SharedValue<number>; leave: () => void; letGo: (up: boolean, speed: number) => void; press: () => void };

/** The hand on the cover: it turns about its hinge, under the finger, and what's thrown goes on. */
function useLip({ em, open, disabled, testID, lid, there, leave, letGo, press }: Lip) {
  /** Where the finger came down, how far along the box that is, and what's between the two. */
  const from = useSharedValue({ y: 0, seen: 0, along: LONG, off: 0 });
  const moved = useSharedValue(0);
  const held = useSharedValue(false);
  const [onPan, onTap] = useMemo(() => {
    const top = lipAt(em, open).top;
    return [
      {
        testID: testID && `${testID}-cover`,
        enabled: !disabled,
        activeOffsetY: [-4, 4] as [number, number],
        failOffsetX: [-14, 14] as [number, number],
        onBegin: (event: PanGestureEvent) => {
          "worklet";
          const seen = (top + event.y) / em - HINGE;
          // Taken where it's pressed, as far along the box as that is.
          const along = between(LONG * (seen / (seenAt(lid.value, LONG) || 1)), 2.4, LONG);
          from.value = { y: event.absoluteY, seen, along, off: seen - seenAt(lid.value, along) };
        },
        onActivate: () => {
          "worklet";
          held.value = true;
          there.value = 1;
          scheduleOnRN(leave);
        },
        onUpdate: (event: PanGestureActiveEvent) => {
          "worklet";
          const { y, seen, along, off } = from.value;
          moved.value = Date.now();
          lid.value = turnedTo(seen - off + (event.absoluteY - y) / em, along);
        },
        onFinalize: (event: { canceled?: boolean; velocityY?: number }) => {
          "worklet";
          if (!held.value) return;
          held.value = false;
          const { along } = from.value;
          const angle = lid.value;
          // The hand goes up and down, and the box goes round: so many degrees for each em of it, from here.
          const here = seenAt(angle, along);
          const each = (turnedTo(here + 0.05, along) - turnedTo(here - 0.05, along)) / 0.1;
          const speed = event.canceled ? 0 : between((speedOf(event.velocityY ?? 0, moved.value) / em) * each, -1400, 1400);
          scheduleOnRN(letGo, !event.canceled && angle + speed * 0.12 > 58, speed);
        },
      },
      { testID: testID && `${testID}-cover-tap`, enabled: !disabled, maxDistance: 8, maxDuration: 100_000, onActivate: () => {
        "worklet";
        scheduleOnRN(press);
      } },
    ];
  }, [em, open, disabled, testID, lid, there, leave, letGo, press, from, moved, held]);
  const pan = usePanGesture(onPan as Parameters<typeof usePanGesture>[0]);
  const tap = useTapGesture(onTap as Parameters<typeof useTapGesture>[0]);
  return useSimultaneousGestures(pan, tap);
}

type Batting = { em: number; off: boolean; testID?: string; on: boolean; still: boolean; thrown: SharedValue<number>; aim: SharedValue<number>; held: SharedValue<boolean>; leave: () => void; idle: () => void; throwTo: (next: boolean) => void; press: () => void };

/** The hand on the switch itself: across, or flicked. */
function useBat({ em, off, testID, on, still, thrown, aim, held, leave, idle, throwTo, press }: Batting) {
  const from = useSharedValue(0);
  const moved = useSharedValue(0);
  const [onPan, onTap] = useMemo(
    () => [
      {
        testID: testID && `${testID}-switch`,
        enabled: !off,
        activeOffsetY: [-4, 4] as [number, number],
        failOffsetX: [-14, 14] as [number, number],
        // It won't come down on a hand that's already at the switch.
        onBegin: () => {
          "worklet";
          scheduleOnRN(leave);
        },
        onActivate: (event: PanGestureActiveEvent) => {
          "worklet";
          held.value = true;
          aim.value = 0;
          from.value = thrown.value + event.translationY / (BAT * em);
        },
        onUpdate: (event: PanGestureActiveEvent) => {
          "worklet";
          moved.value = Date.now();
          const at = from.value - event.translationY / (BAT * em);
          const inside = between(at, -1, 1);
          thrown.value = inside + rubberband((at - inside) * 40, 12) / 40;
        },
        onFinalize: (event: { canceled?: boolean; velocityY?: number }) => {
          "worklet";
          const taken = held.value;
          held.value = false;
          if (!taken) return scheduleOnRN(idle);
          const speed = event.canceled ? 0 : -speedOf(event.velocityY ?? 0, moved.value) / (BAT * em);
          const next = event.canceled ? on : thrown.value + project(speed) > 0;
          aim.value = next ? 1 : -1;
          thrown.value = springTo(aim.value, { response: 0.18, damping: 0.6, velocity: between(speed, -40, 40), precision: 0.002, still });
          scheduleOnRN(throwTo, next);
        },
      },
      { testID: testID && `${testID}-switch-tap`, enabled: !off, maxDistance: 8, maxDuration: 100_000, onActivate: () => {
        "worklet";
        scheduleOnRN(press);
      } },
    ],
    [em, off, testID, on, still, thrown, aim, held, leave, idle, throwTo, press, from, moved],
  );
  const pan = usePanGesture(onPan as Parameters<typeof usePanGesture>[0]);
  const tap = useTapGesture(onTap as Parameters<typeof useTapGesture>[0]);
  return useSimultaneousGestures(pan, tap);
}

const HEX = "M0.65 0.174H1.95L2.6 1.3L1.95 2.426H0.65L0 1.3Z";

/** What's on the plate under the cover: two screws, a stroke for on and a ring for off, and the nut the switch comes out of. */
const Plate = memo(function Plate({ em }: { em: number }) {
  const { colors } = useTheme();
  const metal = metalOf(useTheme());
  const { day, light } = metal;
  const id = useId().replace(/\W/g, "");
  const px = 1 / em;
  const slot = (angle: number) => {
    const [x, y] = [0.33 * Math.sin(radians(angle)), -0.33 * Math.cos(radians(angle))];
    return `M${-x} ${-y}L${x} ${y}`;
  };
  return (
    <Svg width={6 * em} height={9 * em} viewBox="0 0 6 9" fill="none" style={fixed.drawn}>
      <Defs>
        <LinearGradient id={`${id}s`} x1={0} y1={0} x2={0} y2={1}>
          <Stop offset={0} stopColor={colors.metalHigh} />
          <Stop offset={1} stopColor={colors.metalLow} />
        </LinearGradient>
        <LinearGradient id={`${id}n`} x1={0.29} y1={0.05} x2={0.71} y2={0.95}>
          <Stop offset={0} stopColor={colors.metalHigh} />
          <Stop offset={0.45} stopColor={colors.metal} />
          <Stop offset={1} stopColor={colors.metalLow} />
        </LinearGradient>
        <LinearGradient id={`${id}c`} x1={0} y1={1} x2={0} y2={0}>
          <Stop offset={0} stopColor={colors.metalHigh} />
          <Stop offset={0.45} stopColor={colors.metal} />
          <Stop offset={1} stopColor={colors.metalLow} />
        </LinearGradient>
      </Defs>
      {[[0.75, 122], [5.25, 193]].map(([x, angle]) => (
        <G key={x} transform={`translate(${x} 0.75)`}>
          <Circle cy={px} r={0.33 + px / 2} fill={light} />
          <Circle r={0.33} fill={`url(#${id}s)`} stroke={colors.metalRing} strokeWidth={px / 2} />
          <Path d={slot(angle!)} stroke={day ? soot(0.6) : black(0.85)} strokeWidth={0.13} />
        </G>
      ))}
      {[[light, px], [colors.ink3, 0]].map(([color, y]) => (
        <G key={y} transform={`translate(0 ${y})`} stroke={color as string} strokeWidth={0.14} strokeLinecap="round">
          <Path d="M4.63 2.42V3" />
          <Circle cx={4.63} cy={6.47} r={0.3} />
        </G>
      ))}
      {[0, 0.12, 0.24, 0.36].map((wider) => <Path key={wider} d={HEX} transform={`translate(${1.7 + metal.lean * 0.12} 3.32)`} fill="#000000" stroke="#000000" fillOpacity={0.09} strokeOpacity={0.09} strokeWidth={wider} strokeLinejoin="round" />)}
      <G transform="translate(1.7 3.2)">
        <Path d={HEX} fill={`url(#${id}n)`} />
        <Circle cx={1.3} cy={1.3} r={0.88} fill={`url(#${id}c)`} stroke={colors.metalRing} strokeWidth={px / 2} />
        <Circle cx={1.3} cy={1.3} r={0.63} fill={day ? soot(0.75) : "#000000"} />
      </G>
    </Svg>
  );
});

/** The bat stands towards you: thrown, its stem folds up to nothing and out again the other way. */
const Bat = memo(function Bat({ em, thrown }: { em: number; thrown: SharedValue<number> }) {
  const { colors } = useTheme();
  const { day, lean } = metalOf(useTheme());
  const id = useId().replace(/\W/g, "");
  // Polished: it's brighter than the plate it stands on, by night as well.
  const high = blend(colors.metalHigh, "#ffffff", 0.38);
  const mid = day ? blend(colors.metal, "#000000", 0.06) : blend(colors.metal, "#ffffff", 0.24);
  const low = day ? blend(colors.metalLow, "#000000", 0.16) : blend(colors.metalLow, "#ffffff", 0.1);
  // An Android leaves out a scale of nothing, and with it the rest of what was asked.
  const stem = useAnimatedStyle(() => ({ transform: [{ scaleY: Math.abs(thrown.value) < 0.001 ? 0.001 : thrown.value }] }), needs([thrown]));
  const end = useAnimatedStyle(() => ({ transform: [{ translateY: -BAT * em * thrown.value }] }), needs([thrown, em]));
  const stemAt = { position: "absolute", left: 2.45 * em, top: (SWITCH - BAT) * em, width: 1.1 * em, height: BAT * em, transformOrigin: "50% 100%" } as const;
  const endAt = { position: "absolute", left: 2.4 * em, top: (SWITCH - 0.6) * em, width: 1.2 * em, height: 1.2 * em } as const;
  return (
    <>
      <View style={[fixed.drawn, { left: lean * 0.4 * em, top: 0.4 * em }]}>
        <Animated.View style={[stemAt, stem]}>
          <Soft width={0.8 * em} height={BAT * em} blur={0.16 * em} color="#000000" strength={0.3} style={{ left: 0.15 * em, top: 0 }} />
        </Animated.View>
        <Animated.View style={[endAt, end]}>
          <Soft width={1.2 * em} height={1.2 * em} round={0.6 * em} blur={0.16 * em} color="#000000" strength={0.32} />
        </Animated.View>
      </View>
      <Animated.View style={[stemAt, stem]}>
        <Svg width={1.1 * em} height={BAT * em} viewBox={`0 0 1.1 ${BAT}`}>
          <Defs>
            <LinearGradient id={`${id}i`} x1={0} y1={0} x2={1} y2={0}>
              <Stop offset={0} stopColor={low} />
              <Stop offset={0.32} stopColor={high} />
              <Stop offset={0.58} stopColor={mid} />
              <Stop offset={1} stopColor={blend(low, "#000000", 0.22)} />
            </LinearGradient>
          </Defs>
          <Path d={`M0 0H1.1L0.836 ${BAT}H0.264Z`} fill={`url(#${id}i)`} />
        </Svg>
      </Animated.View>
      <Animated.View style={[endAt, end]}>
        <Svg width={1.2 * em} height={1.2 * em} viewBox="0 0 1.2 1.2">
          <Defs>
            <RadialGradient id={`${id}b`} cx={0.5} cy={0.3} r={0.86} fx={0.5} fy={0.3}>
              <Stop offset={0} stopColor="#ffffff" />
              <Stop offset={0.16} stopColor={high} />
              <Stop offset={0.54} stopColor={mid} />
              <Stop offset={1} stopColor={blend(low, "#000000", 0.16)} />
            </RadialGradient>
          </Defs>
          <Circle cx={0.6} cy={0.6} r={0.58} fill={`url(#${id}b)`} stroke={colors.metalRing} strokeWidth={0.5 / em} />
        </Svg>
      </Animated.View>
    </>
  );
});

type Point = readonly [x: number, y: number];
/** A rectangle so far in from the sides of the front, with its corners rounded: less at the hinge, more at the lip. */
function frontOf(inset: number): Point[] {
  const [side, far] = [WIDE / 2 - inset, LONG - inset];
  const corner = (x: number, y: number, radius: number, from: number): Point[] => {
    const r = Math.max(0, radius - inset);
    return [0, 30, 60, 90].map((turn) => [x + r * Math.sin(radians(from + turn)) - Math.sign(x) * r, y - r * Math.cos(radians(from + turn)) + (y > 1 ? -r : r)] as const);
  };
  return [...corner(side, inset, 0.12, 0), ...corner(side, far, 0.3, 90), ...corner(-side, far, 0.3, 180), ...corner(-side, inset, 0.12, 270)];
}
/** What's left of a shape on one side of a line: where `a x + b y + c` isn't less than nothing. */
const clip = (shape: readonly Point[], a: number, b: number, c: number): Point[] => {
  "worklet";
  const left: Point[] = [];
  for (let i = 0; i < shape.length; i++) {
    const [here, next] = [shape[i]!, shape[(i + 1) % shape.length]!];
    const [one, other] = [a * here[0] + b * here[1] + c, a * next[0] + b * next[1] + c];
    if (one >= 0) left.push(here);
    if (one >= 0 !== other >= 0) {
      const share = one / (one - other);
      left.push([here[0] + (next[0] - here[0]) * share, here[1] + (next[1] - here[1]) * share]);
    }
  }
  return left;
};
const FRONT = frontOf(0);
const FRAMES = [0.03, 0.1, 0.18, 0.32, 0.46].map(frontOf);
const TAB: Point[] = [[-1, 0], [1, 0], ...[0, 18, 36, 54, 72, 90].map((turn) => [0.65 + 0.35 * Math.cos(radians(turn)), LIP - 0.35 + 0.35 * Math.sin(radians(turn))] as const), ...[90, 72, 54, 36, 18, 0].map((turn) => [-0.65 - 0.35 * Math.cos(radians(turn)), LIP - 0.35 + 0.35 * Math.sin(radians(turn))] as const)];
/** Stripes from its lower corner up, at a slant, each as wide as the gap to the next. */
const STRIPES = [0, 1, 2, 3, 4].map((index) => {
  const [from, to] = [0.78 + index * 1.56, 1.56 + index * 1.56].map((each) => each / Math.SQRT1_2);
  return clip(clip(FRONT, -1, -1, WIDE / 2 + LONG - from!), 1, 1, to! - WIDE / 2 - LONG);
});
/** The light that slides over it as it turns, as parts of a gradient at a slant: a wide one that fades across, and a thin one. */
const GLINTS = [[0.463, 0.57, 0.13], [0.463, 0.551, 0.07], [0.463, 0.532, 0.07], [0.463, 0.513, 0.07], [0.463, 0.491, 0.07], [0.603, 0.625, 0.2]] as const;
const [ACROSS, ALONG, LENGTH] = [0.883, 0.469, 10.03];

const AnimatedPath = /* @__PURE__ */ Animated.createAnimatedComponent(Path);
const AnimatedGroup = /* @__PURE__ */ Animated.createAnimatedComponent(G);

/** The box, as it's seen turned so far. */
function boxAt(angle: number) {
  "worklet";
  const [sin, cos] = [Math.sin(radians(angle)), Math.cos(radians(angle))];
  const put = (x: number, along: number, deep: number) => {
    "worklet";
    const near = EYE / (EYE - along * sin - deep * cos);
    return `${(3 + x * near).toFixed(3)} ${(HINGE + LOOK + (along * cos - deep * sin - LOOK) * near).toFixed(3)}`;
  };
  const onFront = (shape: readonly Point[]) => {
    "worklet";
    return shape.length > 2 ? `M${shape.map(([x, along]) => put(x, along, DEEP)).join("L")}Z` : "";
  };
  const side = WIDE / 2;
  const wall = (x: number) => {
    "worklet";
    return `M${put(x, 0, 0)}L${put(x, 0, DEEP)}L${put(x, LONG, DEEP)}L${put(x, LONG, 0)}Z`;
  };
  const [tabSin, tabCos] = [Math.sin(radians(FLARE)), Math.cos(radians(FLARE))];
  return {
    walls: wall(-side) + wall(side),
    far: `M${put(-side, LONG, DEEP)}L${put(side, LONG, DEEP)}L${put(side, LONG, 0)}L${put(-side, LONG, 0)}Z`,
    front: onFront(FRONT),
    frames: FRAMES.map(onFront),
    stripes: STRIPES.map(onFront).join(""),
    tab: `M${TAB.map(([x, y]) => put(x, LONG + y * tabCos, DEEP + y * tabSin)).join("L")}Z`,
    glints: GLINTS.map(([from, to]) => {
      "worklet";
      // As far along the slant as a point of the front is: more to the right, and further down.
      const start = (ALONG * (7 - angle * 0.055 - 6.55)) / LENGTH + 0.5;
      return onFront(clip(clip(FRONT, ACROSS / LENGTH, ALONG / LENGTH, start - from), -ACROSS / LENGTH, -ALONG / LENGTH, to - start));
    }),
    /** Whether its front still faces whoever's looking, or it's seen from the inside. */
    facing: seenAt(angle, LONG) > seenAt(angle, 0),
  };
}
type Box = SharedValue<ReturnType<typeof boxAt>>;

/** One of its sides, drawn again as it turns. */
function Side({ box, part, index = 0, ...look }: { box: Box; part: "walls" | "far" | "front" | "stripes" | "tab" | "frames" | "glints"; index?: number; fill?: string; fillOpacity?: number; stroke?: string; strokeOpacity?: number; strokeWidth?: number }) {
  const shape = useAnimatedProps(() => {
    const d = box.value[part];
    return { d: typeof d === "string" ? d : d[index]! };
  }, needs([box, part, index]));
  return <AnimatedPath {...look} strokeLinejoin="round" animatedProps={shape} />;
}

type Covering = { em: number; cover: "glass" | "striped"; tone: LampTone; lid: SharedValue<number>; there: SharedValue<number> };

/** The cover, its shadow on the plate, and the hinge. */
const Cover = memo(function Cover({ em, cover, tone, lid, there }: Covering) {
  const theme = useTheme();
  const styles = useStyles();
  const { colors } = theme;
  const metal = metalOf(theme);
  const { day, lean } = metal;
  const id = useId().replace(/\W/g, "");
  const glass = cover === "glass";
  const lamp = metal.lamp(tone);
  const box = useDerivedValue(() => boxAt(lid.value), needsOnWeb([lid]));
  // Its shadow runs up the plate with it, and is gone once it stands clear.
  const shade = useAnimatedStyle(() => {
    const near = Math.max(0, Math.cos(radians(lid.value)));
    return { opacity: Math.sqrt(near) * there.value, transform: [{ translateY: (0.45 + (1 - near) * 0.9) * em }, { scaleY: 0.16 + 0.84 * near }] };
  }, needs([lid, there, em]));
  const seen = useAnimatedStyle(() => ({ opacity: there.value }), needs([there]));
  const facing = useAnimatedProps(() => ({ opacity: box.value.facing ? 1 : 0 }), needs([box]));
  const inside = useAnimatedProps(() => ({ opacity: box.value.facing ? 0 : 1 }), needs([box]));

  const pane = seeThrough(lamp, day ? 0.46 : 0.32);
  const rim = day ? blend(lamp, "#000000", 0.12) : blend(lamp, "#ffffff", 0.25);
  const paint = day ? colors.lampWarn : blend(colors.lampWarn, "#000000", 0.1);
  const [dark, strength] = glass ? (day ? [blend("#1b1a18", lamp, 0.6), 0.5] : ["#000000", 0.55]) : day ? ["#1b1a18", 0.38] : ["#000000", 0.75];
  const px = 1 / em;
  const ramp = (name: string, stops: [at: number, color: string][]) => (
    <LinearGradient id={`${id}${name}`} x1={0} y1={0} x2={0} y2={1}>
      {stops.map(([at, color]) => <Stop key={at} offset={at} stopColor={color.slice(0, 7)} stopOpacity={color.length > 7 ? Number.parseInt(color.slice(7), 16) / 255 : 1} />)}
    </LinearGradient>
  );
  const url = (name: string) => `url(#${id}${name})`;
  const glints = GLINTS.map(([, , alpha], index) => <Side key={index} box={box} part="glints" index={index} fill="#ffffff" fillOpacity={alpha * (glass ? 1 : 0.4)} />);
  return (
    <View aria-hidden style={fixed.drawn}>
      <Animated.View style={[{ position: "absolute", left: (0.8 + lean * 0.7) * em, top: HINGE * em, width: WIDE * em, height: 6.3 * em, transformOrigin: "50% 0" }, shade]}>
        <Soft width={WIDE * em} height={6.3 * em} round={0.4 * em} blur={0.3 * em} color={dark!} strength={strength as number} />
      </Animated.View>
      <View style={[styles.hinge, { left: 0.55 * em, top: 1.12 * em, width: 4.9 * em, height: 0.76 * em, borderRadius: 0.2 * em }, cast(0.15 * em, 0.2 * em, 0, black(0.25))]}>
        <View style={[styles.joint, { left: "23%" }]} />
        <View style={[styles.joint, { left: "76%" }]} />
      </View>
      <Animated.View style={[{ position: "absolute", left: 0, top: -ABOVE * em }, seen]}>
        <Svg width={6 * em} height={(ABOVE + 9) * em} viewBox={`0 ${-ABOVE} 6 ${ABOVE + 9}`} fill="none">
          <Defs>
            {glass
              ? ramp("f", [[0, blend(pane, "#ffffff", 0.18)], [0.4, pane], [1, blend(pane, "#000000", 0.08)]])
              : (
                <>
                  {ramp("w", [[0, blend(paint, "#000000", 0.26)], [1, blend(paint, "#000000", 0.42)]])}
                  {ramp("i", [[0, colors.metalLow], [1, blend(colors.metalLow, "#000000", 0.25)]])}
                  {ramp("l", [[0, white(0.28)], [0.34, white(0)], [0.341, black(0)], [1, black(0.14)]])}
                  {ramp("t", [[0, paint], [1, blend(paint, "#000000", 0.18)]])}
                </>
              )}
          </Defs>
          {glass ? (
            <>
              <Side box={box} part="walls" fill={lamp} fillOpacity={0.4} stroke={rim} strokeOpacity={0.6} strokeWidth={px} />
              <Side box={box} part="far" fill={lamp} fillOpacity={0.4} stroke={rim} strokeOpacity={0.6} strokeWidth={px} />
              <Side box={box} part="front" fill={url("f")} />
              {/* The colour gathers along its edges, as it does in anything that's cast. */}
              {[2, 3, 4].map((index) => <Side key={index} box={box} part="frames" index={index} stroke={lamp} strokeOpacity={[0.16, 0.1, 0.05][index - 2]} strokeWidth={0.36} />)}
              {glints}
              <Side box={box} part="frames" index={1} stroke="#ffffff" strokeOpacity={0.22} strokeWidth={0.13} />
              <Side box={box} part="frames" stroke={rim} strokeOpacity={0.75} strokeWidth={px} />
              <Side box={box} part="tab" fill={lamp} fillOpacity={0.62} stroke={rim} strokeOpacity={0.6} strokeWidth={px} />
            </>
          ) : (
            <>
              <Side box={box} part="walls" fill={url("w")} stroke={black(0.25)} strokeWidth={px} />
              <AnimatedGroup animatedProps={inside}>
                <Side box={box} part="front" fill={url("i")} />
              </AnimatedGroup>
              <Side box={box} part="far" fill={url("w")} stroke={black(0.25)} strokeWidth={px} />
              <AnimatedGroup animatedProps={facing}>
                <Side box={box} part="front" fill={paint} />
                <Side box={box} part="stripes" fill={oklchToHex(0.23, 0.005, 80)} />
                <Side box={box} part="front" fill={url("l")} />
                {glints}
                <Side box={box} part="frames" index={1} stroke="#ffffff" strokeOpacity={0.09} strokeWidth={0.08} />
                <Side box={box} part="frames" stroke="#000000" strokeOpacity={0.35} strokeWidth={px} />
              </AnimatedGroup>
              <Side box={box} part="tab" fill={url("t")} stroke={black(0.25)} strokeWidth={px} />
            </>
          )}
        </Svg>
      </Animated.View>
    </View>
  );
});

/** Its lamp, and what's engraved under it. */
function Legend({ em, tone, on, children }: { em: number; tone: LampTone; on: boolean; children?: ReactNode }) {
  const theme = useTheme();
  const styles = useStyles();
  const { colors } = theme;
  const metal = metalOf(theme);
  const id = useId().replace(/\W/g, "");
  const lamp = metal.lamp(tone);
  const lit = useSharedValue(on ? 1 : 0);
  useEffect(() => void (lit.value = easeTo(on ? 1 : 0, 120)), [on, lit]);
  const light = useAnimatedStyle(() => ({ opacity: lit.value }), needs([lit]));
  // A whole number of points, or its lower edge would be cut off.
  const across = Math.round(0.56 * em);
  const bulb = (name: string, at: number, from: string, to: string, end: number) => (
    <Svg width={across} height={across} viewBox="0 0 10 10">
      <Defs>
        <RadialGradient id={`${id}${name}`} cx={0.5} cy={at} r={0.85} fx={0.5} fy={at}>
          <Stop offset={0} stopColor={from} />
          <Stop offset={end} stopColor={to} />
        </RadialGradient>
      </Defs>
      <Circle cx={5} cy={5} r={5} fill={`url(#${id}${name})`} />
    </Svg>
  );
  return (
    <View style={fixed.legend}>
      <View aria-hidden style={[fixed.socket, { width: across + 3, height: across + 3, backgroundColor: colors.metalLow }, cast(1, 0, 0, metal.light)]}>
        {bulb("o", 0.32, blend(colors.metalLow, lamp, 0.32), blend(metal.day ? colors.ink3 : "#000000", lamp, 0.22), 1)}
        <Animated.View style={[fixed.bulb, light]}>
          <View style={[{ borderRadius: 999 }, cast(0, 5, 0, seeThrough(lamp, 0.75))]}>{bulb("l", 0.38, blend(lamp, "#ffffff", 0.65), lamp, 0.62)}</View>
        </Animated.View>
      </View>
      {children !== undefined && <Text size="caption" weight="semibold" maxFontSizeMultiplier={1.6} style={styles.label}>{children}</Text>}
    </View>
  );
}

const useStyles = makeStyles((theme) => {
  const { colors, radius } = theme;
  const metal = metalOf(theme);
  return {
    plate: { ...metal.plate, borderRadius: radius.card * (10 / 14) },
    hinge: { ...sheet(180, [[colors.metalHigh], [colors.metal, 0.48], [colors.metalLow]]), position: "absolute", borderWidth: 0.5, borderColor: seeThrough(colors.metalRing, 0.6) },
    joint: { position: "absolute", top: 0, bottom: 0, width: 1, backgroundColor: colors.metalRing },
    // Engraved: the far edge of the cut catches the light.
    label: { textAlign: "center", userSelect: "none", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 0.1, textShadowColor: metal.day ? white(0.8) : black(0.6) },
  };
});

const fixed = StyleSheet.create({
  // It's a thing with a left and a right of its own, whichever way the words run.
  box: { maxWidth: "100%", alignSelf: "flex-start" },
  above: { zIndex: 2 },
  drawn: { position: "absolute", left: 0, top: 0, pointerEvents: "none" },
  hand: { position: "absolute", ...(Platform.OS === "web" && ({ cursor: "grab" } as object)) },
  legend: { alignItems: "center", gap: 5, paddingHorizontal: 8, paddingBottom: 11 },
  socket: { padding: 1.5, borderRadius: 999 },
  bulb: { position: "absolute", left: 1.5, top: 1.5 },
  off: { opacity: 0.5 },
});

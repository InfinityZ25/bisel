"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AccessibilityInfo, Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from "react-native";
import { GestureDetector, useLongPressGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedReaction, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Check } from "../icons";
import { useTextScale, type IconType } from "../icons/icon";
import { announce } from "../lib/announce";
import { feel } from "../lib/feel";
import { touch } from "../lib/haptics";
import { wordsOf } from "../lib/names";
import { needs, needsOnWeb } from "../lib/needs";
import { useSteady } from "../lib/own";
import { Press, type PressProps } from "../lib/press";
import * as say from "../lib/say";
import { easeTo } from "../lib/spring";
import { useForward, useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import { control } from "../theme/tokens";

import type { ButtonSize } from "./button";
import { Face } from "./face";

export type HoldButtonProps = Omit<PressProps, "children" | "style" | "tint" | "hover" | "sinks" | "felt" | "onPress" | "onLongPress"> & {
  /** Once, when it has been held all the way. */
  onHold: () => void;
  /** What holding it does: something to be proud of, or something that can't be undone. */
  tone?: "primary" | "danger";
  size?: ButtonSize;
  /** Before the words: one of @bisel/native/icons, of lucide-react-native, or one of yours. */
  icon?: IconType;
  /** How long it has to be held, in milliseconds. */
  duration?: number;
  /** What it says for a moment once it's done: "Deleted". Left out, "Done". */
  done?: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Say in them that it's held: "Hold to delete". */
  children?: ReactNode;
};

/** How far the fill reaches past the button, for the shadow it throws. */
const OUT = 8;
/** How far a finger may stray from the button and still be holding it. */
const STRAY = 16;
/** What it takes to run back: about a fifth of what it took to fill. */
const BACK = 260;
/** A gesture of this kind has a time at which it's done. The fill says that here, so this one never is. */
const NEVER = 600_000;

const useStyles = makeStyles(({ halves }) => {
  const fill = { ...StyleSheet.absoluteFill, pointerEvents: "none" } as const;
  return {
    face: { flexDirection: "row", alignItems: "center", justifyContent: "center", maxWidth: "100%", paddingVertical: 6 },
    under: halves.raised.under,
    over: { ...fill, ...halves.raised.over },
    primary: halves.primary.under,
    primaryOver: { ...fill, ...halves.primary.over },
    danger: halves.grave.under,
    dangerOver: { ...fill, ...halves.grave.over },
  };
});

/** Whether a screen reader is on, for something that's only asked when it's pressed. An iPhone presses for it as a finger would, so the press itself doesn't say. */
function useReader() {
  const on = useRef(false);
  useEffect(() => {
    // A browser can't tell, and says yes to everyone.
    if (Platform.OS === "web") return;
    AccessibilityInfo.isScreenReaderEnabled().then((is) => (on.current = is), () => {});
    const heard = AccessibilityInfo.addEventListener("screenReaderChanged", (is) => (on.current = is));
    return () => heard.remove();
  }, []);
  return on;
}

const holdButtonWords = { holdHow: say.holdHow, pressAgain: say.pressAgain, stepDone: say.stepDone };

/**
 * A button that has to be held, for what shouldn't happen by accident. It fills
 * while it's held and the hand feels each quarter; let go early and it runs back
 * from where it was. It asks nothing afterwards, so it says what it did for a
 * moment. With a screen reader nobody can hold, so there it's pressed twice.
 */
export function HoldButton({ onHold, tone = "danger", size = "md", icon, duration = 1200, done, disabled = false, style, children, accessibilityHint, onLayout, ...props }: HoldButtonProps) {
  const t = useWords(holdButtonWords);
  const { colors, radius, scheme } = useTheme();
  const scale = useTextScale();
  const styles = useStyles();
  const still = useStill();
  const forward = useForward();
  const reader = useReader();
  const [state, setState] = useState<"ready" | "asked" | "done">("ready");

  /** How much of it is full, from 0 to 1. */
  const full = useSharedValue(0);
  /** Whether the fill is there at all. */
  const seen = useSharedValue(0);
  const holding = useSharedValue(false);
  /** Done, and not yet ready for the next time. */
  const closed = useSharedValue(false);
  const width = useSharedValue(0);
  const height = useSharedValue(0);

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const said = done ?? t.stepDone;
  const finish = useSteady(() => {
    clearTimeout(timer.current);
    setState("done");
    announce(wordsOf(said) ?? t.stepDone);
    onHold();
    timer.current = setTimeout(() => {
      setState("ready");
      seen.value = easeTo(0, 200, "out", (gone) => {
        "worklet";
        if (!gone) return;
        full.value = 0;
        closed.value = false;
      });
    }, 1600);
  });

  /** When a finger last left it, so that a press by one isn't taken for a press by something that can't hold. */
  const finger = useRef({ on: false, left: Number.NEGATIVE_INFINITY });
  const onFinger = useSteady((on: boolean) => {
    finger.current = { on, left: Date.now() };
    // With a screen reader the finger is how the second press comes, and mustn't take back the first.
    if (!on || reader.current || state !== "asked") return;
    clearTimeout(timer.current);
    setState("ready");
  });

  const [hold, back] = useMemo(
    () => [
      () => {
        "worklet";
        if (closed.value || holding.value) return;
        holding.value = true;
        // A thumb on its way down a list only grazes it, and then there's hardly anything to see.
        seen.value = easeTo(1, 120);
        full.value = easeTo(1, duration * (1 - full.value), "linear", (there) => {
          "worklet";
          if (!there || !holding.value) return;
          holding.value = false;
          closed.value = true;
          feel("thud");
          scheduleOnRN(finish);
        });
      },
      () => {
        "worklet";
        holding.value = false;
        if (!still) full.value = easeTo(0, BACK);
        else {
          // It stops where it is, and goes from there without moving.
          full.value = easeTo(full.value, 0);
          seen.value = easeTo(0, BACK, "out", (gone) => {
            "worklet";
            if (gone) full.value = 0;
          });
        }
      },
    ],
    [duration, still, finish, closed, holding, seen, full],
  );
  const gesture = useLongPressGesture(
    useMemo(
      () => ({
        testID: props.testID,
        enabled: !disabled,
        minDuration: NEVER,
        maxDistance: 10_000,
        // A browser says when the finger has left it, and then nothing more. A phone goes on saying where it is.
        shouldCancelWhenOutside: Platform.OS === "web",
        onBegin: () => {
          "worklet";
          scheduleOnRN(onFinger, true);
          hold();
        },
        onTouchesMove: ({ allTouches: [touching] }: { allTouches: { x: number; y: number }[] }) => {
          "worklet";
          if (!holding.value || !touching || !width.value) return;
          // Taking the finger away is changing one's mind.
          if (touching.x < -STRAY || touching.x > width.value + STRAY || touching.y < -STRAY || touching.y > height.value + STRAY) back();
        },
        onFinalize: () => {
          "worklet";
          scheduleOnRN(onFinger, false);
          if (holding.value) back();
        },
      }),
      [props.testID, disabled, hold, back, onFinger, holding, width, height],
    ),
  );
  useAnimatedReaction(
    () => Math.floor(full.value * 4),
    (quarter, before) => {
      if (holding.value && before !== null && quarter > before && quarter < 4) feel("tick");
    },
    needsOnWeb([full, holding]),
  );

  /** From something that can press and not hold: a screen reader, a switch, a keyboard. The first press asks, and the second does it. */
  const press = () => {
    if (state === "done") return;
    const byFinger = finger.current.on || Date.now() - finger.current.left < 120;
    if (byFinger && !reader.current) return;
    clearTimeout(timer.current);
    seen.value = easeTo(1, 120);
    if (state === "asked") {
      closed.value = true;
      touch("thud");
      full.value = easeTo(1, 200, "out", (there) => {
        "worklet";
        if (there) scheduleOnRN(finish);
      });
      return;
    }
    setState("asked");
    announce(t.pressAgain);
    full.value = easeTo(0.5, 200);
    timer.current = setTimeout(() => {
      setState("ready");
      full.value = easeTo(0, BACK);
    }, 5000);
  };

  /* The fill is the whole button in full colour, behind a window that slides over it. What's in the window goes the other way by as much, so it stays where it is and only the edge passes. */
  const shown = useAnimatedStyle(() => ({ opacity: full.value > 0 && width.value > 0 ? seen.value : 0 }), needs([full, seen, width]));
  const slid = useAnimatedStyle(() => ({ transform: [{ translateX: forward * (full.value < 1 ? (full.value - 1) * width.value - OUT : 0) }] }), needs([full, width, forward]));
  const kept = useAnimatedStyle(() => ({ transform: [{ translateX: -forward * (full.value < 1 ? (full.value - 1) * width.value - OUT : 0) }] }), needs([full, width, forward]));

  const finished = state === "done";
  const { text, icon: mark, gap, height: least, padding } = control[size];
  // Letters this large take several lines, and a pill four lines tall isn't a pill: its corners would cut the words.
  const large = scale > 1.3;
  const round = { borderRadius: large ? Math.min(radius.control, 0.75 * least) : radius.control };
  const room = { minHeight: least, paddingHorizontal: large ? Math.min(padding, 14) : padding, ...round };
  const face = (color: string) => (
    <Face icon={finished ? Check : icon} size={text} mark={mark} gap={gap} color={color}>
      {finished ? said : children}
    </Face>
  );
  const off = disabled && !finished;
  return (
    <GestureDetector gesture={gesture}>
      <Press
        {...props}
        accessibilityHint={accessibilityHint ?? t.holdHow}
        disabled={off || finished}
        tint={tone === "danger" ? colors.badSoft : scheme === "light" ? colors.surface3 : colors.controlHover}
        onPress={press}
        onLayout={(event: LayoutChangeEvent) => {
          width.value = event.nativeEvent.layout.width;
          height.value = event.nativeEvent.layout.height;
          onLayout?.(event);
        }}
        style={[styles.face, room, styles.under, off && fixed.off, style]}
      >
        <View style={[styles.over, round]} />
        {face(tone === "danger" ? colors.bad : colors.ink)}
        <Animated.View aria-hidden style={[fixed.fill, shown]}>
          <Animated.View style={[fixed.window, slid]}>
            <Animated.View style={[styles.face, styles[tone], room, fixed.whole, kept]}>
              <View style={[styles[`${tone}Over`], round]} />
              {face(colors.onAccent)}
            </Animated.View>
          </Animated.View>
        </Animated.View>
      </Press>
    </GestureDetector>
  );
}

const fixed = StyleSheet.create({
  off: { opacity: 0.5 },
  fill: { ...StyleSheet.absoluteFill, pointerEvents: "none" },
  window: { position: "absolute", top: -OUT, bottom: -OUT, left: -OUT, right: -OUT, overflow: "hidden" },
  whole: { position: "absolute", top: OUT, bottom: OUT, left: OUT, right: OUT },
});

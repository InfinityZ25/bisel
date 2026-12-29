"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, TextInput, View, type AccessibilityActionEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture, type PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSequence } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Minus, Plus } from "../icons";
import { useTextScale } from "../icons/icon";
import { seeThrough } from "../lib/color";
import { feel } from "../lib/feel";
import { noOutline, useFocusRing } from "../lib/focus";
import { touch } from "../lib/haptics";
import { needs } from "../lib/needs";
import { useOwn, useSteady } from "../lib/own";
import { between, rubberband, snap } from "../lib/physics";
import { Press, reach } from "../lib/press";
import * as say from "../lib/say";
import { easeTo, springTo } from "../lib/spring";
import { useForward, useLocale, useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import { control, text as letters } from "../theme/tokens";

import type { ButtonSize } from "./button";
import { useField } from "./field";
import { Limit } from "./limit";
import { Text, useLetters } from "./text";
import { Ticker } from "./ticker";

export type NumberStepperProps = Omit<ViewProps, "children" | "style"> & {
  value?: number;
  defaultValue?: number;
  /** On every step of the way. */
  onValueChange?: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Writes the figure with its unit, to be seen and to be read aloud: 2 → "2 nights". It's typed without it. */
  format?: (value: number) => string;
  size?: ButtonSize;
  disabled?: boolean;
  /** Wrong. In a Field, its error says so. */
  invalid?: boolean;
  style?: StyleProp<ViewStyle>;
};

/** Between the frame and what's in it, its line and the space inside. */
const PAD = 4;
const web = Platform.OS === "web";

/* Made once for each language: making one takes a hundred times as long as using it. */
const made = new Map<string, Intl.NumberFormat>();
function written(locale: string, decimals: number, grouped = true) {
  const key = `${locale} ${decimals} ${grouped}`;
  let format = made.get(key);
  if (!format) made.set(key, (format = new Intl.NumberFormat(locale, { minimumFractionDigits: decimals, ...(!grouped && { maximumFractionDigits: Math.max(decimals, 6), useGrouping: false }) })));
  return format;
}

/** A number the way someone types it, with either separator. Null when it isn't one. The web's parseAmount. */
function readNumber(typed: string, locale: string): number | null {
  const bare = typed.replace(/[\s\u00a0\u202f'’]/g, "").replace(/^[−–]/, "-");
  if (!/^[-+]?[\d.,]*\d[\d.,]*$/.test(bare)) return null;
  const decimal = written(locale, 1).format(0.5).replace(/\d/g, "");
  const [comma, dot] = [bare.lastIndexOf(","), bare.lastIndexOf(".")];
  let point = "";
  if (comma >= 0 && dot >= 0) point = comma > dot ? "," : ".";
  else if (comma >= 0 || dot >= 0) {
    const used = comma >= 0 ? "," : ".";
    const pieces = bare.split(used);
    // By itself it's the language that says what it is, unless what follows can only be decimals.
    if (pieces.length === 2 && (used === decimal || pieces[1]!.length !== 3)) point = used;
    else if (pieces.slice(1).some((piece) => piece.length !== 3)) return null;
  }
  const at = point ? bare.lastIndexOf(point) : -1;
  if (point && bare.indexOf(point) !== at) return null;
  const whole = (at >= 0 ? bare.slice(0, at) : bare).replace(/[.,]/g, "");
  const value = Number(at >= 0 ? `${whole}.${bare.slice(at + 1)}` : whole);
  return Number.isFinite(value) ? value : null;
}

const useStyles = makeStyles(({ colors, edges, halves, radius }) => ({
  box: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", alignSelf: "flex-start", maxWidth: "100%", padding: 3, borderRadius: radius.control },
  rest: edges.field,
  focus: edges.fieldFocus,
  bad: edges.fieldBad,
  badFocus: edges.fieldBadFocus,
  off: edges.fieldOff,
  button: { alignItems: "center", justifyContent: "center", borderRadius: Math.max(0, radius.control - PAD), ...halves.raised.under },
  edge: { ...StyleSheet.absoluteFill, borderRadius: Math.max(0, radius.control - PAD), pointerEvents: "none", ...halves.raised.over },
  typed: { color: colors.ink },
}));

const numberStepperWords = { decrease: say.decrease, increase: say.increase, stepDone: say.stepDone };

/**
 * A small number, a press at a time. Hold a button and it runs, faster the
 * longer it's held; take the figure sideways to go further, or press it and type.
 */
export const NumberStepper = (props: NumberStepperProps) => (
  // Its frame is a pill, and letters twice as large would break it.
  <Limit to={1.5}>
    <Stepper {...props} />
  </Limit>
);

function Stepper({ value, defaultValue, onValueChange, min = 0, max = Number.POSITIVE_INFINITY, step = 1, format, size = "md", disabled: off, invalid: wrong, style, "aria-label": label, accessibilityHint, onFocus, onBlur, ...props }: NumberStepperProps) {
  const t = useWords(numberStepperWords);
  const locale = useLocale();
  const { colors, scheme } = useTheme();
  const styles = useStyles();
  const still = useStill();
  const forward = useForward();
  const scale = useTextScale();
  const ring = useFocusRing();
  const { named, disabled, invalid, control: focusable } = useField({ "aria-label": label, accessibilityHint, disabled: off, invalid: wrong });
  const [now, change] = useOwn(value, defaultValue ?? between(0, min, max), onValueChange);
  const decimals = (String(step).split(".")[1] ?? "").length;
  const print = format ?? ((each: number) => written(locale, decimals).format(each));

  // Presses can come faster than it's drawn.
  const newest = useRef(now);
  useLayoutEffect(() => {
    newest.current = now;
  });
  const set = useSteady((next: number) => {
    if (next === newest.current) return;
    newest.current = next;
    change(next);
  });

  /** What's being typed. Null while the figure is on show. */
  const [typing, setTyping] = useState<string | null>(null);
  /** Whether that has been typed, and not yet counted. */
  const typed = useRef(false);
  const type = useSteady(() => {
    if (disabled || typing !== null) return;
    typed.current = false;
    setTyping(written(locale, decimals, false).format(newest.current));
  });
  // A press on the label of its field comes here as well.
  useImperativeHandle(focusable, () => ({ focus: type }), [type]);
  /** What was typed, if it's a number, becomes the value. */
  const take = () => {
    const said = typed.current && typing !== null ? readNumber(typing, locale) : null;
    if (said !== null) set(snap(said, min, max, step));
    typed.current = false;
    setTyping(null);
  };

  /** How far the figure is being pulled from its place. */
  const lean = useSharedValue(0);
  const shown = useSharedValue(1);
  const move = (way: 1 | -1, by = 1) => {
    const from = newest.current;
    // Running fast it goes by round numbers.
    const stride = step * by;
    const next = by === 1 ? from + way * step : way > 0 ? (Math.floor(from / stride + 1e-9) + 1) * stride : (Math.ceil(from / stride - 1e-9) - 1) * stride;
    const to = snap(next, min, max, step);
    touch(to === min || to === max ? "tap" : "tick");
    if (to !== from) set(to);
    // At the end already: the figure strains that way and comes back.
    else if (still) shown.value = withSequence(easeTo(0.35, 130), easeTo(1, 130));
    else {
      // Already where it's going, it wouldn't set off.
      lean.value = way * 0.01;
      lean.value = springTo(0, { velocity: way * 300, response: 0.3, damping: 0.55, precision: 0.05, still: false });
    }
    return to !== from;
  };

  /** The latest of it, for what's called long after it was drawn. */
  const run = useRef(move);
  run.current = move;

  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const stop = () => clearTimeout(timer.current);
  useEffect(() => stop, []);
  /** Whether it has stepped since it was pressed, and the end of the press needn't. */
  const stepped = useRef(false);
  const press = useSteady((way: 1 | -1) => {
    stop();
    if (typing !== null) take();
    // The finger may be about to scroll, so its first step waits until it's a press.
    stepped.current = false;
    let count = 0;
    const far = Number.isFinite(max) && Number.isFinite(min) ? (max - min) / step > 60 : true;
    const again = () => {
      stepped.current = true;
      count += 1;
      if (run.current(way, count > 24 && far ? 10 : 1)) timer.current = setTimeout(again, Math.max(45, 130 * 0.92 ** count));
    };
    timer.current = setTimeout(again, 400);
  });
  /** Where a drag starts from. What's drawn after it has begun doesn't change that. */
  const start = useSharedValue(now);
  useEffect(() => {
    start.value = now;
  }, [now, start]);
  const from = useSharedValue(now);
  const said = useSharedValue(now);
  const open = typing === null && !disabled;
  const [onPan, onTap] = useMemo(() => {
    /** How many points a step is: the whole way in 260, and never so few that it can't be aimed. */
    const each = between((260 * step) / (max - min || 1), 4, 14);
    return [
      {
        testID: props.testID,
        enabled: open,
        // Up and down is still the list's.
        activeOffsetX: [-4, 4] as [number, number],
        failOffsetY: [-10, 10] as [number, number],
        hitSlop: { vertical: PAD },
        onActivate: () => {
          "worklet";
          from.value = said.value = start.value;
        },
        onUpdate: ({ translationX }: PanGestureActiveEvent) => {
          "worklet";
          const wanted = from.value + (translationX * forward * step) / each;
          const next = snap(wanted, min, max, step);
          if (next !== said.value) {
            said.value = next;
            feel(next === min || next === max ? "tap" : "tick");
            scheduleOnRN(set, next);
          }
          // The figure hints at the hand more than it follows it. It may still be coming back from the last time.
          lean.value = springTo(still ? 0 : rubberband(((wanted - between(wanted, min, max)) / step) * each, 11, 0.4), { response: 0.08, precision: 0.05, still });
        },
        onDeactivate: () => {
          "worklet";
          lean.value = springTo(0, { response: 0.3, damping: 0.6, precision: 0.05, still });
        },
      },
      {
        testID: props.testID && `${props.testID}-tap`,
        enabled: open,
        maxDistance: 5,
        hitSlop: { vertical: PAD },
        onActivate: () => {
          "worklet";
          scheduleOnRN(type);
        },
      },
    ];
  }, [props.testID, open, min, max, step, still, forward, set, type, start, from, said, lean]);
  const pan = usePanGesture(onPan);
  const tap = useTapGesture(onTap);
  const gesture = useSimultaneousGestures(pan, tap);
  const face = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ translateX: lean.value * forward }] }), needs([shown, lean, forward]));

  const across = control[size].height - 2 * PAD + 16 * (scale - 1);
  const lettering = control[size].text;
  const ends = [min, max].filter(Number.isFinite).map(print);
  const { style: typeface, ...scaling } = useLetters(lettering, "medium");
  const button = (way: 1 | -1) => {
    const Icon = way > 0 ? Plus : Minus;
    const end = way > 0 ? now >= max : now <= min;
    return (
      <Press
        testID={props.testID && `${props.testID}-${way > 0 ? "increase" : "decrease"}`}
        aria-label={way > 0 ? t.increase : t.decrease}
        disabled={disabled}
        tabIndex={-1}
        hitSlop={reach(across)}
        tint={scheme === "light" ? colors.surface3 : colors.controlHover}
        onPressIn={() => press(way)}
        onPressOut={stop}
        onPress={() => {
          stop();
          if (!stepped.current) move(way);
          stepped.current = false;
        }}
        style={[styles.button, { width: across, height: across }]}
      >
        <View style={styles.edge} />
        {/* In a view of its own, or a browser would lay the colour of the press over it. */}
        <View><Icon size={16} color={disabled || end ? seeThrough(colors.ink3, 0.5) : colors.ink2} strokeWidth={1.75} /></View>
      </Press>
    );
  };
  const held = typing !== null || ring.shown;
  const keys: Record<string, number> = { ArrowUp: 1, ArrowRight: forward, ArrowDown: -1, ArrowLeft: -forward, PageUp: 10, PageDown: -10 };
  return (
    <View
      {...props}
      {...named}
      // While it's typed in, the field inside is what's read and moved about in.
      accessible={typing === null}
      accessibilityRole="adjustable"
      aria-disabled={disabled || undefined}
      // Only whole ones cross over to a phone, so what it says is in the words.
      aria-valuenow={Math.round(now)}
      aria-valuemin={Number.isFinite(min) ? Math.floor(min) : undefined}
      aria-valuemax={Number.isFinite(max) ? Math.ceil(max) : undefined}
      aria-valuetext={print(now)}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }, { name: "activate" }]}
      onAccessibilityAction={({ nativeEvent: { actionName } }: AccessibilityActionEvent) => {
        if (disabled) return;
        if (actionName === "activate") type();
        else move(actionName === "increment" ? 1 : -1);
      }}
      {...(web && {
        focusable: !disabled,
        tabIndex: disabled || typing !== null ? -1 : 0,
        onKeyDown: (event: { nativeEvent: { key: string }; preventDefault: () => void }) => {
          const { key } = event.nativeEvent;
          if (disabled || typing !== null) return;
          const end = key === "Home" ? min : key === "End" ? max : null;
          if (key === "Enter") type();
          else if (end !== null && Number.isFinite(end)) set(end);
          else if (keys[key] === undefined) return;
          else if (Math.abs(keys[key]!) === 1) move(keys[key] as 1 | -1);
          else set(snap(newest.current + keys[key]! * step, min, max, step));
          event.preventDefault();
        },
      })}
      onFocus={(event) => {
        ring.onFocus(event);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        ring.onBlur();
        onBlur?.(event);
      }}
      style={[styles.box, { minHeight: control[size].height }, disabled ? styles.off : invalid ? (held ? styles.badFocus : styles.bad) : held ? styles.focus : styles.rest, style]}
    >
      <View aria-hidden>{button(-1)}</View>
      {/* As wide as its longest figure, so nothing moves when a digit is added. It takes the room and the figure is laid over it: one that grows itself takes all there is on a phone, and in a row its name would be left with none. */}
      <View aria-hidden style={fixed.between}>
        {ends.map((each, index) => <Text key={index} size={lettering} weight="medium" tabular numberOfLines={1} style={fixed.room}>{each}</Text>)}
      </View>
      <GestureDetector gesture={gesture}>
        <View style={[fixed.figure, { start: across + PAD, end: across + PAD }]}>
          <Animated.View testID={props.testID && `${props.testID}-figure`} aria-hidden style={[fixed.seen, face]}>
            <View style={typing !== null && fixed.away}><Ticker size={lettering} weight="medium" tone={disabled ? "ink3" : "ink"}>{print(now)}</Ticker></View>
          </Animated.View>
          {typing !== null && (
            <TextInput
              {...named}
              {...scaling}
              testID={props.testID && `${props.testID}-input`}
              autoFocus
              selectTextOnFocus
              value={typing}
              keyboardType={min < 0 ? "numbers-and-punctuation" : decimals ? "decimal-pad" : "number-pad"}
              keyboardAppearance={scheme}
              returnKeyType="done"
              // An iPhone's figures have no key to be done with, so it gets one over them.
              {...({ inputAccessoryViewButtonLabel: t.stepDone } as object)}
              selectionColor={colors.accent}
              cursorColor={colors.accent}
              selectionHandleColor={colors.accent}
              underlineColorAndroid="transparent"
              maxLength={24}
              onChangeText={(next) => {
                setTyping(next);
                const read = readNumber(next, locale);
                // Half-way through typing 15, the 1 may be too little to count.
                typed.current = read === null || snap(read, min, max, step) !== read;
                if (read !== null && !typed.current) set(read);
              }}
              onBlur={take}
              // Under a finger a browser comes closer to letters under 16.
              style={[StyleSheet.absoluteFill, fixed.input, typeface, styles.typed, { lineHeight: undefined, ...(web && { fontSize: Math.max(16, letters[lettering].fontSize * scale) }) }, noOutline]}
            />
          )}
        </View>
      </GestureDetector>
      <View aria-hidden>{button(1)}</View>
    </View>
  );
}

const fixed = StyleSheet.create({
  between: { flexShrink: 1, minWidth: 44, paddingHorizontal: 10 },
  figure: { position: "absolute", top: 0, bottom: 0, alignItems: "center", justifyContent: "center", overflow: "hidden", ...(web && ({ cursor: "ew-resize", touchAction: "pan-y", userSelect: "none" } as object)) },
  room: { height: 0, opacity: 0, pointerEvents: "none" },
  // The digits come and go as it changes, and a browser forgets a finger that came down on one that has gone.
  seen: { pointerEvents: "none" },
  away: { opacity: 0 },
  input: { padding: 0, margin: 0, borderWidth: 0, backgroundColor: "transparent", textAlign: "center", fontVariant: ["tabular-nums"] },
});

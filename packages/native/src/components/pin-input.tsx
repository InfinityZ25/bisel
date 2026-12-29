"use client";

import { useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type Ref } from "react";
import { Platform, StyleSheet, TextInput, View, type GestureResponderEvent, type LayoutChangeEvent, type StyleProp, type TextInputProps, type ViewStyle } from "react-native";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withDelay, withSequence, type SharedValue } from "react-native-reanimated";

import { useTextScale } from "../icons/icon";
import { noOutline } from "../lib/focus";
import { useAutoFocus } from "../lib/layer";
import { touch } from "../lib/haptics";
import { needs } from "../lib/needs";
import { useOwn } from "../lib/own";
import { easeTo, springTo } from "../lib/spring";
import { useStill, useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { useField } from "./field";
import { Text } from "./text";
import { Tick } from "./tick";

/* The web's own: a box, how tall it is, the space to the next and how much more there is between two groups. */
const [BOX, TALL, GAP, MORE] = [44, 52, 8, 12];
const web = Platform.OS === "web";

export type PinInputProps = Omit<TextInputProps, "style" | "value" | "defaultValue" | "editable" | "readOnly" | "multiline" | "maxLength" | "secureTextEntry" | "onChangeText" | "selection" | "ref"> & {
  /** How many characters the code has. */
  length?: number;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /**
   * Once every box is full. Answer whether it's right, now or later: at false
   * it shakes once and empties, at true it settles into a tick.
   */
  onComplete?: (code: string) => boolean | void | Promise<boolean | void>;
  /** Leaves a wider space after every so many boxes: 3 for 123 456. */
  every?: number;
  /** Shows dots, for a code that is always the same. */
  mask?: boolean;
  /** Takes letters too, and writes them as capitals. */
  letters?: boolean;
  disabled?: boolean;
  /** Wrong. It shakes as it comes. In a Field, its error says so. */
  invalid?: boolean;
  style?: StyleProp<ViewStyle>;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

type State = "typing" | "checking" | "wrong" | "right";

const useStyles = makeStyles(({ colors, edges, radius }) => {
  const corner = { borderRadius: Math.min(radius.control, 12) };
  const { outlineWidth: _, outlineColor: __, outlineOffset: ___, outlineStyle: ____, ...rest } = edges.field;
  const frame = { ...corner, position: "absolute", top: 0, bottom: 0, left: 0, alignItems: "center", justifyContent: "center", pointerEvents: "none" } as const;
  return {
    box: { ...rest, ...corner, overflow: "hidden" },
    wrong: { borderColor: colors.bad },
    off: { backgroundColor: colors.surface3, borderColor: colors.lineStrong },
    frame: { ...frame, ...edges.fieldFocus, backgroundColor: "transparent" },
    frameWrong: { ...frame, ...edges.fieldBadFocus, backgroundColor: "transparent" },
    caret: { width: 1.5, borderRadius: 1, backgroundColor: colors.ink },
    right: { backgroundColor: colors.goodSoft, borderWidth: 1, borderColor: colors.good, ...corner },
    disc: { backgroundColor: colors.good, borderRadius: 999 },
  };
});

/** Where each box stands, in a room this wide. They shrink together where there isn't enough. */
function placesOf(length: number, every: number | undefined, room: number, box: number) {
  const wider = (at: number) => (every ? Math.floor(at / every) * MORE : 0);
  const gaps = (length - 1) * GAP + wider(length - 1);
  const natural = length * box + gaps;
  const across = (Math.min(room || natural, natural) - gaps) / length;
  return { natural, across, left: Array.from({ length }, (_, at) => at * (across + GAP) + wider(at)) };
}

/** Half a second there and half not. A clock of its own, not a frame loop, and still for whoever asked for that. */
function Caret({ height, late }: { height: number; late: boolean }) {
  const styles = useStyles();
  const still = useStill();
  const shown = useSharedValue(late ? 0 : 1);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const turn = (on: boolean, wait: number) => {
      timer = setTimeout(() => {
        shown.value = on ? 1 : 0;
        if (!still || !on) turn(!on, on ? 605 : 495);
      }, wait);
    };
    // What was wrong leaves before the caret comes.
    if (late) turn(true, 220);
    else if (!still) turn(false, 605);
    return () => clearTimeout(timer);
  }, [still, late, shown]);
  const blink = useAnimatedStyle(() => ({ opacity: shown.value }), needs([shown]));
  return <Animated.View style={[styles.caret, { height }, blink]} />;
}

type BoxProps = { char: string; at: number; across: number; height: number; font: number; mask: boolean; state: State; disabled: boolean; /** How many come or go before it, when several do together. */ wait: number; /** The light that passes along a code that's being looked up: its clock, in milliseconds, and how much of it there is. */ clock: SharedValue<number>; dim: SharedValue<number> };

/** One box. It remembers its character for as long as that takes to leave. */
function Box({ char, at, across, height, font, mask, state, disabled, wait, clock, dim }: BoxProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  const still = useStill();
  const [shown, setShown] = useState(char);
  if (char && char !== shown) setShown(char);
  const filled = Boolean(char);
  const there = useSharedValue(filled ? 1 : 0);
  const first = useRef(true);
  useLayoutEffect(() => {
    if (first.current) return void (first.current = false);
    const comes = filled ? easeTo(1, 200) : easeTo(0, 90);
    const later = still ? 0 : wait * (filled ? 40 : 24);
    there.value = later ? withDelay(later, comes) : comes;
  }, [filled]);
  const style = useAnimatedStyle(() => {
    // 1.2 seconds from bright to dim and back, and each box a little after the last.
    const gone = clock.value - at * 90;
    const turn = gone > 0 ? (gone % 1200) / 480 : 0;
    const half = turn < 1 ? turn : Math.max(0, 2 - turn);
    const light = 1 - 0.75 * dim.value * half * half * (3 - 2 * half);
    return { opacity: there.value * light, transform: still ? [] : [{ translateY: 4 * (1 - there.value) }, { scale: 0.86 + 0.14 * there.value }] };
  }, needs([there, clock, dim, at, still]));
  const ink = disabled ? colors.ink3 : state === "wrong" ? colors.bad : colors.ink;
  return (
    <View style={[styles.box, fixed.middle, { width: across, height }, state === "wrong" && styles.wrong, disabled && styles.off]}>
      <Animated.View style={style}>
        <Letter char={shown} font={font} mask={mask} ink={ink} />
      </Animated.View>
    </View>
  );
}

function Letter({ char, font, mask, ink }: { char: string; font: number; mask: boolean; ink: string }) {
  if (mask) return <View style={{ width: font * 0.6, height: font * 0.6, borderRadius: 999, backgroundColor: ink }} />;
  return <Text allowFontScaling={false} size="heading" weight="semibold" tabular style={{ fontSize: font, lineHeight: font * 1.4, letterSpacing: 0, color: ink }}>{char}</Text>;
}

type RightProps = { code: string; left: number[]; across: number; height: number; font: number; mask: boolean; width: number };

/** Right: it turns green from box to box, then they meet in the middle as a tick. */
function Right({ code, left, across, height, font, mask, width }: RightProps) {
  const styles = useStyles();
  const { colors, motion } = useTheme();
  const still = useStill();
  const met = still ? 120 : code.length * 45 + 140;
  const shown = useSharedValue(0);
  const grown = useSharedValue(still ? 1 : 0.7);
  useEffect(() => {
    shown.value = withDelay(met + 130, easeTo(1, 140));
    if (!still) grown.value = withDelay(met + 130, springTo(1, { ...motion.springs.slow, precision: 0.002 }));
  }, []);
  const disc = useAnimatedStyle(() => ({ opacity: shown.value, transform: [{ scale: grown.value }] }), needs([shown, grown]));
  return (
    <View style={[StyleSheet.absoluteFill, fixed.middle]}>
      {[...code].map((char, at) => (
        <Green key={at} char={char} at={at} met={met} left={left[at]!} across={across} height={height} font={font} mask={mask} to={width / 2 - left[at]! - across / 2} />
      ))}
      <Animated.View style={[styles.disc, fixed.middle, { width: height, height }, disc]}>
        <Tick size={height / 2} stroke={2.5} color={colors.surface} draws wait={met + 260} />
      </Animated.View>
    </View>
  );
}

function Green({ char, at, met, left, across, height, font, mask, to }: { char: string; at: number; met: number; left: number; across: number; height: number; font: number; mask: boolean; to: number }) {
  const styles = useStyles();
  const { colors, motion } = useTheme();
  const still = useStill();
  const lit = useSharedValue(0);
  const letter = useSharedValue(1);
  const way = useSharedValue(0);
  useEffect(() => {
    const comes = still ? 0 : at * 45;
    lit.value = withDelay(comes, withSequence(easeTo(1, 160), withDelay(met + 10 - comes, easeTo(0, 120, "linear"))));
    letter.value = withDelay(met, easeTo(0, 120));
    if (!still) way.value = withDelay(met, springTo(to, { ...motion.springs.slow }));
  }, []);
  const box = useAnimatedStyle(() => ({ opacity: lit.value, transform: [{ translateX: way.value }] }), needs([lit, way]));
  const inside = useAnimatedStyle(() => ({ opacity: letter.value }), needs([letter]));
  return (
    <Animated.View style={[styles.right, fixed.middle, { position: "absolute", top: 0, left, width: across, height }, box]}>
      <Animated.View style={inside}><Letter char={char} font={font} mask={mask} ink={colors.good} /></Animated.View>
    </Animated.View>
  );
}

/**
 * A code from a message or a card, a character to a box. Underneath it's one
 * field: the phone offers the code it was sent, and pasting fills it all. A
 * press on a box goes back to it, and what's typed takes its place.
 */
export function PinInput({ length = 6, value, defaultValue = "", onValueChange, onComplete, every, mask = false, letters = false, disabled: off, invalid: bad, style, ref, onFocus, onBlur, onPress, "aria-label": named, accessibilityHint, testID, autoFocus, ...props }: PinInputProps) {
  const [own, change] = useOwn(value, defaultValue, onValueChange);
  const code = own.slice(0, length);
  const field = useField({ "aria-label": named, accessibilityHint, disabled: off, invalid: bad });
  const { scheme } = useTheme();
  const styles = useStyles();
  const still = useStill();
  const scale = useTextScale();
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const arrives = useAutoFocus(input, autoFocus);
  useImperativeHandle(ref, () => input.current!, []);
  useImperativeHandle(field.control, () => ({ focus: () => input.current?.focus() }), []);

  /** Which box is next. `sent` when a hand sent it there and the field has to be told: typed at the end, it's there already. */
  const [place, setPlace] = useState({ at: Math.min(code.length, length - 1), sent: false });
  const [focused, setFocused] = useState(false);
  const [state, setState] = useState<State>("typing");
  // Characters that come or go together do it one after another, from this box on.
  const [wave, setWave] = useState({ from: 0, by: 0 });
  const at = Math.min(place.at, code.length, length - 1);

  // The code was emptied by whoever holds it: it can be typed again.
  if ((state === "right" || state === "checking") && code.length < length) setState("typing");
  const now = useRef(code);
  now.current = code;
  const busy = state === "checking" || state === "right";

  const [room, setRoom] = useState(0);
  const { natural, across, left } = useMemo(() => placesOf(length, every, room, BOX * Math.min(scale, 1.5)), [length, every, room, scale]);
  // As large as the reader's letters are, for as long as they fit in their box.
  const font = Math.min(20 * Math.min(scale, 2), across * (letters ? 0.72 : 0.9));
  const height = Math.max(TALL, font * 1.4 + 24);

  const shake = useSharedValue(0);
  const refuse = () => {
    touch("bad");
    // It's where it's going already, and Reanimated leaves out a move to where something is, unless it's one of a series.
    if (!still) shake.value = springTo(0, { velocity: 1100, response: 0.17, damping: 0.2, precision: 0.05 });
  };
  // An error that comes from outside shakes it as well, the moment it comes.
  const knew = useRef(field.invalid);
  useEffect(() => {
    if (field.invalid && !knew.current && state !== "wrong") refuse();
    knew.current = field.invalid;
  }, [field.invalid, state]);

  const clock = useSharedValue(0);
  const dim = useSharedValue(0);
  useEffect(() => {
    if (state !== "checking") return;
    clock.value = 0;
    // Once it has been long enough to wonder. It goes on for ten minutes, and nobody waits that long.
    clock.value = withDelay(300, easeTo(600_000, 600_000, "linear"));
    dim.value = easeTo(1, 0);
    return () => {
      dim.value = easeTo(0, 120, "out", (there) => {
        "worklet";
        if (there) cancelAnimation(clock);
      });
    };
  }, [state, clock, dim]);

  // The frame goes to the box that's next. It has no place to come from when the focus has only just arrived.
  const shown = focused && !busy && !field.disabled;
  const x = useSharedValue(left[at]!);
  const wasShown = useRef(false);
  useLayoutEffect(() => {
    if (shown) x.value = easeTo(left[at]!, wasShown.current && !still ? 160 : 0);
    wasShown.current = shown;
  }, [at, shown, left, still, x]);

  const latest = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(
    () => () => {
      latest.current += 1;
      clearTimeout(timer.current);
    },
    [],
  );
  const set = (next: string, to: number) => {
    const by = next.length - code.length;
    setWave(Math.abs(by) === 1 ? { from: 0, by: 0 } : by > 0 ? { from: code.length, by: 1 } : { from: code.length - 1, by: -1 });
    setPlace({ at: to, sent: false });
    if (next === code) return;
    change(next);
    clearTimeout(timer.current);
    setState("typing");
    const turn = ++latest.current;
    if (next.length < length) return;
    const answer = (right: boolean | void) => {
      if (turn !== latest.current) return;
      if (right === undefined) return setState("typing");
      setState(right ? "right" : "wrong");
      if (right) {
        touch("good");
        // There's nothing left to type, and the keyboard covers what comes next.
        if (!web) input.current?.blur();
        return;
      }
      refuse();
      // Long enough to see which code it was.
      timer.current = setTimeout(() => {
        if (turn !== latest.current) return;
        setWave({ from: length - 1, by: -1 });
        setPlace({ at: 0, sent: false });
        change("");
      }, 480);
    };
    const result = onComplete?.(next);
    if (result && typeof result === "object") {
      setState("checking");
      // What's said of a code that has been taken away since is nothing to the one that's there.
      const later = (right: boolean | void) => now.current === next && answer(right);
      result.then(later, () => later(undefined));
    } else answer(result);
  };
  const onType = (raw: string) => {
    if (busy) return;
    const next = (letters ? raw.replace(/[^\p{L}\d]/gu, "").toUpperCase() : raw.replace(/\D/g, "")).slice(0, length);
    // A character that can't be in the code mustn't take the place of one that is.
    if (raw.length >= code.length && next.length < code.length) return setPlace({ at, sent: true });
    const replaced = at < code.length ? 1 : 0;
    set(next, Math.max(0, Math.min(at + next.length - (code.length - replaced), length)));
  };
  /** The box under this place, or the one that's next if that's before it. */
  const goTo = (from: number) => {
    const pressed = left.findLastIndex((edge) => from >= edge - GAP / 2);
    setPlace({ at: Math.min(Math.max(0, pressed), code.length), sent: true });
  };
  // A browser's field has a click and no press.
  const presses: Pick<TextInputProps, "onPress"> = web
    ? ({ onClick: (event: { nativeEvent: { offsetX: number } }) => goTo(event.nativeEvent.offsetX) } as object)
    : {
        onPress: (event: GestureResponderEvent) => {
          goTo(event.nativeEvent.locationX);
          onPress?.(event);
        },
      };

  const shaken = useAnimatedStyle(() => ({ transform: [{ translateX: shake.value }] }), needs([shake]));
  const slides = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }), needs([x]));
  // Right, the boxes give way to the ones that turn green. They come back as they were.
  const bare = useSharedValue(1);
  useEffect(() => {
    bare.value = state === "right" ? withDelay(still ? 160 : length * 45 + 160, easeTo(0, 0)) : easeTo(1, 120);
  }, [state, still, length, bare]);
  const stands = useAnimatedStyle(() => ({ opacity: bare.value }), needs([bare]));

  const looks: State = state === "typing" && field.invalid ? "wrong" : state;
  return (
    <View style={[fixed.root, { maxWidth: natural, height }, style]} onLayout={(event: LayoutChangeEvent) => setRoom(event.nativeEvent.layout.width)}>
      <Animated.View aria-hidden style={shaken}>
        <Animated.View style={[fixed.row, stands]}>
          {Array.from({ length }, (_, index) => (
            <View key={index} style={{ marginLeft: index ? left[index]! - left[index - 1]! - across : 0 }}>
              <Box char={code[index] ?? ""} at={index} across={across} height={height} font={font} mask={mask} state={looks} disabled={field.disabled} wait={wave.by ? Math.max(0, (index - wave.from) * wave.by) : 0} clock={clock} dim={dim} />
            </View>
          ))}
        </Animated.View>
        {state === "right" && <Right code={code} left={left} across={across} height={height} font={font} mask={mask} width={natural} />}
        {shown && (
          <Animated.View style={[looks === "wrong" ? styles.frameWrong : styles.frame, { width: across }, slides]}>
            {!code[at] && <Caret key={at} height={font * 1.1} late={state === "wrong"} />}
          </Animated.View>
        )}
      </Animated.View>
      <TextInput
        autoComplete="one-time-code"
        inputMode={letters ? "text" : "numeric"}
        autoCapitalize={letters ? "characters" : "none"}
        autoCorrect={false}
        spellCheck={false}
        keyboardAppearance={scheme}
        {...props}
        autoFocus={arrives}
        {...field.named}
        {...presses}
        {...((field.invalid || state === "wrong") && ({ "aria-invalid": true } as object))}
        {...((at < code.length || place.sent) && { selection: { start: at, end: Math.min(at + 1, code.length) } })}
        ref={input}
        testID={testID}
        value={code}
        onChangeText={onType}
        secureTextEntry={mask}
        editable={!field.disabled}
        aria-disabled={field.disabled || undefined}
        aria-busy={state === "checking" || undefined}
        caretHidden
        selectionColor="transparent"
        cursorColor="transparent"
        selectionHandleColor="transparent"
        underlineColorAndroid="transparent"
        allowFontScaling={false}
        onFocus={(event) => {
          setFocused(true);
          // Sent here by a label or by the field before, it goes on after what there is.
          setPlace((was) => (was.sent ? was : { at: code.length, sent: true }));
          onFocus?.(event);
        }}
        onBlur={(event) => {
          setFocused(false);
          onBlur?.(event);
        }}
        style={[fixed.input, noOutline]}
      />
    </View>
  );
}

const fixed = StyleSheet.create({
  root: { direction: "ltr", alignSelf: "flex-start", width: "100%" },
  row: { flexDirection: "row" },
  middle: { alignItems: "center", justifyContent: "center" },
  // Something at no opacity isn't touched on an iPhone, and isn't there for a screen reader on an Android. So it's its letters that can't be seen, by as little as can be told from nothing: a colour that's wholly clear counts as none on an Android, and they'd be black.
  input: { ...StyleSheet.absoluteFill, padding: 0, margin: 0, borderWidth: 0, backgroundColor: "transparent", fontSize: 16, color: Platform.OS === "android" ? "#00000001" : "transparent", ...(web && { opacity: 0 }) },
});

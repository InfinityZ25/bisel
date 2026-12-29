"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture, type PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { cancelAnimation, Easing, ReduceMotion, useAnimatedReaction, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";

import { ArrowLeft, ArrowRight, Check } from "../icons";
import { useTextScale, type IconType } from "../icons/icon";
import { announce } from "../lib/announce";
import { sideways } from "../lib/browser";
import { mix, rgb, seeThrough, toHex } from "../lib/color";
import { feel } from "../lib/feel";
import { noOutline, useFocusRing } from "../lib/focus";
import { touch } from "../lib/haptics";
import { wordsOf } from "../lib/names";
import { needs, needsOnWeb } from "../lib/needs";
import { useSteady } from "../lib/own";
import { between, project, rubberband, speedOf } from "../lib/physics";
import * as say from "../lib/say";
import { springTo } from "../lib/spring";
import { useForward, useStill, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import type { Theme } from "../theme/theme";
import { cuts } from "../theme/tokens";

import { Spinner } from "./spinner";
import { Swap } from "./swap";
import { Text } from "./text";

/** How tall it is, the room round the grip, and what's said and drawn on it. */
const sizes = { md: { high: 44, inset: 3, text: "small", mark: 18 }, lg: { high: 56, inset: 4, text: "body", mark: 20 } } as const;
/** How much of the way counts as all of it. */
const NEARLY = 0.94;
/** How far past its end a hand can pull, and how much of that is given. */
const [OVER, GIVE] = [40, 0.3];
/** How long it asks a screen reader's user whether they're sure, in milliseconds. */
const ASKS = 5000;

const slideToWords = { pressAgain: say.pressAgain, stepDone: say.stepDone };

export type SlideToProps = Omit<ViewProps, "children" | "style"> & {
  /** What it says while it waits: "Slide to answer". */
  children: ReactNode;
  /** Once, when it lands. Give back a promise and it waits there until that's done; if it fails, it runs back. */
  onSlide: () => void | Promise<unknown>;
  /** What it says when that's done: "Paid". Left out, "Done". */
  done?: ReactNode;
  /** What's on the grip: an arrow, unless you say otherwise. */
  icon?: IconType;
  /** Good for what begins something, bad for what ends it. */
  tone?: "accent" | "good" | "bad";
  size?: "md" | "lg";
  /** How long it stays done before it can be slid again, in milliseconds. `false` leaves it there for good. */
  again?: number | false;
  /** As it reaches the end. */
  onLand?: () => void;
  /** As it's back where it began, let go too soon or turned down. */
  onBack?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
};

/**
 * Something cut into the page, as deep as this: a shade under its upper lip, a
 * line round it, and light on the lower one. The kit's `track` and `groove` are
 * for what's a few points tall, and this is a channel for a thumb.
 */
function sunk({ colors, scheme, from }: Theme, fall: number, blur: number, line: string) {
  const lean = -(from.sun ?? 0);
  const light = Math.min(cuts[from.edge ?? "bevel"].edgeLight, from.contrast ? 1 : 2);
  const android = Platform.OS === "android";
  return [
    // A blurred shadow inside something is what costs an Android most.
    `inset ${lean * fall}px ${fall}px ${android ? 0 : blur}px 0px ${android ? seeThrough(colors.grooveShade, 0.7) : colors.grooveShade}`,
    `inset 0px 0px 0px 1px ${line}`,
    ...(light ? [`0px 1px 0px 0px ${seeThrough("#ffffff", Math.min(1, (scheme === "light" ? 0.95 : 0.13) * light))}`] : []),
  ].join(", ");
}

/** It stands a little higher than the thumb of a slider does, so it throws one more shadow. */
const high = ({ edges, from }: Theme) => [edges.grip.boxShadow, `${-5 * (from.sun ?? 0)}px 5px 10px -4px #00000059`].filter(Boolean).join(", ");

const useStyles = makeStyles((theme) => {
  const { colors, edges, radius, scheme, from } = theme;
  const day = scheme === "light";
  const ink = day ? "#1b1a18" : "#ffffff";
  const ends = (size: "md" | "lg") => (sizes[size].high / 2) * Math.min(1, from.round ?? 1);
  const ground = toHex(day ? mix(rgb(colors.groove), 0.65, rgb(colors.surface)) : mix(rgb(colors.canvas), 0.7, rgb("#000000")));
  const inner = (size: "md" | "lg") => ({ borderRadius: Math.min(radius.control, ends(size) - sizes[size].inset) });
  return {
    track: { backgroundColor: ground, boxShadow: sunk(theme, 2, 4, colors.wellEdge) },
    // Where it lands: a seat of its own size, sunk a little deeper than the track.
    seat: { backgroundColor: seeThrough(ink, day ? 0.035 : 0.05), boxShadow: sunk(theme, 1, 3, seeThrough(ink, day ? 0.06 : 0.09)) },
    md: { borderRadius: ends("md") },
    lg: { borderRadius: ends("lg") },
    mdIn: inner("md"),
    lgIn: inner("lg"),
    fill: edges.fill,
    grip: { ...edges.grip, boxShadow: high(theme) },
    accent: { backgroundColor: colors.accent },
    // By night the green that words are written in is too bright to have white on it.
    good: { backgroundColor: day ? colors.good : toHex(mix(rgb(colors.good), 0.68, rgb("#000000"))) },
    bad: { backgroundColor: colors.badFill },
  };
});

/** Where it is with it, on the thread that draws: at rest, in a hand, asking, on its way across, there, or on its way back. */
type Phase = "ready" | "held" | "asks" | "landing" | "there" | "back";
/** And for the eye and the ear. */
type State = "ready" | "asked" | "busy" | "done";

type Slide = { grip: number; inset: number; off: boolean; testID?: string; onTake: () => void; onLand: () => void; onHome: () => void };

/** The hand's side of it. JavaScript is told when it's taken, when it lands and when it's home again. */
function useSlide({ grip, inset, off, testID, onTake, onLand, onHome }: Slide) {
  const still = useStill();
  const forward = useForward();
  /** How far along the grip is, in points, and past its ends a little further than it's drawn. */
  const at = useSharedValue(0);
  const room = useSharedValue(0);
  const phase = useSharedValue<Phase>("ready");
  const from = useSharedValue(0);
  const moved = useSharedValue(0);
  const onGrip = useSharedValue(false);
  /** Whether letting go now would do it, which the hand is told as it changes. */
  const enough = useSharedValue(false);

  const moves = useMemo(
    () => ({
      across: (velocity?: number) => {
        "worklet";
        phase.value = "landing";
        at.value = springTo(room.value, { response: 0.26, damping: 0.92, velocity, precision: 0.3, still });
      },
      back: (velocity: number, tells: boolean) => {
        "worklet";
        phase.value = "back";
        at.value = springTo(0, { response: 0.4, damping: 0.78, velocity, precision: 0.3, still }, (there) => {
          "worklet";
          if (!there) return;
          phase.value = "ready";
          if (tells) scheduleOnRN(onHome);
        });
      },
      /** Half-way, for whoever can press but not slide. */
      ask: () => {
        "worklet";
        if (phase.value === "landing" || phase.value === "there") return;
        phase.value = "asks";
        at.value = springTo(room.value / 2, { response: 0.4, precision: 0.3, still });
      },
      /** It has another width, and stays at whichever end it was. */
      fit: (next: number) => {
        "worklet";
        room.value = next;
        if (phase.value === "there") at.value = next;
        else if (phase.value === "ready") at.value = 0;
      },
    }),
    [at, room, phase, still, onHome],
  );

  const [onPan, onTap] = useMemo(() => {
    const free = () => {
      "worklet";
      return phase.value !== "landing" && phase.value !== "there";
    };
    return [
      {
        ...sideways,
        testID,
        enabled: !off,
        // Along is its own, up and down is still the page's.
        activeOffsetX: [-3, 3] as [number, number],
        failOffsetY: [-12, 12] as [number, number],
        onBegin: (event: { x: number }) => {
          "worklet";
          const x = (forward === 1 ? event.x : room.value + grip + 2 * inset - event.x) - inset - grip / 2;
          onGrip.value = free() && room.value > 0 && Math.abs(x - between(at.value, 0, room.value)) <= grip / 2 + 8;
          // Caught on its way back, it's held where it is.
          if (onGrip.value) cancelAnimation(at);
        },
        onActivate: () => {
          "worklet";
          if (!onGrip.value) return;
          phase.value = "held";
          enough.value = false;
          from.value = between(at.value, 0, room.value);
          scheduleOnRN(onTake);
        },
        onUpdate: (event: PanGestureActiveEvent) => {
          "worklet";
          if (phase.value !== "held") return;
          moved.value = Date.now();
          const x = from.value + event.translationX * forward;
          const inside = between(x, 0, room.value);
          at.value = inside + rubberband(x - inside, OVER, GIVE);
          const now = x > room.value * NEARLY;
          if (now !== enough.value) {
            enough.value = now;
            feel("tick");
          }
        },
        onDeactivate: (event: PanGestureActiveEvent & { canceled?: boolean }) => {
          "worklet";
          if (phase.value !== "held") return;
          const thrown = event.canceled ? 0 : speedOf(event.velocityX, moved.value) * forward;
          const reached = at.value;
          if (!event.canceled && (reached > room.value * NEARLY || (thrown > 200 && reached + project(thrown, 0.996) > room.value))) moves.across(Math.max(0, thrown));
          else moves.back(between(thrown, -2400, 2400), true);
        },
        onFinalize: () => {
          "worklet";
          // Touched and not taken, it goes on with what it was doing.
          if (!onGrip.value || at.value === 0) return;
          if (phase.value === "back") moves.back(0, true);
          else if (phase.value === "asks") moves.ask();
          else if (phase.value === "ready") at.value = springTo(0, { response: 0.4, precision: 0.3, still });
        },
      },
      {
        ...sideways,
        testID: testID && `${testID}-tap`,
        enabled: !off,
        onActivate: () => {
          "worklet";
          // Pressed and not slid, it shows what to do by setting off.
          if (still || phase.value !== "ready" || at.value !== 0) return;
          // Sent to where it already is, Reanimated wouldn't begin, whatever the speed.
          at.value = 0.01;
          at.value = springTo(0, { response: 0.42, damping: 0.5, velocity: 420, precision: 0.3, still: false });
        },
      },
    ];
  }, [moves, testID, off, still, forward, grip, inset, onTake, at, room, phase, from, moved, onGrip, enough]);
  const pan = usePanGesture(onPan);
  const tap = useTapGesture(onTap);

  // It lands as it gets there, and not once the spring has settled.
  useAnimatedReaction(
    () => phase.value === "landing" && at.value >= room.value - 0.5,
    (there) => {
      if (!there) return;
      phase.value = "there";
      feel("thud");
      scheduleOnRN(onLand);
    },
    needsOnWeb([phase, at, room, onLand]),
  );
  return { at, room, moves, gesture: useSimultaneousGestures(pan, tap) };
}

type Pane = { at: SharedValue<number>; room: SharedValue<number> };

/**
 * Something done by sliding it across: to answer, to pay, to switch off. It
 * can't happen by a touch in passing, and it needs no question afterwards. It
 * takes the width it's given. With a screen reader it's pressed twice.
 */
export function SlideTo({ children, onSlide, done, icon, tone = "accent", size = "lg", again = 1800, onLand, onBack, disabled = false, style, onLayout, onFocus, onBlur, ...props }: SlideToProps) {
  const t = useWords(slideToWords);
  const styles = useStyles();
  const still = useStill();
  const forward = useForward();
  const ring = useFocusRing();
  const scale = useTextScale();
  const { high: tall, inset, text, mark: whole } = sizes[size];
  const grip = tall - 2 * inset;
  /** An icon grows with the letters, and the grip it's on doesn't. */
  const mark = whole * Math.min(1, 1.5 / scale);
  const [state, setState] = useState<State>("ready");
  const latest = useRef(state);
  const turn = (next: State) => {
    latest.current = next;
    setState(next);
  };
  const [width, setWidth] = useState(0);
  /** The light over the words goes by a few times, and then it rests. */
  const [shone, setShone] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      clearTimeout(timer.current);
    };
  }, []);

  const finished = done ?? t.stepDone;
  const onTake = useSteady(() => {
    clearTimeout(timer.current);
    setShone(true);
    turn("ready");
  });
  const onHome = useSteady(onBack);
  const land = useSteady(() => {
    clearTimeout(timer.current);
    setShone(true);
    onLand?.();
    const finish = () => {
      if (gone.current) return;
      turn("done");
      announce(wordsOf(finished) ?? t.stepDone);
      if (again === false) return;
      timer.current = setTimeout(() => {
        turn("ready");
        scheduleOnUI(moves.back, 0, false);
      }, again);
    };
    const result = onSlide();
    if (!result) return finish();
    turn("busy");
    result.then(
      () => {
        if (!gone.current) touch("good");
        finish();
      },
      () => {
        if (gone.current) return;
        touch("bad");
        turn("ready");
        scheduleOnUI(moves.back, 0, true);
      },
    );
  });
  const { at, room, moves, gesture } = useSlide({ grip, inset, off: disabled || state === "busy" || state === "done", testID: props.testID, onTake, onLand: land, onHome });

  /** A screen reader can press but not slide, so for it that's twice. */
  const press = () => {
    if (disabled || latest.current === "busy" || latest.current === "done") return;
    clearTimeout(timer.current);
    if (latest.current === "asked") {
      turn("ready");
      return scheduleOnUI(moves.across);
    }
    turn("asked");
    setShone(true);
    announce(t.pressAgain);
    scheduleOnUI(moves.ask);
    timer.current = setTimeout(() => {
      turn("ready");
      scheduleOnUI(moves.back, 0, true);
    }, ASKS);
  };

  const words = state === "done" ? finished : state === "asked" ? t.pressAgain : children;
  const Arrow = icon ?? (forward === 1 ? ArrowRight : ArrowLeft);
  const colour = styles[tone].backgroundColor;
  const aside = { paddingHorizontal: tall + 4, minHeight: tall };
  const faint = useAnimatedStyle(() => ({ opacity: between(1 - (between(at.value, 0, room.value) / (room.value || 1)) * 0.5, 0, 1) }), needs([at, room]));
  const slid = useAnimatedStyle(() => {
    // It can't leave its track: pulled past an end it's pressed against it.
    const inside = between(at.value, 0, room.value);
    return { transform: [{ translateX: inside * forward }, { scaleX: 1 - Math.min(0.12, Math.abs(at.value - inside) / 90) }] };
  }, needs([at, room, forward]));
  const said = (ink: "ink2" | "onAccent") => <Text size={text} weight="medium" tone={ink} style={fixed.centred}>{words}</Text>;
  return (
    <GestureDetector gesture={gesture}>
      <View
        aria-label={wordsOf(words) ?? undefined}
        {...props}
        accessible
        role="button"
        aria-disabled={disabled || state === "busy" || state === "done" || undefined}
        aria-busy={state === "busy" || undefined}
        // An iPhone says it one way and an Android the other. Left to themselves both would touch the middle of it, and nothing's there.
        onAccessibilityTap={press}
        {...(Platform.OS === "android" && { accessibilityActions: [{ name: "activate" }], onAccessibilityAction: press })}
        {...(Platform.OS === "web" && {
          focusable: !disabled,
          tabIndex: disabled ? -1 : 0,
          onKeyDown: (event: { nativeEvent: { key: string; repeat?: boolean }; preventDefault: () => void }) => {
            if (event.nativeEvent.key !== " " && event.nativeEvent.key !== "Enter") return;
            event.preventDefault();
            if (!event.nativeEvent.repeat) press();
          },
        })}
        onLayout={(event: LayoutChangeEvent) => {
          const next = event.nativeEvent.layout.width;
          setWidth(next);
          scheduleOnUI(moves.fit, Math.max(0, next - grip - 2 * inset));
          onLayout?.(event);
        }}
        onFocus={(event) => {
          ring.onFocus(event);
          onFocus?.(event);
        }}
        onBlur={(event) => {
          ring.onBlur();
          onBlur?.(event);
        }}
        style={[fixed.track, { minHeight: tall }, styles.track, styles[size], disabled && fixed.off, style, ring.shown ? ring.style : noOutline]}
      >
        <View style={[fixed.end, { top: inset, bottom: inset, end: inset, width: grip }, styles.seat, styles[`${size}In`]]} />
        <Animated.View aria-hidden style={[fixed.words, aside, faint]}>{said("ink2")}</Animated.View>
        {width > 0 && !shone && !still && !disabled && state === "ready" && (
          <Shine width={width} onRest={() => setShone(true)}>
            <View style={[fixed.words, aside, StyleSheet.absoluteFill]}><Text size={text} weight="medium" style={[fixed.centred, fixed.light]}>{words}</Text></View>
          </Shine>
        )}
        {/* Until it knows how wide it is there's nothing to uncover. */}
        {width > 0 && (
          <View aria-hidden style={[fixed.lit, { top: inset, bottom: inset, left: inset, right: inset }, styles[`${size}In`]]}>
            <Uncovered at={at} room={room} corner={styles[`${size}In`]}>
              {/* As wide as the whole of it, so that the words fall on the others. */}
              <View style={[StyleSheet.absoluteFill, fixed.middle, { left: -inset, right: -inset }, styles.fill, styles[tone]]}>
                <Swap id={state === "asked" || state === "done" ? state : "ready"} style={[fixed.fills, { paddingHorizontal: aside.paddingHorizontal }]}>{said("onAccent")}</Swap>
              </View>
            </Uncovered>
          </View>
        )}
        <Animated.View style={[fixed.end, { top: inset, bottom: inset, start: inset, width: grip }, slid]}>
          <View style={[fixed.grip, styles.grip, styles[`${size}In`]]}>
            <Swap id={state === "asked" ? "ready" : state}>
              {state === "busy" ? <Spinner size={mark} color={colour} /> : state === "done" ? <Check size={mark} color={colour} strokeWidth={2.25} /> : <Arrow size={mark} color={colour} strokeWidth={2} />}
            </Swap>
          </View>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

/** What's lit: a window that slides one way with what's in it sliding the other, so that it stands still and nothing is drawn again. */
function Uncovered({ at, room, corner, children }: Pane & { corner: StyleProp<ViewStyle>; children: ReactNode }) {
  const forward = useForward();
  const pane = useAnimatedStyle(() => {
    const inside = between(at.value, 0, room.value);
    // At rest it's all behind the grip, and its colour would show round the edge of it.
    return { opacity: inside > 0.5 ? 1 : 0, transform: [{ translateX: (inside - room.value) * forward }] };
  }, needs([at, room, forward]));
  const held = useAnimatedStyle(() => ({ transform: [{ translateX: (room.value - between(at.value, 0, room.value)) * forward }] }), needs([at, room, forward]));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, fixed.clip, corner, pane]}>
      <Animated.View style={[StyleSheet.absoluteFill, held]}>{children}</Animated.View>
    </Animated.View>
  );
}

/** How wide the light is, a window in a window: there's no soft edge to be had without a mask, and three steps look like one. */
const BANDS = [112, 76, 40];
/** Once across, and the rest until the next. */
const [CROSS, REST, TIMES] = [1300, 800, 3];

/** Light that goes over the words, the way they're to be slid. */
function Shine({ width, onRest, children }: { width: number; onRest: () => void; children: ReactNode }) {
  const forward = useForward();
  const gone = useSharedValue(0);
  const rest = useSteady(onRest);
  useLayoutEffect(() => {
    const plain = { easing: Easing.linear, reduceMotion: ReduceMotion.Never };
    gone.value = withDelay(350, withRepeat(withSequence(withTiming(1, { ...plain, duration: CROSS }), withDelay(REST, withTiming(0, { ...plain, duration: 0 }))), TIMES, false, (over) => {
      "worklet";
      if (over) scheduleOnRN(rest);
    }));
    return () => cancelAnimation(gone);
  }, [gone, rest]);
  return (
    <View aria-hidden style={fixed.shine}>
      {BANDS.map((band) => <Band key={band} band={band} gone={gone} width={width} forward={forward}>{children}</Band>)}
    </View>
  );
}

function Band({ band, gone, width, forward, children }: { band: number; gone: SharedValue<number>; width: number; forward: number; children: ReactNode }) {
  // They all have the same middle, and it goes from before the one side to past the other.
  const place = (share: number) => {
    "worklet";
    const middle = -BANDS[0]! / 2 + share * (width + BANDS[0]!);
    return (forward === 1 ? middle : width - middle) - band / 2;
  };
  const pane = useAnimatedStyle(() => ({ transform: [{ translateX: place(gone.value) }] }), needs([gone, width, band, forward]));
  const held = useAnimatedStyle(() => ({ transform: [{ translateX: -place(gone.value) }] }), needs([gone, width, band, forward]));
  return (
    <Animated.View style={[fixed.band, fixed.clip, { width: band }, pane]}>
      <Animated.View style={[fixed.band, { width }, held]}>{children}</Animated.View>
    </Animated.View>
  );
}

const web = Platform.OS === "web" && ({ cursor: "grab" } as object);
const fixed = StyleSheet.create({
  track: { alignSelf: "stretch", justifyContent: "center", userSelect: "none", ...web },
  off: { opacity: 0.5 },
  words: { alignItems: "center", justifyContent: "center", paddingVertical: 6 },
  centred: { textAlign: "center" },
  light: { opacity: 0.4 },
  middle: { justifyContent: "center" },
  fills: { alignItems: "center" },
  lit: { position: "absolute", overflow: "hidden", pointerEvents: "none" },
  clip: { overflow: "hidden" },
  end: { position: "absolute" },
  grip: { flex: 1, alignItems: "center", justifyContent: "center" },
  // What was worked out counts from the left whichever way it reads.
  shine: { ...StyleSheet.absoluteFill, overflow: "hidden", pointerEvents: "none", direction: "ltr" },
  band: { position: "absolute", top: 0, bottom: 0, left: 0 },
});

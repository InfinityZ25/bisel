"use client";

import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Platform, StyleSheet, View, type AccessibilityActionEvent, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, usePanGesture, type PanGestureActiveEvent } from "react-native-gesture-handler";
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";

import { useTextScale, type IconType } from "../icons/icon";
import { sideways } from "../lib/browser";
import { feel } from "../lib/feel";
import { needs } from "../lib/needs";
import { useSteady } from "../lib/own";
import { between, project, rubberband, speedOf } from "../lib/physics";
import { Press } from "../lib/press";
import * as say from "../lib/say";
import { springTo } from "../lib/spring";
import { useForward, useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import type { Theme } from "../theme/theme";

import type { Tone } from "./badge";
import { Text } from "./text";

/** A button behind the row, the space round it, and how far past them all a long swipe is. */
const [WIDTH, GAP, PAST] = [64, 6, 56];
/** How far back a long swipe has to come before it isn't one any more. */
const SLACK = 24;

type Side = "start" | "end";

export type SwipeAction = {
  /** A word, or two short ones. It's what a screen reader offers as well. */
  label: string;
  icon: IconType;
  /** What it means: accent for the usual one, bad for what takes something away. */
  tone?: Tone;
  onSelect: () => void;
  /** The row leaves with it, as when it's archived or deleted: a long swipe carries it all the way instead of letting it come back. */
  away?: boolean;
};

export type SwipeRowProps = Omit<ViewProps, "children" | "style"> & {
  /** What a screen reader calls the row. Left out, it reads what's in it, which is mostly better. */
  name?: string;
  /** Behind its end. The first is at the edge, and a long swipe does it. No more than three. */
  actions?: readonly SwipeAction[];
  /** Behind its start, the first at the edge again. */
  startActions?: readonly SwipeAction[];
  /** A press on the row itself: it opens what it's about. */
  onPress?: () => void;
  /** What's in it goes from edge to edge, for what has room of its own, as a Row has. */
  flush?: boolean;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
};

/** The words on it, what it's filled with once it would happen, and the words on that. */
const inks = {
  neutral: ({ colors }) => [colors.ink2, colors.ink2, colors.surface],
  accent: ({ colors }) => [colors.accentInk, colors.accent, colors.onAccent],
  highlight: ({ colors }) => [colors.highlightInk, colors.highlightInk, colors.surface],
  good: ({ colors }) => [colors.good, colors.good, colors.surface],
  warn: ({ colors }) => [colors.warn, colors.warn, colors.surface],
  bad: ({ colors }) => [colors.bad, colors.badFill, colors.onAccent],
} satisfies Record<Tone, (theme: Theme) => [ink: string, fill: string, on: string]>;

const useStyles = makeStyles(({ colors, edges, halves, radius }) => {
  const whole = { ...StyleSheet.absoluteFill, borderRadius: radius.item, pointerEvents: "none" } as const;
  return {
    behind: { ...StyleSheet.absoluteFill, backgroundColor: colors.well, boxShadow: edges.well.boxShadow },
    face: { backgroundColor: colors.surface },
    raised: { ...StyleSheet.absoluteFill, ...edges.card, borderRadius: radius.card },
    button: { ...halves.raised.under, borderRadius: radius.item },
    over: { ...whole, ...halves.raised.over },
    fill: { ...whole, ...edges.fill },
    primary: { ...whole, ...edges.primary },
    grave: { ...whole, ...edges.grave },
  };
});

/** Closes the row that's open. There's never more than one. */
let closeOpen: (() => void) | null = null;

/** An iPhone isn't told of the actions of what Gesture Handler presses. So there a view round it is what's read, with all it can do, and the press inside is only for a finger. */
const ios = Platform.OS === "ios";

const swipeRowWords = { close: say.close };

type Size = { button: number; count: Record<Side, number>; away: Record<Side, boolean> };
/** How much of the row's width what's behind one side takes. */
const reach = (count: number, button: number) => {
  "worklet";
  return count ? count * (button + GAP) + GAP : 0;
};
/** How far past the last of them it's drawn, for a hand that's this far past. It holds back until it's far enough to act, and then it comes to the hand. */
const give = (past: number, count: number, width: number, spread: number) => {
  "worklet";
  const held = rubberband(past, width * 0.5, count ? 0.5 : 0.25);
  return count ? held + (past - held) * spread : held;
};

type Place = {
  /** Where the hand is with it, in points, and whether it's in one. Otherwise `slide` says where it is. */
  hand: SharedValue<number>;
  held: SharedValue<boolean>;
  slide: SharedValue<number>;
  /** From 0 to 1, how far the first action has spread over the others. */
  spread: SharedValue<number>;
  width: SharedValue<number>;
};
type Told = { onTake: () => void; onOpen: (side: Side) => void; onShut: () => void; onRest: () => void; onAct: (side: Side) => void };

/** The hand's side of a row. While it moves nothing is drawn again: JavaScript is told what has been decided. */
function useSwipe({ button, count, away }: Size, { onTake, onOpen, onShut, onRest, onAct }: Told, testID: string | undefined) {
  const still = useStill();
  const forward = useForward();
  const hand = useSharedValue(0);
  const held = useSharedValue(false);
  const slide = useSharedValue(0);
  const spread = useSharedValue(0);
  const width = useSharedValue(0);
  const armed = useSharedValue(false);
  const from = useSharedValue(0);
  const moved = useSharedValue(0);
  const leaving = useSharedValue(false);
  const place: Place = useMemo(() => ({ hand, held, slide, spread, width }), [hand, held, slide, spread, width]);
  const [startCount, endCount, startAway, endAway] = [count.start, count.end, away.start, away.end];

  const moves = useMemo(() => {
    const sideOf = (x: number): Side => {
      "worklet";
      return x * forward > 0 ? "start" : "end";
    };
    /** Which way a side opens: the row goes the other way. */
    const wayOf = (side: Side) => {
      "worklet";
      return side === "start" ? forward : -forward;
    };
    const of = (side: Side) => {
      "worklet";
      return side === "start" ? startCount : endCount;
    };
    const arm = (on: boolean) => {
      "worklet";
      if (armed.value === on) return;
      armed.value = on;
      spread.value = springTo(on ? 1 : 0, { response: 0.26, precision: 0.002, still });
    };
    return {
      sideOf,
      wayOf,
      of,
      arm,
      close: (velocity?: number) => {
        "worklet";
        leaving.value = false;
        arm(false);
        slide.value = springTo(0, { response: 0.34, velocity, still }, (there) => {
          "worklet";
          if (there) scheduleOnRN(onRest);
        });
        scheduleOnRN(onShut);
      },
      settle: (side: Side, velocity: number) => {
        "worklet";
        slide.value = springTo(wayOf(side) * reach(of(side), button), { response: 0.32, velocity, still });
        scheduleOnRN(onOpen, side);
      },
      /** The row is carried off, and then it's done. */
      carry: (side: Side, velocity?: number) => {
        "worklet";
        leaving.value = true;
        arm(true);
        // The last few points of a spring take as long as the rest, and someone's waiting.
        slide.value = springTo(wayOf(side) * width.value, { response: 0.3, velocity, precision: 6, still }, (there) => {
          "worklet";
          if (there) scheduleOnRN(onAct, side);
        });
        scheduleOnRN(onShut);
      },
    };
  }, [forward, startCount, endCount, button, still, onOpen, onShut, onRest, onAct, armed, spread, slide, width, leaving]);

  const config = useMemo(() => {
    const { sideOf, wayOf, of, arm, close, settle, carry } = moves;
    const drawn = () => {
      "worklet";
      return whereIs(place, { start: startCount, end: endCount }, forward, button);
    };
    const long = (side: Side) => {
      "worklet";
      return Math.min(width.value * 0.85, Math.max(width.value * 0.55, reach(of(side), button) + PAST));
    };
    return {
      ...sideways,
      testID,
      // Along is the row's, up and down is still the list's.
      activeOffsetX: [-6, 6] as [number, number],
      failOffsetY: [-10, 10] as [number, number],
      onActivate: (event: PanGestureActiveEvent) => {
        "worklet";
        if (leaving.value) return;
        // Still on its way somewhere, it's caught there and then: the other way round, where the hand would be for it to be drawn there.
        const x = slide.value;
        const count = of(sideOf(x));
        const past = Math.abs(x) - reach(count, button);
        let at = x;
        if (past > 0) {
          let [low, high] = [past, width.value * 8];
          for (let step = 0; step < 24; step += 1) {
            const middle = (low + high) / 2;
            if (give(middle, count, width.value, spread.value) < past) low = middle;
            else high = middle;
          }
          at = Math.sign(x) * (reach(count, button) + low);
        }
        cancelAnimation(slide);
        // What it took to be sure isn't part of the way.
        from.value = at - event.translationX;
        hand.value = at;
        held.value = true;
        scheduleOnRN(onTake);
      },
      onUpdate: (event: PanGestureActiveEvent) => {
        "worklet";
        if (!held.value) return;
        moved.value = Date.now();
        const raw = from.value + event.translationX;
        const side = sideOf(raw);
        const on = of(side) > 0 && Math.abs(raw) > long(side) - (armed.value ? SLACK : 0);
        if (on !== armed.value) feel(on ? "press" : "tick");
        arm(on);
        hand.value = raw;
      },
      onDeactivate: (event: PanGestureActiveEvent & { canceled?: boolean }) => {
        "worklet";
        if (!held.value) return;
        const x = drawn();
        held.value = false;
        slide.value = x;
        if (event.canceled) return close();
        const velocity = speedOf(event.velocityX, moved.value);
        const side = sideOf(x);
        if (of(side) && armed.value) {
          if (side === "start" ? startAway : endAway) return carry(side, velocity);
          close(velocity);
          scheduleOnRN(onAct, side);
          return;
        }
        const heading = (x + project(velocity, 0.99)) * wayOf(side);
        if (of(side) && heading > reach(of(side), button) / 2) settle(side, velocity);
        else close(velocity);
      },
    };
  }, [moves, testID, button, forward, startCount, endCount, startAway, endAway, onTake, onAct, place, hand, held, slide, spread, width, armed, from, moved, leaving]);
  return { place, moves, gesture: usePanGesture(config) };
}

/** How far the row is drawn from its place. */
function whereIs({ hand, held, slide, spread, width }: Place, { start, end }: Record<Side, number>, forward: number, button: number) {
  "worklet";
  if (!held.value) return slide.value;
  const count = hand.value * forward > 0 ? start : end;
  const pulled = Math.abs(hand.value);
  const past = Math.max(0, pulled - reach(count, button));
  return Math.sign(hand.value) * (pulled - past + give(past, count, width.value, spread.value));
}

/**
 * A row with things to do behind it. Slide it aside and they're there; slide it
 * a long way and the first is done, and the hand feels when it's far enough. One
 * row is open at a time. A screen reader finds them all as actions of the row.
 * Put it in a Card with `flush`, or give it a corner of its own: it has no edge.
 */
export function SwipeRow({ name, actions = [], startActions = [], onPress, flush = false, style, onLayout, children, ...props }: SwipeRowProps) {
  const t = useWords(swipeRowWords);
  const styles = useStyles();
  const { colors } = useTheme();
  const forward = useForward();
  const large = Math.min(useTextScale(), 1.5);
  const button = WIDTH * large;
  const lists: Record<Side, readonly SwipeAction[]> = { start: startActions, end: actions };
  const count = { start: startActions.length, end: actions.length };
  /** What's behind it is only there while there's something to see of it. */
  const [shown, setShown] = useState(false);
  const [open, setOpen] = useState<Side | null>(null);
  const alive = useRef(true);

  const shut = useRef(() => {});
  const [close] = useState(() => () => shut.current());
  const take = useSteady(() => {
    setShown(true);
    if (closeOpen !== close) closeOpen?.();
    closeOpen = close;
  });
  const onShut = useSteady(() => {
    setOpen(null);
    if (closeOpen === close) closeOpen = null;
  });
  const onRest = useSteady(() => setShown(false));
  const act = useSteady((side: Side) => {
    const [first] = lists[side];
    first?.onSelect();
    // Still here a moment later, it wasn't taken away: it comes back.
    if (first?.away) setTimeout(() => alive.current && close(), 50);
  });
  const { place, moves, gesture } = useSwipe({ button, count, away: { start: Boolean(startActions[0]?.away), end: Boolean(actions[0]?.away) } }, { onTake: take, onOpen: setOpen, onShut, onRest, onAct: act }, props.testID);
  shut.current = () => scheduleOnUI(moves.close);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (closeOpen === close) closeOpen = null;
    };
  }, [close]);

  const does = (side: Side, index: number) => {
    const action = lists[side][index];
    if (!action) return;
    if (index === 0 && action.away) {
      setShown(true);
      return scheduleOnUI(moves.carry, side);
    }
    close();
    action.onSelect();
  };

  const aside = useAnimatedStyle(() => ({ transform: [{ translateX: whereIs(place, count, forward, button) }] }), needs([place, count.start, count.end, forward, button]));
  // It turns into a card as it leaves its place: its corners first.
  const corners = useAnimatedStyle(() => ({ borderRadius: Math.min(14, Math.abs(whereIs(place, count, forward, button)) / 2) }), needs([place, count.start, count.end, forward, button]));

  const all = (["start", "end"] as const).flatMap((side) => lists[side].map((action, index) => ({ side, index, label: action.label })));
  const said = {
    "aria-label": name,
    accessibilityActions: all.map(({ label }) => ({ name: label, label })),
    onAccessibilityAction: ({ nativeEvent }: AccessibilityActionEvent) => {
      const found = all.find(({ label }) => label === nativeEvent.actionName);
      if (found) does(found.side, found.index);
    },
  };
  const inside = flush ? undefined : [fixed.content, { minHeight: 60 * large }];
  return (
    <GestureDetector gesture={gesture}>
      <View
        {...props}
        onLayout={(event: LayoutChangeEvent) => {
          place.width.value = event.nativeEvent.layout.width;
          onLayout?.(event);
        }}
        style={[fixed.row, style]}
      >
        {shown && (
          <View style={styles.behind}>
            {(["start", "end"] as const).map((side) => (
              <View key={side} aria-hidden={open !== side} style={[StyleSheet.absoluteFill, { pointerEvents: open === side ? "box-none" : "none" }]}>
                {lists[side].map((action, index) => <Behind key={action.label} action={action} side={side} index={index} counts={count} place={place} button={button} onPress={() => does(side, index)} />)}
              </View>
            ))}
          </View>
        )}
        <Animated.View style={aside}>
          {shown && <Lift place={place} counts={count} button={button} />}
          <Animated.View style={[styles.face, fixed.clip, corners]}>
            {onPress ? (
              <View {...(ios && { ...said, accessible: true, role: "button" as const, onAccessibilityTap: onPress })}>
                <Press {...(ios ? { role: "none" } : said)} testID={props.testID && `${props.testID}-press`} sinks={false} ringInside tint={colors.surface3} onPress={onPress} style={inside}>{children}</Press>
              </View>
            ) : (
              <View {...said} accessible style={inside}>{children}</View>
            )}
          </Animated.View>
          {/* A press on a row that's open only puts it back. */}
          {open && <Press aria-label={t.close} sinks={false} ringInside onPress={close} style={StyleSheet.absoluteFill} />}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

/** The shadow of a card under it, which comes as it's moved. It's drawn once, and what fades is the view round it. */
function Lift({ place, counts, button }: Pick<BehindProps, "place" | "counts" | "button">) {
  const styles = useStyles();
  const forward = useForward();
  const seen = useAnimatedStyle(() => ({ opacity: Math.min(1, Math.abs(whereIs(place, counts, forward, button)) / 28) }), needs([place, counts.start, counts.end, forward, button]));
  return <Animated.View style={[StyleSheet.absoluteFill, seen]}><View style={styles.raised} /></Animated.View>;
}

type BehindProps = { action: SwipeAction; side: Side; index: number; counts: Record<Side, number>; place: Place; button: number; onPress: () => void };

/** One of the things behind it. It comes up as the row uncovers it, never cut by the row's edge. */
function Behind({ action, side, index, counts, place, button, onPress }: BehindProps) {
  const theme = useTheme();
  const styles = useStyles();
  const forward = useForward();
  const [ink, fill, on] = inks[action.tone ?? "neutral"](theme);
  const [first, way] = [index === 0, side === "start" ? forward : -forward];
  const from = GAP + index * (button + GAP);
  const [count, { spread }] = [counts[side], place];
  const uncovers = useAnimatedStyle(() => {
    const uncovered = Math.max(0, way * whereIs(place, counts, forward, button));
    const further = Math.max(0, uncovered - reach(count, button));
    const scale = between((uncovered - from - GAP) / button, 0, 1);
    if (!first) return { opacity: 1 - spread.value, transform: [{ translateX: way * further }, { scale }] };
    // The first takes the room of the others as they go. It's the only thing here that changes its size, and only past the last of them.
    return { width: button + further + Math.max(0, uncovered - 2 * GAP - button - further) * spread.value, transform: [{ scale }] };
  }, needs([place, spread, way, forward, counts.start, counts.end, count, button, from, first]));
  const bigger = useAnimatedStyle(() => ({ transform: [{ scale: first ? 1 + 0.3 * spread.value : 1 }] }), needs([spread, first]));
  const armed = useAnimatedStyle(() => ({ opacity: spread.value }), needs([spread]));
  const says = (color: string) => (
    <View style={fixed.says}>
      <Animated.View style={bigger}><action.icon size={18} color={color} strokeWidth={1.75} /></Animated.View>
      <Text size="micro" weight="medium" numberOfLines={2} maxFontSizeMultiplier={1.5} style={[fixed.label, { color }]}>{action.label}</Text>
    </View>
  );
  const pressed = theme.scheme === "light" ? theme.colors.surface3 : theme.colors.controlHover;
  return (
    <Animated.View style={[fixed.behind, { width: button, [side]: from, transformOrigin: way === 1 ? "left" : "right" }, first && fixed.first, uncovers]}>
      <Press aria-label={action.label} onPress={onPress} tint={pressed} style={[fixed.button, styles.button]}>
        <View style={styles.over} />
        {says(ink)}
        {first && (
          <Animated.View aria-hidden style={[StyleSheet.absoluteFill, fixed.through, armed]}>
            <View style={action.tone === "accent" ? styles.primary : action.tone === "bad" ? styles.grave : [styles.fill, { backgroundColor: fill }]} />
            {says(on)}
          </Animated.View>
        )}
      </Press>
    </Animated.View>
  );
}

const fixed = StyleSheet.create({
  row: { overflow: "hidden" },
  clip: { overflow: "hidden" },
  content: { justifyContent: "center", paddingHorizontal: 16, paddingVertical: 10 },
  behind: { position: "absolute", top: GAP, bottom: GAP },
  first: { zIndex: 1 },
  button: { flex: 1 },
  through: { pointerEvents: "none" },
  says: { flex: 1, alignItems: "center", justifyContent: "center", gap: 2 },
  label: { textAlign: "center", userSelect: "none", paddingHorizontal: 2 },
});

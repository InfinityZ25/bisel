"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import Animated, { cancelAnimation, ReduceMotion, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, type CSSAnimationKeyframes, type SharedValue } from "react-native-reanimated";
import { scheduleOnUI } from "react-native-worklets";

import { Check } from "../icons";
import { numberFormat } from "../lib/instruments";
import { wordsOf } from "../lib/names";
import { needs, needsOnWeb } from "../lib/needs";
import { between } from "../lib/physics";
import * as say from "../lib/say";
import { easeTo, springTo } from "../lib/spring";
import { useWide } from "../lib/wide";
import { useForward, useLocale, useStill, useTheme, useWords } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Swap } from "./swap";
import { Text } from "./text";
import { Ticker } from "./ticker";

export type ProgressProps = Omit<ViewProps, "children"> & {
  /** What is going on. It's read aloud with how far it is, so when it isn't words, give an aria-label as well. */
  label: ReactNode;
  /** Left out, it only says that something is moving. Given later, the moving piece becomes the bar. */
  value?: number;
  max?: number;
  /** Shows the label and the figure over the bar. */
  detailed?: boolean;
  /** Left as the accent, a full bar turns to good: it's done. The others say how things stand and stay as they are. */
  tone?: "accent" | "good" | "warn" | "bad";
};

const progressWords = { loading: say.loading, stepDone: say.stepDone };
const [TALL, DOT] = [6, 6];
const spring = { response: 0.42, precision: 0.0005 };

const useStyles = makeStyles(({ colors, edges }) => ({
  track: { height: TALL, borderRadius: TALL / 2, overflow: "hidden", backgroundColor: colors.surface3 },
  // Half of what the upper lip of a slider's groove throws: this one is shallow. The line round that is out of sight.
  shade: { position: "absolute", top: 0, bottom: -2, start: -2, end: -2, borderRadius: TALL / 2, ...edges.grooveOver, opacity: 0.5 },
}));

/** How far along something is. For how much of something is used, a Meter says it better. */
export function Progress({ label, value, max = 100, detailed = false, tone = "accent", style, "aria-label": named, ...props }: ProgressProps) {
  const { colors } = useTheme();
  const styles = useStyles();
  const locale = useLocale();
  const forward = useForward();
  const t = useWords(progressWords);
  const { ref, wide, onLayout } = useWide();
  const share = value === undefined ? undefined : max > 0 ? between(value / max, 0, 1) : 0;
  const done = share === 1 && tone === "accent";
  const figure = share === undefined ? t.loading : numberFormat(locale, { style: "percent" }).format(share);
  const says = done ? t.stepDone : figure;
  const words = wordsOf(label);
  return (
    // Its name, how far it is and the bar are one thing to a screen reader.
    <View
      {...props}
      accessible
      role="progressbar"
      aria-label={named ?? words ?? undefined}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={share === undefined ? undefined : Math.round(share * 100)}
      aria-valuetext={says}
      aria-busy={share === undefined || undefined}
      style={[fixed.whole, style]}
    >
      {detailed && (
        <View aria-hidden style={fixed.head}>
          {words === null ? <View style={fixed.label}>{label}</View> : <Text size="small" tone="ink2" style={fixed.label}>{words}</Text>}
          {/* A Swap keeps what goes at its start. Here that has to be the end, so it's turned round and what's in it is turned back. */}
          <Swap id={done ? "done" : share === undefined ? "unknown" : "figure"} style={forward === 1 ? fixed.back : fixed.forth}>
            <View style={[fixed.says, forward === 1 ? fixed.forth : fixed.back]}>
              {done && <Check size={14} color={colors.good} />}
              {done || share === undefined ? <Text size="small" weight="medium" tone={done ? "good" : "ink"}>{says}</Text> : <Ticker aria-hidden size="small" weight="medium">{figure}</Ticker>}
            </View>
          </Swap>
        </View>
      )}
      <View ref={ref} onLayout={onLayout} style={styles.track}>
        <View style={styles.shade} />
        {/* Drawn from the left, and turned over where it's read the other way. */}
        {wide > 0 && <View style={[StyleSheet.absoluteFill, fixed.forth, forward === -1 && fixed.mirrored]}><Fill wide={wide} share={share} color={done ? colors.good : colors[tone]} done={done} /></View>}
      </View>
    </View>
  );
}

/** How much of the bar the loose piece is, how long it takes to cross, and where it is by then. */
const [PIECE, CROSSING] = [0.4, 1500];
const pieceAt = (run: number) => {
  "worklet";
  return (1 + PIECE) * run - PIECE;
};
const breathe: CSSAnimationKeyframes = { from: { opacity: 1 }, to: { opacity: 0.45 } };

/** What fills it: the bar, and the piece that's loose for as long as nobody knows how much there is. */
function Fill({ wide, share, color, done }: { wide: number; share: number | undefined; color: string; done: boolean }) {
  const still = useStill();
  const from = useSharedValue(0);
  const to = useSharedValue(share ?? 0);
  /** From 0 to 1, how far the piece has got, and whether it can be seen. */
  const run = useSharedValue(0);
  const loose = useSharedValue(share === undefined ? 1 : 0);
  const before = useRef<number | undefined | null>(null);
  const [everLoose, setEverLoose] = useState(share === undefined);
  if (share === undefined && !everLoose) setEverLoose(true);
  useLayoutEffect(() => {
    const was = before.current;
    before.current = share;
    // It begins where it is.
    if (was === null && share !== undefined) return;
    const at = { ...spring, still };
    if (share === undefined) {
      // The bar goes off at the end, and a piece sets out from the start.
      if (was !== null) [from.value, to.value] = [springTo(1, at), springTo(1, at)];
      loose.value = still ? 0 : 1;
      run.value = 0;
      if (!still) run.value = withRepeat(easeTo(1, CROSSING, "move"), -1, false, undefined, ReduceMotion.Never);
    } else if (was === undefined && !still) {
      // The bar is made of the piece that was moving, from wherever it had got to. That's only known where it's drawn.
      scheduleOnUI(() => {
        "worklet";
        const place = pieceAt(run.value);
        cancelAnimation(run);
        loose.value = 0;
        from.value = between(place, 0, 1);
        to.value = between(place + PIECE, 0, 1);
        from.value = springTo(0, at);
        to.value = springTo(share, at);
      });
    } else {
      cancelAnimation(run);
      loose.value = 0;
      from.value = springTo(0, at);
      to.value = springTo(share, at);
    }
  }, [share, still, from, to, run, loose]);
  if (still && share === undefined) return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: color, borderRadius: TALL / 2, animationName: breathe, animationDuration: 1000, animationDirection: "alternate", animationTimingFunction: "ease-in-out", animationIterationCount: "infinite" }]} />;
  return (
    <>
      <Bar from={from} to={to} wide={wide} color={color} late={done} />
      {everLoose && <Piece run={run} loose={loose} wide={wide} color={color} />}
    </>
  );
}

function Piece({ run, loose, wide, color }: { run: SharedValue<number>; loose: SharedValue<number>; wide: number; color: string }) {
  const from = useDerivedValue(() => pieceAt(run.value), needsOnWeb([run]));
  const to = useDerivedValue(() => pieceAt(run.value) + PIECE, needsOnWeb([run]));
  const seen = useAnimatedStyle(() => ({ opacity: loose.value }), needs([loose]));
  return <Animated.View style={[StyleSheet.absoluteFill, seen]}><Bar from={from} to={to} wide={wide} color={color} /></Animated.View>;
}

/**
 * A stretch of the bar, round at both its ends at any length, and one per cent
 * is still a dot. It's a full bar that slides behind the start of another, so
 * nothing changes its size: one cuts it off where it begins, and the other ends it.
 */
function Bar({ from, to, wide, color, late = false }: { from: SharedValue<number>; to: SharedValue<number>; wide: number; color: string; late?: boolean }) {
  const begins = useAnimatedStyle(() => ({ transform: [{ translateX: from.value * wide }] }), needs([from, wide]));
  const ends = useAnimatedStyle(() => ({ transform: [{ translateX: Math.max(to.value * wide, Math.min(to.value * 10 * wide, DOT)) - wide - from.value * wide }] }), needs([from, to, wide]));
  return (
    <Animated.View style={[fixed.gate, { width: wide }, begins]}>
      <Animated.View style={[fixed.bar, { width: wide, backgroundColor: color, transitionProperty: "backgroundColor", transitionDuration: 300, transitionDelay: late ? 200 : 0 }, ends]} />
    </Animated.View>
  );
}

const fixed = StyleSheet.create({
  whole: { minWidth: 0 },
  head: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 6 },
  label: { flexShrink: 1, minWidth: 0 },
  says: { flexDirection: "row", alignItems: "center", gap: 4 },
  forth: { direction: "ltr" },
  back: { direction: "rtl" },
  mirrored: { transform: [{ scaleX: -1 }] },
  gate: { position: "absolute", top: 0, bottom: 0, left: 0, borderRadius: TALL / 2, overflow: "hidden" },
  bar: { position: "absolute", top: 0, bottom: 0, left: 0, borderRadius: TALL / 2 },
});

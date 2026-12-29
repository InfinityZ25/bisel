"use client";

import { Children, createContext, isValidElement, use, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { ArrowRight } from "../icons";
import { useTextScale } from "../icons/icon";
import { numberFormat } from "../lib/instruments";
import { isThere, wordsOf } from "../lib/names";
import { needs } from "../lib/needs";
import { useSteady } from "../lib/own";
import { Press, type PressProps } from "../lib/press";
import { easeTo, springTo } from "../lib/spring";
import { useWide } from "../lib/wide";
import { useForward, useLocale, useStill, useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import { text } from "../theme/tokens";

import type { Tone } from "./badge";
import { Glide, useGlide } from "./glide";
import { Text, type TextTone } from "./text";
import { Ticker } from "./ticker";

export type DeltaProps = Omit<ViewProps, "children"> & {
  /** 0.12 for 12% more. */
  value: number;
  /** For things that are better when they fall, like complaints. */
  lowerIsBetter?: boolean;
  /** What it's compared with. */
  children?: ReactNode;
};

/** Less than this is no change at all. */
const flat = (value: number) => Math.abs(value) < 0.0005;
const written = (value: number, locale: string) => numberFormat(locale, { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(flat(value) ? 0 : value);

/** How much something changed. The arrow says which way, and turns when that does; the colour says whether it's good. */
export function Delta({ value, lowerIsBetter = false, style, children, ...props }: DeltaProps) {
  const locale = useLocale();
  const { colors } = useTheme();
  const good = lowerIsBetter ? value < 0 : value > 0;
  const tone = flat(value) ? "ink2" : good ? "good" : "bad";
  const figure = written(value, locale);
  const words = wordsOf(children);
  return (
    <View {...(words !== null && { accessible: true, accessibilityRole: "text", "aria-label": [figure, words].filter(Boolean).join(" ") })} {...props} style={[fixed.delta, style]}>
      <View aria-hidden={words !== null || undefined} style={fixed.change}>
        <Way turn={flat(value) ? 0 : value > 0 ? -45 : 45} color={colors[tone]} />
        <Ticker aria-hidden={words !== null || undefined} size="small" weight="medium" tone={tone}>{figure}</Ticker>
      </View>
      {isThere(children) && (words === null ? children : <Text aria-hidden size="small" tone="ink3" style={fixed.shrinks}>{words}</Text>)}
    </View>
  );
}

/** Which way it went. Read the other way, forwards is to the left. */
function Way({ turn, color }: { turn: number; color: string }) {
  const { motion } = useTheme();
  const still = useStill();
  const forward = useForward();
  const angle = useSharedValue(turn);
  useEffect(() => {
    angle.value = springTo(turn, { ...motion.springs.quick, precision: 0.1, still });
  }, [turn, motion, still, angle]);
  const turned = useAnimatedStyle(() => ({ transform: [{ scaleX: forward }, { rotate: `${angle.value}deg` }] }), needs([angle, forward]));
  return <Animated.View style={turned}><ArrowRight size={14} color={color} /></Animated.View>;
}

/** What a Stat in a grid needs of it: the mark it shares with the others, and how wide it is. */
type Grid = { place: (key: string) => (event: LayoutChangeEvent) => void; choose: (key: string, chosen: boolean) => void; shape: StyleProp<ViewStyle> };
const GridContext = createContext<Grid | null>(null);

const tones = { neutral: "ink", accent: "accent", highlight: "highlight", good: "good", warn: "warn", bad: "bad" } as const satisfies Record<Tone, TextTone>;

const useStyles = makeStyles(({ colors, edges, radius }) => ({
  card: { ...edges.card, borderRadius: radius.card, flexDirection: "row" },
  chosen: { ...StyleSheet.absoluteFill, borderRadius: radius.card, backgroundColor: colors.accentSoft },
  // Round it and not in it, as wide as a focus ring.
  mark: { borderRadius: radius.card, outlineStyle: "solid", outlineWidth: 2, outlineOffset: 0, outlineColor: colors.accent },
}));

type Shared = Omit<PressProps, "children" | "style" | "tint" | "hover" | "sinks" | "wide" | "felt" | "onPress">;
export type StatProps = Shared & {
  /** What the figure is of. */
  label: ReactNode;
  /** Text or a number rolls to its new value when it changes. Anything else is shown as it is. */
  value: ReactNode;
  /** Turns the rolling off, for a value that's a word or a date. */
  ticker?: boolean;
  /** Under the figure: a Delta, a period. */
  note?: ReactNode;
  /** At the end: a ring, a small chart, an icon. */
  aside?: ReactNode;
  /** Only when the figure itself is news. */
  tone?: Tone;
  /** Opens what the figure is made of. */
  onPress?: PressProps["onPress"];
  /** Marks the one the rest of the screen is showing. In a StatGrid the mark slides from one to the next. */
  active?: boolean;
  /** Chooses it as that one. */
  onSelect?: () => void;
  style?: StyleProp<ViewStyle>;
};

/** One figure and its name. */
export function Stat({ label, value, ticker = true, note, aside, tone = "neutral", active = false, onPress, onSelect, style, onLayout, "aria-label": named, ...props }: StatProps) {
  const { colors, scheme } = useTheme();
  const styles = useStyles();
  const locale = useLocale();
  const grid = use(GridContext);
  const key = useId();
  const choose = grid?.choose;
  useLayoutEffect(() => {
    if (!choose || !active) return;
    choose(key, true);
    return () => choose(key, false);
  }, [choose, active, key]);

  const [name, figure, said] = [wordsOf(label), wordsOf(value), sayNote(note, locale)];
  const pressed = Boolean(onPress || onSelect);
  // Read as one, a name and then its figure. What can't be put into words is left to be found by itself.
  const together = named ?? ((name === null || figure === null || said === null) && !pressed ? undefined : [name, figure, said].filter(Boolean).join(", "));
  const face = (
    <>
      <Chosen on={active} style={styles.chosen} />
      {!grid && <Chosen on={active} style={[StyleSheet.absoluteFill, styles.mark]} />}
      <View aria-hidden={together !== undefined || undefined} style={fixed.face}>
        <View style={fixed.words}>
          {name === null ? label : <Text size="small" tone="ink3">{name}</Text>}
          {figure === null ? value : ticker ? <Figure tone={tones[tone]}>{figure}</Figure> : <Text size="heading" tone={tones[tone]}>{figure}</Text>}
          {isThere(note) && <View style={fixed.note}>{wordsOf(note) === null ? note : <Text size="small" tone="ink3">{wordsOf(note)}</Text>}</View>}
        </View>
        {isThere(aside) && <View style={fixed.aside}>{aside}</View>}
      </View>
    </>
  );
  const shape = [styles.card, grid?.shape, style];
  const place = grid?.place(key);
  const laid = (event: LayoutChangeEvent) => {
    place?.(event);
    onLayout?.(event);
  };
  if (!pressed)
    return (
      <View {...(props as ViewProps)} {...(together !== undefined && { "aria-label": together, ...(Platform.OS !== "web" ? { accessible: true } : { role: "group" as const }) })} onLayout={laid} style={shape}>
        {face}
      </View>
    );
  return (
    <Press
      {...props}
      wide
      aria-label={together}
      {...(onSelect && { "aria-selected": active, "aria-pressed": active })}
      felt={onSelect && !active ? "tick" : undefined}
      tint={active ? undefined : scheme === "light" ? colors.surface3 : colors.controlHover}
      onPress={(event) => {
        onPress?.(event);
        onSelect?.();
      }}
      onLayout={laid}
      style={shape}
    >
      {face}
    </Press>
  );
}

/** What stands under the figure, in words: nothing when there's nothing, and null when it can't be said. */
function sayNote(note: ReactNode, locale: string): string | null {
  if (!isValidElement<DeltaProps>(note) || note.type !== Delta) return wordsOf(note);
  const against = wordsOf(note.props.children);
  return against === null ? null : [written(note.props.value, locale), against].filter(Boolean).join(" ");
}

/** The colour or the mark of the one that's chosen. It fades, and nothing is drawn again. */
function Chosen({ on, style }: { on: boolean; style: StyleProp<ViewStyle> }) {
  const { motion } = useTheme();
  const shown = useSharedValue(on ? 1 : 0);
  const [ever, setEver] = useState(on);
  if (on && !ever) setEver(true);
  useLayoutEffect(() => {
    shown.value = easeTo(on ? 1 : 0, motion.enter);
  }, [on, motion, shown]);
  const seen = useAnimatedStyle(() => ({ opacity: shown.value }), needs([shown]));
  // Most figures are never chosen, and have none.
  return ever ? <Animated.View pointerEvents="none" style={[style, seen]} /> : null;
}

/** A figure is whole or it's wrong. One that's wider than its card is drawn smaller, and none of it goes. */
function Figure({ tone, children }: { tone: TextTone; children: string }) {
  const forward = useForward();
  const { ref, wide, onLayout } = useWide();
  const own = useRef<ComponentRef<typeof View>>(null);
  const [long, setLong] = useState(0);
  // It's told of every step while its digits turn, and only one that doesn't fit has anything to do about it.
  const ask = useSteady((width: number) => {
    if (width > wide || long > wide) setLong(width);
  });
  useLayoutEffect(() => {
    if (wide) ask((own.current as unknown as { offsetWidth?: number } | null)?.offsetWidth ?? 0);
  }, [wide, ask]);
  const fits = wide > 0 && long > wide ? wide / long : 1;
  return (
    <View ref={ref} onLayout={onLayout} style={[fixed.figure, { minHeight: text.heading.lineHeight * useTextScale() }]}>
      <View ref={own} onLayout={(event) => ask(event.nativeEvent.layout.width)} style={[fixed.whole, fits < 1 && { transformOrigin: forward === 1 ? "0% 50%" : "100% 50%", transform: [{ scale: fits }] }]}>
        <Ticker aria-hidden size="heading" tone={tone}>{children}</Ticker>
      </View>
    </View>
  );
}

export type StatGridProps = ViewProps;

/** The space between two, the least a column is wide, the least of a pair, and how wide the grid is before four stand side by side. */
const [GAP, LEAST, PAIR, FOUR] = [10, 176, 160, 734];

/** How many stand side by side. Four that don't all fit go two and two, as two do on a phone: three with one under them looks like a mistake. */
export function columnsOf(wide: number, count: number, scale = 1) {
  const fit = Math.max(1, Math.min(count, Math.floor((wide + GAP) / (LEAST * scale + GAP))));
  if (count !== 2 && count !== 4) return fit;
  if (wide >= FOUR * scale) return fit;
  return (wide - GAP) / 2 >= PAIR * scale ? 2 : 1;
}

/** Figures side by side while each keeps a usable width. If one of them is `active`, its mark slides to the next. */
export function StatGrid({ children, style, onLayout, ...props }: StatGridProps) {
  const styles = useStyles();
  const scale = useTextScale();
  const { ref, wide, onLayout: measure } = useWide();
  const [chosen, setChosen] = useState<string | null>(null);
  const glide = useGlide(chosen);
  const latest = useRef(glide.place);
  latest.current = glide.place;
  const count = Children.toArray(children).length;
  const columns = columnsOf(wide, count, scale);
  const each = wide ? Math.floor((wide - (columns - 1) * GAP) / columns) : 0;
  const grid = useMemo<Grid>(
    () => ({
      place: (key) => latest.current(key),
      choose: (key, on) => setChosen((now) => (on ? key : now === key ? null : now)),
      // Until it's known how wide it is, each takes its share of its line.
      shape: each ? { width: each } : fixed.share,
    }),
    [each],
  );
  return (
    <View
      ref={ref}
      {...props}
      onLayout={(event) => {
        measure(event);
        onLayout?.(event);
      }}
      style={[fixed.grid, style]}
    >
      <GridContext value={grid}>{children}</GridContext>
      {/* The mark goes over them, and the colour under what they say is each one's own. */}
      <Glide glide={glide} style={styles.mark} />
    </View>
  );
}

const fixed = StyleSheet.create({
  delta: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 4 },
  change: { flexDirection: "row", alignItems: "center", gap: 2 },
  shrinks: { flexShrink: 1 },
  face: { flexDirection: "row", alignItems: "flex-start", gap: 12, padding: 16, flexGrow: 1, flexShrink: 1, minWidth: 0 },
  words: { flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0 },
  // Where it isn't in the way of its own width: in a row, what's taken out is as wide as it wants to be.
  figure: { flexDirection: "row", alignSelf: "stretch" },
  whole: { position: "absolute", top: 0, start: 0, ...(Platform.OS === "web" && ({ width: "max-content" } as unknown as ViewStyle)) },
  note: { marginTop: 2 },
  aside: { flexShrink: 0, alignSelf: "center" },
  share: { flexGrow: 1, flexShrink: 1, flexBasis: LEAST },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
});

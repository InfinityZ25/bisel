"use client";

import { useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { StyleSheet, View, type ViewProps } from "react-native";
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from "react-native-gesture-handler";
import Animated, { cancelAnimation, makeMutable, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, type SharedValue } from "react-native-reanimated";
import { Circle, Defs, G, Line, Path, Pattern, Rect, Svg } from "react-native-svg";
import { scheduleOnRN } from "react-native-worklets";

import { useTextScale } from "../icons/icon";
import { sideways } from "../lib/browser";
import { useComings } from "../lib/comings";
import { feel } from "../lib/feel";
import { numberFormat } from "../lib/instruments";
import { needs, needsOnWeb } from "../lib/needs";
import { useSteady } from "../lib/own";
import { between } from "../lib/physics";
import { arcPath, chartInks, pack } from "../lib/ring";
import { easeTo, springTo } from "../lib/spring";
import { useWide } from "../lib/wide";
import { useForward, useLocale, useStill, useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";

import { Limit } from "./limit";
import { Text } from "./text";
import { Ticker } from "./ticker";

export type MeterTone = "accent" | "muted" | "estimate" | "highlight" | "third" | "good" | "warn" | "bad";
export type MeterPart = {
  label: string;
  value: number;
  /** Left out, the parts take the two colours for data in order, then the same two hatched. The last three are for states. */
  tone?: MeterTone;
};

export type MeterProps = Omit<ViewProps, "children"> & {
  /** What is being measured. */
  label: string;
  /** How much, when it's one thing. */
  value?: number;
  /** How much of each, when it's several that share the same room. A finger on one tells it from the rest. */
  parts?: MeterPart[];
  /** All there is room for. */
  max?: number;
  /** A mark on the way that shouldn't be passed. Past it, a single value turns to bad. */
  limit?: number;
  tone?: MeterTone;
  /** Writes a value with its unit, to be read and to be heard: 11.5 → "11.5 m³". Left out, it's how much of the whole, in per cent. */
  format?: (value: number) => string;
  /** Shows the name and the figure, and with several parts a list of them. */
  detailed?: boolean;
  shape?: "bar" | "ring";
  /** How wide a ring is, in points. It grows with the letters inside of it, by up to a half. */
  size?: number;
  /** In the middle of a ring. A function is given the part a finger is on, or null. Without this it's the figure, and with null there's nothing. */
  children?: ReactNode | ((part: MeterPart | null) => ReactNode);
};

/** The eighth isn't for asking: it's the second one hatched. */
type Ink = MeterTone | "echo";
const order: Ink[] = ["accent", "muted", "estimate", "echo"];
type Item = MeterPart & { key: string; ink: Ink; share: number };
type Shown = Item & { leaving?: boolean };

/** The space between the rail and what fills it, and how tall a bar is. */
const [RAIL, TALL] = [2, 12];
const INNER = TALL - RAIL * 2;
/** Letters in the middle of a ring stop here, and the ring with them. */
const LIMIT = 1.5;
/** How long a finger holds still before it can go round. Sooner than that it's a list being scrolled. */
const HOLD = 180;
/** How far from a bar or a ring a finger still finds it. */
const REACH = 16;
const FADED = 0.35;

const useStyles = makeStyles(({ colors, edges }) => ({
  rail: { ...StyleSheet.absoluteFill, ...edges.channel, backgroundColor: colors.surface3, borderRadius: TALL / 2 },
  limit: { position: "absolute", top: -3, bottom: -3, width: 6, marginStart: -3, paddingHorizontal: 2, borderRadius: 3, backgroundColor: colors.surface },
  limitLine: { flex: 1, borderRadius: 1, backgroundColor: colors.ink },
}));

/** The full colour of each, and what the hatched ones are drawn on. */
function useInks() {
  const theme = useTheme();
  return useMemo(() => {
    const { one, two } = chartInks(theme);
    const { highlight, third, good, warn, bad } = theme.colors;
    return { accent: one, estimate: one, muted: two, echo: two, highlight, third, good, warn, bad } satisfies Record<Ink, string>;
  }, [theme]);
}
const hatched = (ink: Ink) => ink === "estimate" || ink === "echo";

/**
 * How much of something there is, or is used, out of what there's room for: a
 * shelf, a budget, a battery. For work that will finish, use Progress. A finger
 * on one of several parts tells it from the rest, until it's touched again, and
 * held down it goes from one to the next.
 */
export function Meter({ label, value, parts, max = 100, limit, tone, format, detailed = false, shape = "bar", size = 128, children, style, "aria-label": named, ...props }: MeterProps) {
  const locale = useLocale();
  const still = useStill();
  const say = format ?? ((amount: number) => numberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(max > 0 ? amount / max : 0));
  const single = !parts;
  const given: MeterPart[] = parts ?? [{ label, value: value ?? 0, tone }];
  const total = given.reduce((sum, part) => sum + part.value, 0);
  const passed = limit !== undefined && total > limit;
  const items = given.map((part, index): Item => ({ key: single ? "" : part.label, ...part, ink: single && passed ? "bad" : (part.tone ?? order[index] ?? "echo"), share: max > 0 ? between(part.value / max, 0, 1) : 0 }));
  const shown: Shown[] = useComings(items, still, 700);
  const shares = useShares(shown);

  const [at, setAt] = useState<string | null>(null);
  const part = items.find((each) => each.key === at) ?? null;
  const point = useSteady((key: string | null, toggles: boolean) => setAt((now) => (toggles && now === key ? null : key)));
  const place = limit !== undefined && max > 0 ? between(limit / max, 0, 1) : undefined;
  const drawn = { shown, shares, at: part?.key ?? null, limit: place, touched: single ? undefined : point, testID: props.testID };

  const words = single ? say(total) : `${say(total)}: ${given.map((each) => `${each.label} ${say(each.value)}`).join(", ")}`;
  const figure = (amount: number, look: { size: "caption" | "body" | "heading" | "small"; weight?: "medium" }) => <Ticker aria-hidden tone={passed && look.weight ? "bad" : "ink"} {...look}>{say(amount)}</Ticker>;
  return (
    // All of it is one thing to a screen reader, which hears every part.
    <View {...props} accessible role="meter" aria-label={named ?? label} aria-valuemin={0} aria-valuemax={Math.round(max)} aria-valuenow={Math.round(Math.min(max, total))} aria-valuetext={words} style={[shape === "ring" ? fixed.round : fixed.long, style]}>
      {shape === "ring" ? (
        <Ring {...drawn} size={size} holds={children !== null}>
          {typeof children === "function" ? children(part) : (children ?? figure(part?.value ?? total, { size: size < 64 ? "caption" : size < 104 ? "body" : "heading" }))}
        </Ring>
      ) : (
        <>
          {detailed && (
            <View aria-hidden style={fixed.head}>
              <Text size="small" tone="ink2" style={fixed.name}>{label}</Text>
              {figure(total, { size: "small", weight: "medium" })}
            </View>
          )}
          <Rail {...drawn} />
        </>
      )}
      {detailed && !single && (
        <View aria-hidden style={[fixed.list, shape === "ring" && fixed.centred]}>
          {items.map((each) => (
            <Animated.View key={each.key} style={[fixed.entry, { opacity: part && part.key !== each.key ? 0.5 : 1, transitionProperty: "opacity", transitionDuration: 150 }]}>
              <Key ink={each.ink} />
              <Text size="small" tone="ink2" style={fixed.name}>{each.label}</Text>
              <Ticker aria-hidden size="small" weight="medium">{say(each.value)}</Ticker>
            </Animated.View>
          ))}
        </View>
      )}
    </View>
  );
}

/**
 * How much of the room each has right now, on springs of their own: one that's
 * sent somewhere else on its way keeps its speed, and so does the rest.
 */
function useShares(shown: Shown[]): SharedValue<number>[] {
  const still = useStill();
  const kept = useRef(new Map<string, SharedValue<number>>());
  const begun = useRef(false);
  const live = kept.current;
  for (const { key, share } of shown) if (!live.has(key)) live.set(key, makeMutable(begun.current && !still ? 0 : share));
  const names = shown.map(({ key }) => key).join("\n");
  const goals = shown.map(({ key, share, leaving }) => `${key}:${leaving ? 0 : share}`).join("\n");
  useLayoutEffect(() => {
    const here = new Set(shown.map(({ key }) => key));
    for (const [key, own] of live) if (!here.has(key)) (cancelAnimation(own), live.delete(key));
    if (begun.current) for (const { key, share, leaving } of shown) live.get(key)!.value = springTo(leaving ? 0 : share, { response: 0.42, precision: 0.0004, still });
    begun.current = true;
  }, [goals, still]);
  useLayoutEffect(() => () => live.forEach((own) => cancelAnimation(own)), [live]);
  return useMemo(() => shown.map(({ key }) => live.get(key)!), [names]);
}

type Drawn = { shown: Shown[]; shares: SharedValue<number>[]; at: string | null; limit?: number; touched?: (key: string | null, toggles: boolean) => void; testID?: string };
type Seat = { from: number; to: number; start: number; end: number };

/** Lets a finger find a part: a tap keeps it, and held down it goes from one to the next and lets go as it's lifted. `find` runs where it's drawn. */
function useTouched(find: (x: number, y: number) => string | null, touched: Drawn["touched"], testID?: string) {
  const over = useSharedValue<string | null>(null);
  const [onTap, onPan] = useMemo(() => {
    const enabled = Boolean(touched);
    const tell = touched ?? (() => {});
    const move = ({ x, y }: { x: number; y: number }) => {
      "worklet";
      const key = find(x, y);
      if (key === over.value) return;
      over.value = key;
      if (key !== null) feel("tick");
      scheduleOnRN(tell, key, false);
    };
    return [
      {
        ...sideways,
        enabled,
        hitSlop: { vertical: REACH },
        testID: testID && `${testID}-tap`,
        maxDuration: HOLD * 2,
        onActivate: ({ x, y }: { x: number; y: number }) => {
          "worklet";
          const key = find(x, y);
          if (key !== null) feel("tick");
          scheduleOnRN(tell, key, true);
        },
      },
      {
        ...sideways,
        enabled,
        hitSlop: { vertical: REACH },
        testID,
        activateAfterLongPress: HOLD,
        onActivate: (event: { x: number; y: number }) => {
          "worklet";
          over.value = null;
          move(event);
        },
        onUpdate: move,
        onDeactivate: () => {
          "worklet";
          over.value = null;
          scheduleOnRN(tell, null, false);
        },
      },
    ];
  }, [find, touched, testID, over]);
  return useSimultaneousGestures(usePanGesture(onPan!), useTapGesture(onTap!));
}

/** How far each is from being faded: all the others are, while a finger is on one. */
function useFaded(key: string, at: string | null) {
  const { motion } = useTheme();
  const faded = at !== null && at !== key;
  const shown = useSharedValue(faded ? FADED : 1);
  useLayoutEffect(() => {
    shown.value = easeTo(faded ? FADED : 1, motion.press);
  }, [faded, motion, shown]);
  return shown;
}

/** Where everything is, by name: a list that has changed reaches the thread that draws a frame after the parts do. */
function useSeats(shown: Shown[], shares: SharedValue<number>[], length: number, thick: number, closes: boolean) {
  const keys = useMemo(() => shown.map(({ key }) => key), [shares]);
  return useDerivedValue(() => {
    const now = shares.map((share) => share.value);
    const places = pack(now, length, { least: thick, closed: closes && now.reduce((sum, share) => sum + share, 0) > 0.9995 });
    const filled = places.filter((place) => place.to > place.from);
    const [first, last] = [filled[0], filled[filled.length - 1]];
    // The two outer ends are as round as the rail. In a ring they square up as they come to meet.
    const round = closes ? Math.min(thick / 2, Math.max(filled.length > 1 ? 2 : 0, (length - (last ? last.to : 0)) * 0.7)) : thick / 2;
    const seats: Record<string, Seat> = {};
    places.forEach((place, index) => (seats[keys[index]!] = { from: place.from, to: place.to, start: place === first ? round : 2, end: place === last ? round : 2 }));
    return seats;
  }, needsOnWeb([shares, keys, length, thick, closes]));
}
type Seats = ReturnType<typeof useSeats>;

function Rail(drawn: Drawn) {
  const { shown, limit, touched, testID } = drawn;
  const styles = useStyles();
  const forward = useForward();
  const { ref, wide, onLayout } = useWide();
  const length = Math.max(0, wide - RAIL * 2);
  const seats = useSeats(shown, drawn.shares, length, INNER, false);
  const find = useMemo(
    () => (x: number) => {
      "worklet";
      const place = (forward === 1 ? x : length + RAIL * 2 - x) - RAIL;
      for (const key in seats.value) if (place >= seats.value[key]!.from - 1 && place <= seats.value[key]!.to + 1 && seats.value[key]!.to > seats.value[key]!.from) return key;
      return null;
    },
    [seats, length, forward],
  );
  const gesture = useTouched(find, touched, testID);
  const full = shown.filter((each) => !each.leaving && each.share > 0);
  const bar = (
    <View ref={ref} onLayout={onLayout} style={fixed.bar}>
      <View style={styles.rail} />
      {/* Laid from the left, and turned over where it's read the other way. */}
      {length > 0 && <View style={[fixed.inside, forward === -1 && fixed.mirrored]}>{shown.map((each) => <Stretch key={each.key} part={each} at={drawn.at} seats={seats} length={length} first={full[0]?.key === each.key} last={full.at(-1)?.key === each.key} />)}</View>}
      {limit !== undefined && <View style={[styles.limit, { start: `${limit * 100}%` }]}><View style={styles.limitLine} /></View>}
    </View>
  );
  return touched ? <GestureDetector gesture={gesture}>{bar}</GestureDetector> : bar;
}

/** One part of a bar, as long as the bar itself: it slides behind the start of another, so nothing changes its size. One cuts it off where it begins, and the other ends it. */
function Stretch({ part: { key, ink }, at, seats, length, first, last }: { part: Shown; at: string | null; seats: Seats; length: number; first: boolean; last: boolean }) {
  const inks = useInks();
  const { colors, motion } = useTheme();
  const faded = useFaded(key, at);
  const begins = useAnimatedStyle(() => ({ opacity: faded.value, transform: [{ translateX: seats.value[key]?.from ?? 0 }] }), needs([faded, seats, key]));
  const ends = useAnimatedStyle(() => {
    const seat = seats.value[key];
    return { transform: [{ translateX: (seat ? seat.to - seat.from : 0) - length }] };
  }, needs([seats, key, length]));
  const [start, end] = [first ? INNER / 2 : 2, last ? INNER / 2 : 2];
  const color = inks[ink];
  const lined = hatched(ink);
  return (
    <Animated.View style={[fixed.gate, { width: length, borderTopLeftRadius: start, borderBottomLeftRadius: start }, begins]}>
      <Animated.View style={[fixed.stretch, { width: length, borderTopRightRadius: end, borderBottomRightRadius: end, backgroundColor: lined ? colors.surface : color, transitionProperty: "backgroundColor", transitionDuration: motion.enter }, lined && { borderColor: color, borderWidth: 1, borderLeftWidth: 0 }, ends]}>
        {lined && <Lines wide={length} tall={INNER - 2} every={4.5} ink={color} />}
      </Animated.View>
      {/* What's cut off has no line at its start, so here it is again. */}
      {lined && <View style={[fixed.start, { width: start, borderColor: color, borderTopLeftRadius: start, borderBottomLeftRadius: start }]} />}
    </Animated.View>
  );
}

/** Lines that lean, for what's only an estimate. */
function Lines({ wide, tall, every, ink }: { wide: number; tall: number; every: number; ink: string }) {
  const along = every * Math.SQRT2;
  const d = Array.from({ length: Math.ceil((wide + tall) / along) + 1 }, (_, index) => `M${(index * along - tall - 1).toFixed(2)} ${tall + 1}L${(index * along + 1).toFixed(2)} -1`).join("");
  return <Svg width={wide} height={tall}><Path d={d} stroke={ink} strokeWidth={1.5} /></Svg>;
}

function Key({ ink }: { ink: Ink }) {
  const color = useInks()[ink];
  const { colors } = useTheme();
  const scale = useTextScale();
  const across = 10 * scale;
  const lined = hatched(ink);
  return (
    <View style={[fixed.key, { width: across, height: across, borderRadius: 3 * scale, marginTop: 5 * scale, backgroundColor: lined ? colors.surface : color }, lined && { borderWidth: 1, borderColor: color }]}>
      {lined && <Lines wide={across - 2} tall={across - 2} every={4} ink={color} />}
    </View>
  );
}

function Ring({ size, holds, children, ...drawn }: Drawn & { size: number; holds: boolean; children: ReactNode }) {
  const { shown, limit, touched, testID } = drawn;
  const { colors } = useTheme();
  const inks = useInks();
  const id = useId().replace(/\W/g, "");
  const scale = useTextScale();
  const across = size * (holds ? Math.min(scale, LIMIT) : 1);
  // From about 90 on it's as thick as the web's. A smaller one has to keep its hole.
  const thick = Math.round(Math.max(3, Math.min(8, across * 0.11), across * 0.085));
  const middle = across / 2 - thick / 2 - RAIL - 0.5;
  const around = 2 * Math.PI * middle;
  const seats = useSeats(shown, drawn.shares, around, thick, true);
  const find = useMemo(
    () => (x: number, y: number) => {
      "worklet";
      const [right, down] = [x - across / 2, y - across / 2];
      if (Math.abs(Math.hypot(right, down) - middle) > thick / 2 + REACH) return null;
      const place = ((Math.atan2(right, -down) + 2 * Math.PI) % (2 * Math.PI)) * middle;
      for (const key in seats.value) if (place >= seats.value[key]!.from - 1 && place <= seats.value[key]!.to + 1 && seats.value[key]!.to > seats.value[key]!.from) return key;
      return null;
    },
    [seats, across, middle, thick],
  );
  const gesture = useTouched(find, touched, testID);
  const lined = [...new Set(shown.filter((each) => hatched(each.ink)).map((each) => each.ink))];
  const ring = (
    <View style={[fixed.ring, { width: across, height: across }]}>
      <Svg width={across} height={across} style={StyleSheet.absoluteFill}>
        {lined.length > 0 && (
          <Defs>
            {lined.map((ink) => (
              <Pattern key={ink} id={`${id}${ink}`} width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <Rect width={5} height={5} fill={ink === "estimate" ? colors.accentSoft : colors.surface3} />
                <Rect width={1.75} height={5} fill={inks[ink]} />
              </Pattern>
            ))}
          </Defs>
        )}
        <G transform={`translate(${across / 2} ${across / 2})`}>
          <Circle r={middle} fill="none" stroke={colors.surface3} strokeWidth={thick + RAIL * 2} />
          {[1, -1].map((side) => <Circle key={side} r={middle + side * (thick / 2 + RAIL)} fill="none" stroke={colors.wellEdge.slice(0, 7)} strokeOpacity={opacityOf(colors.wellEdge)} strokeWidth={1} />)}
          {shown.map((each) => <Arc key={each.key} part={each} at={drawn.at} seats={seats} middle={middle} thick={thick} fill={hatched(each.ink) ? `url(#${id}${each.ink})` : inks[each.ink]} line={hatched(each.ink) ? inks[each.ink] : undefined} />)}
          {limit !== undefined && <Line x1={0} x2={0} y1={-middle - thick / 2 - RAIL - 0.5} y2={-middle + thick / 2 + RAIL + 0.5} transform={`rotate(${limit * 360})`} stroke={colors.ink} strokeWidth={2} strokeLinecap="round" />}
        </G>
      </Svg>
      {holds && <View aria-hidden pointerEvents="none" style={fixed.middle}><Limit to={LIMIT}>{children}</Limit></View>}
    </View>
  );
  return touched ? <GestureDetector gesture={gesture}>{ring}</GestureDetector> : ring;
}

/** A drawing on a phone drops what a colour says about being seen through, so it's said beside it. */
const opacityOf = (hex: string) => (hex.length > 7 ? Number.parseInt(hex.slice(7), 16) / 255 : 1);

const MovingPath = /* @__PURE__ */ Animated.createAnimatedComponent(Path);

/** One part of a ring. It's drawn again as it grows, by the thread that draws. */
function Arc({ part: { key }, at, seats, middle, thick, fill, line }: { part: Shown; at: string | null; seats: Seats; middle: number; thick: number; fill: string; line?: string }) {
  const faded = useFaded(key, at);
  const moving = useAnimatedProps(() => {
    const seat = seats.value[key];
    const long = seat ? seat.to - seat.from : 0;
    return { d: seat ? arcPath(seat.from, seat.to, middle, thick * Math.min(1, long / Math.min(6, thick)), seat.start, seat.end) : arcPath(0, 0, middle, thick, 0, 0), opacity: faded.value };
  }, needs([seats, key, middle, thick, faded]));
  return <MovingPath fill={fill} {...(line && { stroke: line, strokeWidth: 1 })} animatedProps={moving} />;
}

const fixed = StyleSheet.create({
  long: { minWidth: 0, gap: 8 },
  round: { alignItems: "center", alignSelf: "flex-start", maxWidth: "100%", gap: 16 },
  head: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 },
  name: { flexShrink: 1, minWidth: 0 },
  list: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 4 },
  centred: { justifyContent: "center" },
  entry: { flexDirection: "row", alignItems: "flex-start", gap: 6, maxWidth: "100%" },
  key: { flexShrink: 0, overflow: "hidden" },
  bar: { height: TALL },
  inside: { position: "absolute", top: RAIL, bottom: RAIL, left: RAIL, right: RAIL, direction: "ltr", overflow: "hidden" },
  mirrored: { transform: [{ scaleX: -1 }] },
  gate: { position: "absolute", top: 0, bottom: 0, left: 0, overflow: "hidden" },
  stretch: { position: "absolute", top: 0, bottom: 0, left: 0, overflow: "hidden" },
  start: { position: "absolute", top: 0, bottom: 0, left: 0, borderWidth: 1, borderRightWidth: 0 },
  ring: { alignItems: "center", justifyContent: "center" },
  middle: { maxWidth: "62%", alignItems: "center" },
});

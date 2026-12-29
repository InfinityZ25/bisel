"use client";

import { memo, useCallback, useEffect, useId, useImperativeHandle, useMemo, useState, type ReactNode, type Ref } from "react";
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Rect, Svg } from "react-native-svg";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";

import { seeThrough } from "../lib/color";
import { outline, stops } from "../lib/glass";
import { Follow, isShared, useInstrument, zoneAt, type Reading, type Zone } from "../lib/instruments";
import { black, blend, cast, metalOf, sheet, soot, white, type LampTone } from "../lib/metal";
import { needs } from "../lib/needs";
import { numberFormat } from "../lib/numbers";
import { between } from "../lib/physics";
import { useForward, useLocale, useStill, useTheme } from "../theme/provider";
import { makeStyles } from "../theme/styles";
import type { Theme } from "../theme/theme";

export type LevelHandle = {
  /** Goes there without drawing anything again, as often as you like. */
  set: (value: number) => void;
};

export type LevelProps = Omit<ViewProps, "children" | "style" | "role"> & {
  ref?: Ref<LevelHandle>;
  /** What it's the level of. */
  label: string;
  /** Or a shared value, for what changes many times a second: then nothing is drawn again. */
  value?: Reading;
  min?: number;
  max?: number;
  /** "lamps" lights whole ones, "bar" is smooth, and "steps" are lamps that get taller, as for a signal. */
  look?: "lamps" | "bar" | "steps";
  /** A column stands 176 high and a row is as wide as its place, unless its style says otherwise. */
  orientation?: "vertical" | "horizontal";
  /** How many lamps there are. */
  lamps?: number;
  /** Stretches with a colour of their own: the last few in red. */
  zones?: readonly Zone[];
  tone?: LampTone;
  /** Leaves the highest lamp lit for a moment, or for so many milliseconds, before it falls. */
  peak?: boolean | number;
  /** How many seconds it takes to go from full to empty. Up it goes at once, whatever this is. */
  fall?: number;
  /** Writes the value, for screen readers. */
  format?: (value: number) => string;
  style?: StyleProp<ViewStyle>;
};

type Look = NonNullable<LevelProps["look"]>;
const EMPTY: readonly Zone[] = [];
/** How thick it is, how tall a column stands, and the room round the lamps. */
const [THICK, TALL, PAD] = [18, 176, 3];
/** How large a signal is. */
const STEPS = { width: 52, height: 28 };
/** How many lamps its light falls on, past the last one that's lit. */
const SPILL = 3;

/* ---- What moves, on the thread that draws ---- */

type How = { min: number; max: number; zones: readonly Zone[]; tones: readonly LampTone[]; tone: LampTone; lamps: number; /** Seconds the highest one stays, or 0 for none. */ peak: number; fall: number; still: boolean };
type State = { at: number; top: number; left: number; speed: number; told: number; read: number };

/** A lamp is on or off, and comes on when the level is a good third of the way up it. A bar has as many as there are places. */
const litTo = (share: number, lamps: number) => {
  "worklet";
  return lamps ? Math.floor(share * lamps + 0.65) / lamps : share;
};

function useLamps(how: How, first: number, read: (value: number) => void) {
  const asked = useSharedValue(how);
  const now = useSharedValue(first);
  const state = useSharedValue<State | null>(null);
  const [began] = useState(() => between((first - how.min) / (how.max - how.min || 1), 0, 1));
  /** How far it's lit, how far the highest lamp is, and the colour at the end of each, as which of the tones it is. */
  const lit = useSharedValue(litTo(began, how.lamps));
  const high = useSharedValue(litTo(began, how.lamps));
  const tint = useSharedValue(0);
  const step = useCallback(
    (seconds: number) => {
      "worklet";
      const { min, max, zones, tones, tone, lamps, peak, fall, still } = asked.value;
      const span = max - min || 1;
      const goal = between((now.value - min) / span, 0, 1);
      state.value ??= { at: goal, top: goal, left: 0, speed: 0, told: 0, read: now.value };
      const it = state.value;
      it.at = goal >= it.at || !fall || still ? goal : Math.max(goal, it.at - seconds / fall);
      if (it.at >= it.top || !peak) {
        it.top = it.at;
        it.left = peak;
        it.speed = 0;
      } else if ((it.left -= seconds) < 0) {
        // Let go of, it falls as a thing would. With less motion it goes out where it is.
        it.speed += seconds * 1.6;
        it.top = still ? it.at : Math.max(it.at, it.top - it.speed * seconds);
      }
      const share = litTo(it.at, lamps);
      lit.value = share;
      high.value = litTo(it.top, lamps);
      const zone = zoneAt(zones, min + (share - 0.5 / (lamps || 16)) * span);
      tint.value = tones.indexOf(zone < 0 ? tone : zones[zone]!.tone);
      const more = it.at > goal || it.top > it.at;
      it.told += seconds;
      if (it.read !== now.value && (!more || it.told > 1)) {
        it.told = 0;
        it.read = now.value;
        scheduleOnRN(read, now.value);
      }
      return more;
    },
    [asked, now, state, lit, high, tint, read],
  );
  const go = useInstrument(step);
  const put = useCallback(
    (next: number) => {
      "worklet";
      now.value = next;
      go();
    },
    [now, go],
  );
  const settle = useCallback(
    (next: How) => {
      "worklet";
      asked.value = next;
      go();
    },
    [asked, go],
  );
  useEffect(() => scheduleOnUI(settle, how), [how, settle]);
  return { lit, high, tint, put };
}

/* ---- Drawing ---- */

/** The colours of lamps that are off and of lamps that are on. */
function paint(theme: Theme, look: Look) {
  const { colors } = theme;
  const { day, lamp } = metalOf(theme);
  // By day a lamp that's off is milk glass, and one that's on is paint. By night they're smoked glass, and light.
  const milk = !day ? colors.surface3 : look === "steps" ? colors.groove : blend(colors.metalHigh, colors.groove, 0.14);
  return {
    day,
    // Amber is too near to paper to be told from a lamp that's off.
    lamp: (tone: LampTone) => (day && tone === "warn" ? blend(colors.warn, colors.lampWarn, 0.45) : lamp(tone)),
    off: (own: string) => blend(milk, own, day ? 0.05 : 0.15),
    shade: day ? soot(0.2) : black(0.5),
    /** On, light has a hot middle and paint has a darker edge. */
    middle: (own: string) => (day ? own : blend(own, "#ffffff", 0.46)),
    edge: (own: string) => (day ? blend(own, "#000000", 0.12) : own),
    /** The highest of a bar is a line. */
    line: (own: string) => blend(own, day ? "#000000" : "#ffffff", 0.4),
  };
}
type Part = { tone: LampTone; x: number; y: number; width: number; height: number };
type Box = { width: number; height: number };
type Row = { width: number; height: number; upright: boolean; look: Look; round: number; parts: readonly Part[] };

/** Where each lamp is, or each stretch of a bar. It's laid out from the bottom, or from the left. */
function lay({ width, height, upright, look, lamps, places, round }: Omit<Row, "parts"> & { lamps: number; places: readonly { from: number; to: number; tone: LampTone }[] }): Row {
  const long = upright ? height : width;
  const parts = places.map(({ from, to, tone }, index): Part => {
    if (look === "bar") return upright ? { tone, x: 0, y: long * (1 - to), width, height: long * (to - from) } : { tone, x: long * from, y: 0, width: long * (to - from), height };
    if (look === "steps") {
      const tall = (index + 2) / (lamps + 1);
      return upright ? { tone, x: 0, y: long * (1 - to) + 1.5, width: width * tall, height: long / lamps - 3 } : { tone, x: long * from + 1.5, y: height * (1 - tall), width: long / lamps - 3, height: height * tall };
    }
    return upright ? { tone, x: 1, y: long * (1 - to) + 1, width: width - 2, height: long / lamps - 2 } : { tone, x: long * from + 1, y: 1, width: long / lamps - 2, height: height - 2 };
  });
  return { width, height, upright, look, round, parts };
}

/** The ends of a bar are as round as the channel leaves them. It's cut in the drawing, where it's cut once. */
function Ends({ width, height, round, children }: Box & { round: number; children: ReactNode }) {
  const id = useId().replace(/\W/g, "");
  return (
    <>
      <Defs>
        <ClipPath id={id}>
          <Path d={outline(0, 0, width, height, 4 * round)} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>{children}</G>
    </>
  );
}

/** All of the lamps, out. */
const Off = memo(function Off({ row: { width, height, look, round, parts } }: { row: Row }) {
  const { lamp, off, shade } = paint(useTheme(), look);
  const corner = 2 * round;
  if (look === "bar") return <Svg width={width} height={height} style={fixed.fill}><Ends width={width} height={height} round={round}>{parts.map(({ tone, ...box }) => <Rect key={`${box.x} ${box.y}`} {...box} fill={off(lamp(tone))} />)}<Path d={`M0 0H${width}V1H0Z`} fill={shade} /></Ends></Svg>;
  return (
    <Svg width={width} height={height} style={fixed.fill}>
      {parts.map(({ tone, x, y, width: wide, height: tall }) => (
        <Path key={`${x} ${y}`} d={outline(x, y, wide, tall, corner)} fill={off(lamp(tone))} />
      ))}
      {/* The shade of its upper edge: what's left of it once a second one lies a point lower. */}
      <Path d={parts.map(({ x, y, width: wide, height: tall }) => outline(x, y, wide, tall, corner) + outline(x, y + 1, wide, tall - 1, corner)).join("")} fillRule="evenodd" fill={shade} />
    </Svg>
  );
});

/** All of them, lit. A window goes over them, so none is ever drawn again. */
const On = memo(function On({ row: { width, height, upright, look, round, parts }, marks = false }: { row: Row; /** Only the colours of the line at the highest place of a bar. */ marks?: boolean }) {
  const { lamp, middle, edge, line } = paint(useTheme(), look);
  const id = useId().replace(/\W/g, "");
  const tones = [...new Set(parts.map((each) => each.tone))];
  if (look === "bar")
    return (
      <Svg width={width} height={height} style={fixed.fill}>
        <Defs>
          {tones.map((tone) => (
            <LinearGradient key={tone} id={id + tone} x1={0} y1={0} x2={upright ? 1 : 0} y2={upright ? 0 : 1}>{stops([[0, blend(lamp(tone), "#ffffff", 0.14)], [0.45, lamp(tone)], [1, blend(lamp(tone), "#000000", 0.08)]])}</LinearGradient>
          ))}
        </Defs>
        <Ends width={width} height={height} round={round}>
          {parts.map(({ tone, ...box }) => <Rect key={`${box.x} ${box.y}`} {...box} fill={marks ? line(lamp(tone)) : `url(#${id}${tone})`} />)}
        </Ends>
      </Svg>
    );
  const long = upright ? height : width;
  return (
    <Svg width={width} height={height} style={fixed.fill}>
      <Defs>
        {tones.map((tone) => <RadialGradient key={tone} id={id + tone} cx={0.5} cy={0.45} fx={0.5} fy={0.45} r={0.8}>{stops([[0, middle(lamp(tone))], [0.9, edge(lamp(tone))]])}</RadialGradient>)}
      </Defs>
      {/* What's between two of them is lit by both. */}
      {look === "lamps" && parts.map(({ tone }, index) => {
        const each = long / parts.length;
        return <Rect key={index} {...(upright ? { x: 0, y: long - each * (index + 1), width, height: each } : { x: each * index, y: 0, width: each, height })} fill={lamp(tone)} fillOpacity={0.34} />;
      })}
      {parts.map(({ tone, ...box }) => <Rect key={`${box.x} ${box.y}`} {...box} rx={2 * round} fill={`url(#${id}${tone})`} />)}
      <Path d={parts.map(({ x, y, width: wide, height: tall }) => outline(x, y, wide, tall, 2 * round) + outline(x, y + 1, wide, tall - 1, 2 * round)).join("")} fillRule="evenodd" fill="#ffffff" fillOpacity={0.4} />
    </Svg>
  );
});

type Moving = { row: Row; lit: SharedValue<number>; testID?: string };
const slid = (upright: boolean, by: number): ViewStyle => {
  "worklet";
  return { transform: [upright ? { translateY: by } : { translateX: -by }] };
};

/** A window over what's lit, and what's in it stands still. */
function Lit({ row, lit, testID }: Moving) {
  const { upright } = row;
  const long = upright ? row.height : row.width;
  const window = useAnimatedStyle(() => slid(upright, (1 - lit.value) * long), needs([upright, lit, long]));
  const inside = useAnimatedStyle(() => slid(upright, (lit.value - 1) * long), needs([upright, lit, long]));
  return (
    <Animated.View testID={testID && `${testID}-lit`} style={[fixed.fill, fixed.window, window]}>
      <Animated.View style={[fixed.fill, inside]}>
        <On row={row} />
      </Animated.View>
    </Animated.View>
  );
}

/** The highest one it has reached: a window as large as one lamp, or as a line. */
function High({ row, lit: high, lamps, testID }: Moving & { lamps: number }) {
  const { upright, look } = row;
  const long = upright ? row.height : row.width;
  const size = look === "bar" ? 2 : long / lamps;
  const window = useAnimatedStyle(() => ({ opacity: high.value > 0 ? 1 : 0, ...slid(upright, (1 - high.value) * long) }), needs([high, upright, long]));
  const inside = useAnimatedStyle(() => slid(upright, (high.value - 1) * long), needs([upright, high, long]));
  const at: ViewStyle = upright ? { left: 0, right: 0, top: 0, height: size } : { top: 0, bottom: 0, right: 0, width: size };
  return (
    <Animated.View testID={testID && `${testID}-high`} style={[fixed.window, { position: "absolute" }, at, window]}>
      <Animated.View style={[{ position: "absolute", width: row.width, height: row.height }, upright ? { left: 0, top: 0 } : { right: 0, top: 0 }, inside]}>
        <On row={row} marks={look === "bar"} />
      </Animated.View>
    </Animated.View>
  );
}

/** What the last one lit throws on the next few that are off. */
function Spill({ row, lit, lamps, tint, index, tone }: Moving & { lamps: number; tint: SharedValue<number>; index: number; tone: LampTone }) {
  const { upright, look } = row;
  const { lamp, day } = paint(useTheme(), look);
  const long = upright ? row.height : row.width;
  const far = (SPILL * long) / lamps;
  const from = seeThrough(lamp(tone), day ? 0.1 : look === "bar" ? 0.26 : 0.42);
  const move = useAnimatedStyle(() => ({ opacity: lit.value > 0 && tint.value === index ? 1 : 0, ...slid(upright, (1 - lit.value) * long) }), needs([lit, tint, index, upright, long]));
  return <Animated.View style={[sheet(upright ? 0 : 90, [[from], [seeThrough(from, 0)]]), { position: "absolute" }, upright ? { left: 0, right: 0, top: -far - 0.5, height: far } : { top: 0, bottom: 0, right: -far - 0.5, width: far }, move]} />;
}

const useStyles = makeStyles((theme) => {
  const { colors, edges, radius } = theme;
  const { day } = metalOf(theme);
  return {
    channel: { borderRadius: (radius.item * 7) / 8, backgroundColor: day ? blend(colors.groove, colors.ink, 0.06) : blend(colors.canvas, "#000000", 0.45), ...cast(1, 0, 0, day ? white(0.7) : white(0.05)) },
    lip: { ...StyleSheet.absoluteFill, borderRadius: (radius.item * 7) / 8, ...edges.grooveOver },
  };
});

/**
 * How loud, how strong, how full: a column of lamps, or a bar. It rises at once
 * and falls slowly, so the eye can follow. For sound, give it a shared value, or
 * a ref and call `set` on every frame: nothing is drawn again, a window slides
 * over lamps that were lit all along. For how much of something is used, Meter
 * says it better.
 */
export function Level({ ref, label, value, min = 0, max = 100, look = "lamps", orientation = look === "steps" ? "horizontal" : "vertical", lamps = look === "steps" ? 5 : 16, zones, tone = "accent", peak = false, fall = 1.1, format, style, onLayout, testID, ...props }: LevelProps) {
  const locale = useLocale();
  const still = useStill();
  const forward = useForward();
  const { from } = useTheme();
  const styles = useStyles();
  const say = format ?? ((each: number) => numberFormat(locale, { maximumFractionDigits: 1 }).format(each));
  const upright = orientation === "vertical";
  const steps = look === "steps";
  const pad = steps ? 0 : PAD;
  const own: ViewStyle = steps ? STEPS : upright ? { width: THICK, height: TALL } : { width: "100%", height: THICK };
  const given: ViewStyle = StyleSheet.flatten([own, style]) ?? own;
  /** Its size, once it's known. Until then what its style says, if that's a figure. */
  const [room, setRoom] = useState(() => ({ width: Number(given.width) || 0, height: Number(given.height) || 0 }));
  const [width, height] = [room.width - 2 * pad, room.height - 2 * pad];

  const zoned = JSON.stringify(zones ?? EMPTY);
  const kept = useMemo<readonly Zone[]>(() => JSON.parse(zoned), [zoned]);
  const round = from.round ?? 1;
  const { row, tones } = useMemo(() => {
    const span = max - min || 1;
    const shareOf = (each: number) => between((each - min) / span, 0, 1);
    const toneAt = (share: number) => kept[zoneAt(kept, min + share * span)]?.tone ?? tone;
    const cuts = look === "bar" ? [...new Set([0, 1, ...kept.flatMap((zone) => [shareOf(zone.from), shareOf(zone.to ?? max)])])].sort((one, other) => one - other) : Array.from({ length: lamps + 1 }, (_, index) => index / lamps);
    const places = cuts.slice(1).map((to, index) => ({ from: cuts[index]!, to, tone: toneAt((cuts[index]! + to) / 2) }));
    return { row: lay({ width, height, upright, look, lamps, places, round }), tones: [...new Set([tone, ...places.map((each) => each.tone)])] };
  }, [width, height, upright, look, lamps, kept, tone, min, max, round]);

  const number = isShared(value) ? undefined : value;
  const [first] = useState(() => number ?? min);
  const [read, setRead] = useState(first);
  const [was, setWas] = useState(number);
  if (was !== number) {
    setWas(number);
    if (number !== undefined) setRead(number);
  }
  const how = useMemo<How>(() => ({ min, max, zones: kept, tones, tone, lamps: look === "bar" ? 0 : lamps, peak: peak === true ? 1.1 : Number(peak) / 1000, fall, still }), [min, max, kept, tones, tone, look, lamps, peak, fall, still]);
  const { lit, high, tint, put } = useLamps(how, first, setRead);
  useEffect(() => {
    if (number !== undefined) scheduleOnUI(put, number);
  }, [number, put]);
  useImperativeHandle(ref, () => ({ set: (next) => scheduleOnUI(put, next) }), [put]);

  return (
    <View
      testID={testID}
      {...props}
      accessible
      role="meter"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={between(read, min, max)}
      aria-valuetext={say(read)}
      onLayout={(event: LayoutChangeEvent) => {
        const { width: wide, height: tall } = event.nativeEvent.layout;
        setRoom((before) => (before.width === wide && before.height === tall ? before : { width: wide, height: tall }));
        onLayout?.(event);
      }}
      style={[own, !steps && styles.channel, style]}
    >
      {isShared(value) && <Follow from={value} onMove={put} />}
      {width > 0 && height > 0 && (
        // It's drawn from left to right, and turned over where it reads the other way.
        <View aria-hidden style={[fixed.track, { left: pad, top: pad, width, height }, !upright && forward < 0 && fixed.over]}>
          <Off row={row} />
          <Lit row={row} lit={lit} testID={testID} />
          {!steps && tones.map((each, index) => <Spill key={each} {...{ row, lit, lamps, tint, index }} tone={each} />)}
          {!steps && peak !== false && <High row={row} lit={high} lamps={lamps} testID={testID} />}
        </View>
      )}
      {!steps && <View aria-hidden style={[styles.lip, fixed.seen]} />}
    </View>
  );
}

const fixed = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  window: { overflow: "hidden" },
  track: { position: "absolute", overflow: "hidden", direction: "ltr", pointerEvents: "none" },
  over: { transform: [{ scaleX: -1 }] },
  seen: { pointerEvents: "none" },
});

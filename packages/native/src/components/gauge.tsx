"use client";

import { memo, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, type CSSAnimationKeyframes, type SharedValue } from "react-native-reanimated";
import { Circle, ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Svg, Text as Word } from "react-native-svg";
import { scheduleOnRN, scheduleOnUI } from "react-native-worklets";

import { useTextScale } from "../icons/icon";
import { along, outline, Shades, stops } from "../lib/glass";
import { Follow, isShared, placesOf, pull, shareIn, useInstrument, widthOf, zoneAt, type Reading, type Zone } from "../lib/instruments";
import { black, blend, layersOf, metalOf, sheet, soot, white, type LampTone } from "../lib/metal";
import { needs } from "../lib/needs";
import { numberFormat } from "../lib/numbers";
import { useSteady } from "../lib/own";
import { between } from "../lib/physics";
import { easeTo } from "../lib/spring";
import { useLocale, useStill, useTheme } from "../theme/provider";
import type { Theme } from "../theme/theme";

import { Text, useLetters } from "./text";

export type GaugeHandle = {
  /** Moves the needle without drawing anything again, as often as you like. */
  set: (value: number) => void;
  /** Forgets how high it has been. */
  reset: () => void;
};
export type GaugeZone = Zone;

export type GaugeProps = Omit<ViewProps, "children" | "style" | "role"> & {
  ref?: Ref<GaugeHandle>;
  /** What's being measured. */
  label: string;
  /** Or a shared value, for what changes many times a second: then nothing is drawn again but the needle. */
  value?: Reading;
  min?: number;
  max?: number;
  /** "needle" is a dial behind glass. "arc" is a band of light, and "segments" the same in pieces, with room in the middle. */
  look?: "needle" | "arc" | "segments";
  /** "half" lies flat along the bottom. "window" is for a needle that turns from below, as on a tape deck. */
  shape?: "round" | "half" | "window";
  /** Across, in points. In a narrower place it's drawn smaller, with fewer lines. */
  size?: number;
  /** A number every so many units, or at these. Left out, as many as there's room for. A band of light only has numbers when it's given this. */
  ticks?: number | readonly number[];
  /** How many parts the finer lines make of the space between two numbers. */
  minor?: number;
  /** Where a value stands on the scale, from 0 to 1, when it isn't an even one: decibels, a logarithm. */
  place?: (value: number) => number;
  /** Stretches of the scale with a colour of their own. */
  zones?: readonly GaugeZone[];
  /** Leaves a mark at the highest it has been: for good, or for this many milliseconds. */
  peak?: boolean | number;
  /** How heavy the needle is. At 0 it goes straight there, and at 1 it swings past and comes back. */
  mass?: number;
  /** How much the needle shivers near the top of its scale, from 0 to 1: something under load. */
  tremble?: number;
  /** Runs to the end and back as it's first drawn, as a dashboard does when the key is turned. */
  wake?: boolean;
  tone?: LampTone;
  /** Writes the value, on the face and for screen readers. For those `aloud` is true, when they need more words than there's room for: "2.4" is "2,400 rpm". */
  format?: (value: number, aloud: boolean) => string;
  /** Writes the numbers of the scale, when they aren't the values themselves: 4000 → "4". */
  scale?: (value: number) => string;
  /** Shows the value in figures as well. */
  figure?: boolean;
  /** When it crosses into another zone, or out of them all. */
  onZoneChange?: (zone: GaugeZone | null) => void;
  /** When the needle runs against the pin at an end of its scale. */
  onPeg?: (end: "min" | "max") => void;
  /** On the face: a unit, a name. */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
};

type Look = NonNullable<GaugeProps["look"]>;
type Shape = NonNullable<GaugeProps["shape"]>;

const round = (value: number) => Math.round(value * 100) / 100;
/** How far past its scale a needle can go before the pin stops it, in shares of the scale. */
const PEG = 0.022;

/** The next of 1, 2, 2.5, 5 and 10 that makes no more than this many steps. */
function evenly(span: number, most: number) {
  const least = span / Math.max(1, most);
  const unit = 10 ** Math.floor(Math.log10(least));
  return [1, 2, 2.5, 5, 10].find((each) => each * unit >= least * 0.999)! * unit;
}

/** Where everything on the face goes, in points, around where the needle turns. The web's own sums. `letters` is how much larger someone has theirs. */
function plan(size: number, look: Look, shape: Shape, foot: boolean, zoned: boolean, letters: number) {
  const lit = look !== "needle";
  const window = shape === "window" && !lit;
  const rim = round(lit ? 0 : between(size * (shape === "window" ? 0.03 : 0.042), 3, 14));
  const thick = round(lit ? between(size * (look === "arc" ? 0.062 : 0.085), 5, 26) : zoned ? between(size * 0.018, 2, 6) : 0);
  const text = round(between(size * (shape === "window" ? 0.05 : 0.058), 9, 18) * letters);
  const half = shape !== "round";
  const corner = shape === "window" ? Math.max(6, size * 0.05) : size / 2;
  const shared = { size, lit, window, rim, thick, text, half, top: corner, foot: shape === "half" ? size * 0.09 : corner };
  if (window) {
    const height = round(size * 0.6);
    const y = round(height * 1.16);
    return { ...shared, height, x: size / 2, y, radius: round(y - height * 0.37), start: -45, sweep: 90 };
  }
  // A band that's open below takes no room there.
  const height = round(half ? size / 2 + size * (foot ? (lit ? 0.04 : 0.29) : lit ? 0.02 : 0.15) : lit ? size * 0.87 : size);
  return { ...shared, height, x: size / 2, y: size / 2, radius: round(size / 2 - rim - thick / 2 - (lit ? 1 : size * 0.028)), start: half ? -90 : -135, sweep: half ? 180 : 270 };
}
type Plan = ReturnType<typeof plan>;

const polar = (radius: number, angle: number) => {
  const turn = (angle * Math.PI) / 180;
  return [round(radius * Math.sin(turn)), round(-radius * Math.cos(turn))] as const;
};

/** A stretch of ring around 0,0 between two angles, with its corners a little rounded. */
function stretch(from: number, to: number, radius: number, thick: number, corner = 0) {
  if (to <= from) return "";
  const [inner, outer] = [radius - thick / 2, radius + thick / 2];
  const long = to - from > 180 ? 1 : 0;
  const by = (at: number) => (corner / at) * (180 / Math.PI);
  const at = (reach: number, angle: number) => polar(reach, angle).join(" ");
  if (!corner) return `M${at(outer, from)}A${outer} ${outer} 0 ${long} 1 ${at(outer, to)}L${at(inner, to)}A${inner} ${inner} 0 ${long} 0 ${at(inner, from)}Z`;
  const turn = `A${corner} ${corner} 0 0 1 `;
  return `M${at(outer - corner, from)}${turn}${at(outer, from + by(outer))}A${outer} ${outer} 0 ${long} 1 ${at(outer, to - by(outer))}${turn}${at(outer - corner, to)}L${at(inner + corner, to)}${turn}${at(inner, to - by(inner))}A${inner} ${inner} 0 ${long} 0 ${at(inner, from + by(inner))}${turn}${at(inner + corner, from)}Z`;
}

type Drawing = {
  /** The lines of the scale, each kind of them one path. */
  lines: { d: string; width: number; ink: "ink" | "ink2" | "ink3" }[];
  numbers: { x: number; y: number; text: string }[];
  /** The colours of the scale, or the light itself, by their tone. */
  bands: [LampTone, string][];
  /** The same as one shape: what the light runs in. */
  whole: string;
  /** How many pieces the light comes in, or 0 for one that's whole. */
  count: number;
  /** How round a piece is, and the tone at each piece, or the one at every place of a whole one. */
  corner: number;
  tones: LampTone[];
  /** Where the lines of the scale begin, and how long they are. */
  edge: number;
  long: number;
  wide: number;
};

/** All that doesn't move, worked out once: numbered lines where there's room for a number, and finer ones where there's room for a line. */
function draw({ size, lit, window, radius, start, sweep, thick, text }: Plan, { look, min, max, ticks, minor, place, zones, tone, write }: { look: Look; min: number; max: number; ticks?: number | readonly number[]; minor?: number; place?: (value: number) => number; zones: readonly Zone[]; tone: LampTone; write: (value: number) => string }): Drawing {
  const span = max - min || 1;
  const shareOf = place ?? ((each: number) => (each - min) / span);
  const around = (radius * sweep * Math.PI) / 180;
  const evens = typeof ticks === "number" ? ticks : evenly(span, around / (text * 3.1));
  const numbered = Array.isArray(ticks) ? (ticks as readonly number[]) : Array.from({ length: Math.min(200, Math.floor(span / evens + 1e-6) + 1) }, (_, index) => Number((min + index * evens).toPrecision(12)));
  const gap = around / Math.max(1, numbered.length - 1);
  const parts = minor ?? [10, 5, 4, 2].find((each) => gap / each >= Math.max(4.5, size * 0.019)) ?? 1;
  const finer = numbered.slice(0, -1).flatMap((from, index) => Array.from({ length: parts - 1 }, (_, part) => ({ at: from + ((numbered[index + 1]! - from) * (part + 1)) / parts, middle: (part + 1) * 2 === parts })));
  const long = round(between(size * (lit ? 0.032 : 0.05), 4, 14));
  const edge = window ? radius : radius - thick / 2 - (thick ? between(size * (lit ? 0.022 : 0.008), 1.5, 7) : 0);
  const wide = round(between(size / 150, 1, 2.2));
  const lines = (at: readonly number[], length: number) =>
    at.map((each) => {
      const angle = start + shareOf(each) * sweep;
      return `M${polar(edge, angle).join(" ")}L${polar(window ? edge + length : edge - length, angle).join(" ")}`;
    }).join("");
  /** Where a number stands: as far from its line at any angle, and however long it is. */
  const seat = (at: number) => {
    const angle = start + shareOf(at) * sweep;
    const turn = (angle * Math.PI) / 180;
    const reach = text * (0.4 + (widthOf(write(at)) / 2) * Math.abs(Math.sin(turn)) + 0.36 * Math.abs(Math.cos(turn)));
    return polar(window ? edge + long + reach : edge - long - reach, angle);
  };
  /** Every number, or every other one where they'd run into each other. */
  const readable = (lit ? ticks !== undefined : size >= 104)
    ? ([1, 2, 5, 10].map((every) => numbered.filter((_, index) => index % every === 0)).find((all) => all.every((at, index) => {
        if (!index) return true;
        const [[x1, y1], [x2, y2]] = [seat(all[index - 1]!), seat(at)];
        return Math.abs(y2 - y1) > text * 0.9 || Math.abs(x2 - x1) > text * ((widthOf(write(all[index - 1]!)) + widthOf(write(at))) / 2 + 0.2);
      })) ?? [])
    : [];

  const count = look === "segments" ? Math.max(8, Math.round(around / between(size * 0.036, 5, 12))) : 0;
  const stretches = zones.map((zone, index) => ({ tone: zone.tone, from: between(shareOf(zone.from), 0, 1), to: between(shareOf(zone.to ?? zones[index + 1]?.from ?? max), 0, 1) }));
  const toneAt = (share: number) => stretches.filter((each) => share >= each.from && share <= each.to).at(-1)?.tone ?? tone;
  const corner = Math.min(2, thick * 0.12);
  const band = (from: number, to: number, turned: number) => stretch(start + from * sweep, start + to * sweep, radius, thick, turned);
  const bands = new Map<LampTone, string>();
  const paint = (each: LampTone, d: string) => bands.set(each, (bands.get(each) ?? "") + d);
  if (count) for (let index = 0; index < count; index++) paint(toneAt((index + 0.5) / count), band((index + 0.17) / count, (index + 0.83) / count, corner));
  else if (lit) {
    const cuts = [...new Set([0, 1, ...stretches.flatMap((each) => [each.from, each.to])])].sort((one, other) => one - other);
    cuts.slice(1).forEach((to, index) => paint(toneAt((cuts[index]! + to) / 2), band(cuts[index]!, to, 0)));
  } else for (const each of stretches) paint(each.tone, band(each.from, each.to, 0));
  return {
    lines: ([{ d: lines(finer.filter((each) => !each.middle).map((each) => each.at), long * 0.52), width: round(wide * 0.6), ink: "ink3" }, { d: lines(finer.filter((each) => each.middle).map((each) => each.at), long * 0.74), width: round(wide * 0.6), ink: "ink2" }, { d: lines(numbered, long), width: wide, ink: "ink" }] as const).filter(({ d }) => d),
    numbers: readable.map((each) => { const [x, y] = seat(each); return { x, y, text: write(each) }; }),
    bands: [...bands],
    whole: lit ? (count ? [...bands.values()].join("") : band(0, 1, 0)) : "",
    count,
    corner,
    tones: Array.from({ length: count }, (_, index) => toneAt((index + 0.5) / count)),
    edge,
    long,
    wide,
  };
}

/* ---- What moves, on the thread that draws ---- */

/** What the needle has to know of how it was asked for. */
type How = { min: number; max: number; places: readonly number[] | null; zones: readonly Zone[]; mass: number; tremble: number; peak: number; lit: boolean; figure: boolean; still: boolean };
type State = { at: number; speed: number; /** The highest it has been, how fast that falls, and how long it still stays. */ top: number; fall: number; left: number; /** How long it's still waking. */ waking: number; clock: number; /** When it last said something, and what. */ shownAt: number; shown: number; readAt: number; read: number; zone: number; pegged: boolean; shake: number };

type Told = { show: (value: number) => void; read: (value: number) => void; cross: (zone: number) => void; peg: (end: "min" | "max") => void; shiver: (degrees: number) => void };

function useNeedle(how: How, first: number, wake: boolean, { show, read, cross, peg, shiver }: Told) {
  const asked = useSharedValue(how);
  const now = useSharedValue(first);
  const state = useSharedValue<State | null>(null);
  /** Where the hand stands on the scale, from 0 to 1 and a little past both, and the highest it has been. */
  const [began] = useState(() => between(shareIn(how.places, first, how.min, how.max), 0, 1));
  const turned = useSharedValue(began);
  const high = useSharedValue(began);
  const step = useCallback(
    (seconds: number) => {
      "worklet";
      const { min, max, places, zones, mass, tremble, peak, lit, figure, still } = asked.value;
      state.value ??= { at: turned.value, speed: 0, top: turned.value, fall: 0, left: 0, waking: wake && !still ? 0.62 : -1, clock: 0, shownAt: -1, shown: now.value, readAt: 0, read: now.value, zone: -1, pegged: false, shake: 0 };
      const it = state.value;
      it.waking -= seconds;
      it.clock += seconds;
      const goal = it.waking > 0 ? 1 : between(shareIn(places, now.value, min, max), -PEG, 1 + PEG);
      if (still) {
        it.at = goal;
        it.speed = 0;
      } else pull(it, goal, seconds, 0.2 + mass * 0.42, 1 - mass * 0.52);
      const end = it.at <= -PEG ? "min" : it.at >= 1 + PEG ? "max" : null;
      if (end && !lit) {
        const speed = Math.abs(it.speed);
        it.at = end === "min" ? -PEG : 1 + PEG;
        it.speed *= -0.34;
        if (!it.pegged && speed > 0.25) scheduleOnRN(peg, end);
      }
      it.pegged = end !== null;
      const rested = it.waking <= 0 && Math.abs(it.at - goal) < 0.0004 && Math.abs(it.speed) < 0.004;
      if (rested) {
        it.at = goal;
        it.speed = 0;
        it.waking = -1;
      }
      turned.value = it.at;

      const shake = tremble && !lit && !still ? Math.round(12 * tremble * between((it.at - 0.35) / 0.65, 0, 1) ** 1.6) / 10 : 0;
      if (shake !== it.shake) {
        it.shake = shake;
        scheduleOnRN(shiver, shake);
      }

      const inside = between(it.at, 0, 1);
      if (peak && it.waking <= -0.8) {
        if (it.at >= it.top) {
          it.top = inside;
          it.fall = 0;
          it.left = peak;
        } else if ((it.left -= seconds) <= 0) {
          // Let go of, it falls as a thing would. With less motion it's gone from where it was.
          it.fall += seconds * 0.9;
          it.top = still ? inside : Math.max(inside, it.top - it.fall * seconds);
        }
        high.value = it.top;
      }
      const here = zoneAt(zones, now.value);
      if (here !== it.zone) {
        it.zone = here;
        scheduleOnRN(cross, here);
      }
      // Figures that change faster than this can't be read, but the last one always gets there.
      if (figure && it.shown !== now.value && (rested || it.clock - it.shownAt > 0.09)) {
        it.shown = now.value;
        it.shownAt = it.clock;
        scheduleOnRN(show, now.value);
      }
      if (it.read !== now.value && (rested || it.clock - it.readAt > 1)) {
        it.read = now.value;
        it.readAt = it.clock;
        scheduleOnRN(read, now.value);
      }
      return !rested || (peak > 0 && Number.isFinite(peak) && it.top > inside);
    },
    [asked, now, state, turned, high, wake, show, read, cross, peg, shiver],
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
  const forget = useCallback(() => {
    "worklet";
    if (state.value) Object.assign(state.value, { top: 0, fall: 0, left: 0 });
    go();
  }, [state, go]);
  const settle = useCallback(
    (next: How) => {
      "worklet";
      asked.value = next;
      go();
    },
    [asked, go],
  );
  useEffect(() => scheduleOnUI(settle, how), [how, settle]);
  return { turned, high, put, forget };
}

/* ---- Drawing ---- */

/** Every colour of a gauge, once for each theme. */
const paints = new WeakMap<Theme, ReturnType<typeof mixed>>();
function mixed(theme: Theme) {
  const { colors } = theme;
  const { day, lamp, lean, ray, rim, knob, face } = metalOf(theme);
  return {
    day,
    lean,
    ray,
    lamp,
    rim,
    knob,
    face,
    plate: day ? colors.metalFace : blend(colors.canvas, "#000000", 0.22),
    // By night what's nearest the light of a lamp is nearly white.
    facet: (tone: LampTone) => blend(lamp(tone), "#ffffff", day ? 0.34 : 0.45),
    lead: (tone: LampTone) => (day ? blend(lamp(tone), "#000000", 0.3) : "#ffffff"),
    shade: day ? "#1b1a18" : "#000000",
    groove: day ? blend(colors.groove, colors.ink, 0.11) : blend(colors.groove, "#000000", 0.45),
  };
}
function paintsOf(theme: Theme) {
  let made = paints.get(theme);
  if (!made) paints.set(theme, (made = mixed(theme)));
  return made;
}
const useIds = () => {
  const own = useId().replace(/\W/g, "");
  return (name: string) => ({ id: `${own}${name}`, url: `url(#${own}${name})` });
};

type Drawn = { place: Plan; drawing: Drawing; tone: LampTone };

/** The lines of the scale and its numbers. They stand where they do whichever way the words run. */
function Scale({ place: { text }, drawing: { lines, numbers } }: Pick<Drawn, "place" | "drawing">) {
  const { colors } = useTheme();
  const { style } = useLetters("caption", "medium");
  return (
    <>
      {lines.map(({ d, width, ink }) => <Path key={ink} d={d} stroke={colors[ink]} strokeWidth={width} />)}
      {/* A phone has no middle to line letters up by, so they stand on a line a little over a third of their size below it. */}
      {numbers.map((each) => <Word key={each.text + each.x} x={each.x} y={round(each.y + text * 0.355)} fontSize={text} fontFamily={style.fontFamily} fontWeight={style.fontWeight as "500"} fill={colors.ink} textAnchor="middle">{each.text}</Word>)}
    </>
  );
}

/** A rim turned from metal, and the face let into it. It never moves, so it's drawn once. */
const Face = memo(function Face({ place, drawing }: Drawn) {
  const theme = useTheme();
  const ids = useIds();
  const { size, height, x, y, rim, top, foot, radius, start, sweep, window } = place;
  const { edge, long, wide, bands } = drawing;
  const { day, lean, rim: metal, plate, lamp, shade } = paintsOf(theme);
  const [low, clip] = [ids("low"), ids("clip")];
  const inside = { x: rim, y: rim, width: size - 2 * rim, height: height - 2 * rim, top: top - rim, foot: foot - rim };
  const hole = outline(inside.x, inside.y, inside.width, inside.height, inside.top, inside.foot);
  const corners = { borderTopLeftRadius: top, borderTopRightRadius: top, borderBottomLeftRadius: foot, borderBottomRightRadius: foot };
  const tip = edge + (window ? long * 0.55 : -long * 0.3);
  const [cx, cy] = [size / 2 - lean * 0.3 * inside.width, rim + 0.3 * inside.height];
  return (
    <>
      <View style={[StyleSheet.absoluteFill, metal, corners]} />
      <Svg width={size} height={height} style={fixed.drawn}>
        <Defs>
          <RadialGradient id={low.id} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} fx={cx} fy={cy} r={Math.hypot(inside.width / 2, inside.height * 0.7)}>{stops([[0, blend(plate, "#ffffff", 0.05)], [0.6, plate], [1, blend(plate, "#000000", 0.05)]])}</RadialGradient>
        </Defs>
        {/* Its lower edge catches the light. */}
        <Path d={hole} transform="translate(0 1)" stroke={day ? white(0.9) : white(0.13)} strokeWidth={1.5} fill="none" />
        <Path d={hole} stroke={shade} strokeOpacity={day ? 0.22 : 0.75} strokeWidth={2} fill={plate} />
        <Path d={hole} fill={low.url} />
        <Shades id={clip.id} {...inside} shades={[{ x: lean * 5, y: 4, blur: 7, spread: -2, color: shade, strength: day ? 0.26 : 0.75 }, { y: 0, blur: 12, color: shade, strength: day ? 0.07 : 0.5 }]} />
        <G transform={`translate(${x} ${y})`}>
          {window && <Path d={`M${polar(radius, start).join(" ")}A${radius} ${radius} 0 0 1 ${polar(radius, start + sweep).join(" ")}`} stroke={theme.colors.ink} strokeWidth={wide} fill="none" />}
          {bands.map(([each, d]) => <Path key={each} d={d} fill={lamp(each)} />)}
          <Scale place={place} drawing={drawing} />
          {[-PEG, 1 + PEG].map((each) => {
            const [px, py] = polar(tip * 0.93, start + each * sweep + (each < 0 ? -1.2 : 1.2));
            return <Circle key={each} cx={px} cy={py} r={round(size * 0.007)} fill={theme.colors.metalLow} stroke={theme.colors.metalRing} strokeWidth={0.5} />;
          })}
        </G>
      </Svg>
    </>
  );
});

/** Glass over it all: light along the side the sun is on, and one long reflection. */
const Glass = memo(function Glass({ place: { size, height, rim, top, foot } }: { place: Plan }) {
  const ids = useIds();
  const { day, lean } = paintsOf(useTheme());
  const [low, band] = [ids("low"), ids("band")];
  const [width, tall] = [size - 2 * rim, height - 2 * rim];
  const hole = outline(rim, rim, width, tall, top - rim, foot - rim);
  const [cx, cy] = [size / 2 + lean * 0.22 * width, rim + 1.12 * tall];
  const [strong, weak] = day ? [0.24, 0.05] : [0.055, 0.015];
  return (
    <Svg width={size} height={height} style={fixed.drawn}>
      <Defs>
        <RadialGradient id={low.id} gradientUnits="userSpaceOnUse" cx={cx} cy={cy} fx={cx} fy={cy} r={Math.hypot(width / 2 + Math.abs(lean) * 0.22 * width, 1.12 * tall)}>{stops([[0.74, "#ffffff", 0], [0.96, "#ffffff", day ? 0.55 : 0.13]])}</RadialGradient>
        <LinearGradient id={band.id} {...along(118 - lean * 20, rim - 0.2 * width, rim - 0.2 * tall, 1.4 * width, 1.4 * tall)}>{stops([[0.34, "#ffffff", 0], [0.343, "#ffffff", strong], [0.47, "#ffffff", weak], [0.472, "#ffffff", 0]])}</LinearGradient>
      </Defs>
      <Path d={hole} fill={low.url} />
      <Path d={hole} fill={band.url} />
      <Path d={outline(rim + 0.5, rim + 0.5, width - 1, tall - 1, top - rim - 0.5, foot - rim - 0.5)} fill="none" stroke="#ffffff" strokeOpacity={day ? 0.35 : 0.04} strokeWidth={1} />
    </Svg>
  );
});

/** Something that turns about where the hub is: a sheet no larger than itself, and it's only ever turned. */
function Arm({ place: { x, y, start, sweep }, at, from, to, half, testID, children }: { place: Plan; at: SharedValue<number>; /** How far it reaches the other way, and how far out, from where it turns. */ from: number; to: number; half: number; testID?: string; children: ReactNode }) {
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${start + at.value * sweep}deg` }] }), needs([at, start, sweep]));
  const [width, height] = [2 * half, to - from];
  return (
    <Animated.View testID={testID} style={[{ position: "absolute", left: x - half, top: y - to, width, height, transformOrigin: [half, to, 0] }, turn]}>
      <Svg width={width} height={height} viewBox={`${-half} ${-to} ${width} ${height}`}>{children}</Svg>
    </Animated.View>
  );
}

/* Never twice the same, as far as the eye can tell. */
const SHIVER = [[7, 0.7], [16, -0.5], [22, 0.4], [33, -1], [41, 0.9], [52, -0.2], [59, 1], [70, -0.8], [77, 0.3], [88, -0.6]] as const;
const shivers = (degrees: number): CSSAnimationKeyframes => Object.fromEntries([["from", 0], ...SHIVER.map(([at, share]) => [`${at}%`, share] as const), ["to", 0]].map(([at, share]) => [at, { transform: [{ rotate: `${round(Number(share) * degrees)}deg` }] }]));

type Turning = Drawn & { turned: SharedValue<number>; high: SharedValue<number>; peak: boolean; /** How many degrees it shivers. */ shake: number; testID?: string };

/** What a lathe leaves on the end of the hub: the light runs across it both ways. One wedge on another, so that no seam shows between two. */
const Spun = memo(function Spun({ size }: { size: number }) {
  const { day } = paintsOf(useTheme());
  const half = size / 2;
  const wedge = (at: number, wide: number) => `M0 0L${polar(half, at - wide).join(" ")}A${half} ${half} 0 0 1 ${polar(half, at + wide).join(" ")}Z`;
  return (
    <Svg width={size} height={size} viewBox={`${-half} ${-half} ${size} ${size}`} style={fixed.drawn}>
      {[84, 72, 60, 48, 36, 24, 12].map((wide) => <Path key={wide} d={wedge(135, wide) + wedge(315, wide)} fill={day ? soot(0.014) : white(0.016)} />)}
    </Svg>
  );
});

/** The hands, each with its shadow on the face, and the hub they turn on. */
const Hands = memo(function Hands({ place, drawing: { edge, long }, tone, turned, high, peak, shake, testID }: Turning) {
  const theme = useTheme();
  const { size, height, rim, window, half: lying, x, y, foot } = place;
  const { lamp, facet, shade, day, lean, knob, face } = paintsOf(theme);
  const hand = round(between(size * 0.017, 2, 6));
  const tip = round(edge + (window ? long * 0.55 : -long * 0.3));
  const tail = window ? 0 : round(size * (lying ? 0.075 : 0.1));
  const shaft = `M${-hand / 2} 0L${-hand * 0.16} ${-tip}H${hand * 0.16}L${hand / 2} 0L${hand * 0.72} ${tail}H${-hand * 0.72}Z`;
  const hub = round(size * 0.115);
  const lip = round(size * 0.07);
  const screw = useIds()("screw");
  const blur = Math.max(0.6, size * 0.007);
  const spread = Math.ceil(blur * 2.2);
  const wide = Math.ceil(hand * 0.72 + 1);
  const keyframes = useMemo(() => (shake ? shivers(shake) : null), [shake]);
  const shivering = keyframes && { animationName: keyframes, animationDuration: 710, animationTimingFunction: "linear" as const, animationIterationCount: "infinite" as const };
  const arms = (
    <>
      <View style={[fixed.drawn, { left: lean * size * 0.032, top: size * 0.017 }]}>
        <Arm place={place} at={turned} from={-tail - spread} to={tip + spread} half={wide + spread}>
          {/* So thin, a blurred one is never as dark as what it's the shadow of. */}
          {layersOf(day ? 0.21 : 0.5, 9).map(({ out, alpha }) => out > -0.4 && <Path key={out} d={shaft} fill={shade} fillOpacity={alpha} stroke={shade} strokeOpacity={alpha} strokeWidth={Math.max(0, 2 * out * blur)} strokeLinejoin="round" />)}
        </Arm>
      </View>
      {peak && (
        <Arm place={place} at={high} from={0} to={tip + 1} half={wide} testID={testID && `${testID}-peak`}>
          <Path d={`M${-hand * 0.17} 0V${-tip}h${hand * 0.34}V0Z`} fill={theme.colors.ink} />
        </Arm>
      )}
      <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: 2 * x, height: 2 * y }, shivering]}>
        <Arm place={place} at={turned} from={-tail - 1} to={tip + 1} half={wide} testID={testID && `${testID}-hand`}>
          <Path d={shaft} fill={lamp(tone)} />
          {/* Cut along its middle, with one side of the cut to the light. */}
          <Path d={`M0 ${-tip}H${hand * 0.16}L${hand / 2} 0L${hand * 0.72} ${tail}H0Z`} fill={facet(tone)} />
        </Arm>
      </Animated.View>
    </>
  );
  if (window) {
    const { colors } = theme;
    const inner = foot - rim;
    return (
      <>
        <View style={{ position: "absolute", left: rim, top: rim, right: rim, bottom: rim + lip - 1, overflow: "hidden" }}>
          <View style={{ position: "absolute", left: -rim, top: -rim, width: size, height }}>{arms}</View>
        </View>
        {/* The hand turns out of sight, below a lip with the screw that sets it to nothing. */}
        <View style={[fixed.middle, sheet(180, [[colors.metalHigh], [colors.metal, 0.22], [colors.metal]]), { position: "absolute", left: rim, right: rim, bottom: rim, height: lip, borderTopWidth: 1, borderTopColor: colors.metalRing, borderBottomLeftRadius: inner, borderBottomRightRadius: inner }]}>
          <Svg width={0.05 * size} height={0.05 * size} viewBox="-10 -10 20 20">
            <Defs>
              <LinearGradient id={screw.id} x1={0} y1={-8} x2={0} y2={8} gradientUnits="userSpaceOnUse">{stops([[0, colors.metalLow], [1, colors.metalHigh]])}</LinearGradient>
            </Defs>
            <Circle r={8.4} cy={0.8} fill={day ? white(0.95) : white(0.13)} />
            <Circle r={8.4} fill={day ? soot(0.35) : black(0.7)} />
            <Circle r={8} fill={screw.url} />
            <Path d="M-8 -1.2H8V1.2H-8Z" transform="rotate(28)" fill={shade} fillOpacity={day ? 0.55 : 0.8} />
          </Svg>
        </View>
      </>
    );
  }
  return (
    <>
      <View style={[fixed.drawn, { width: size, height }]}>{arms}</View>
      <View style={[fixed.round, knob, { position: "absolute", left: x - hub / 2, top: y - hub / 2, width: hub, height: hub }]}>
        <View style={[fixed.round, face, { position: "absolute", inset: round(hub * 0.12) }]} />
        <View style={{ position: "absolute", inset: round(hub * 0.12) }}><Spun size={round(hub * 0.76)} /></View>
      </View>
    </>
  );
});

/** What the light runs in, and its scale. */
const Groove = memo(function Groove({ place, drawing }: Drawn) {
  const theme = useTheme();
  const ids = useIds();
  const { size, height, x, y, thick } = place;
  const { groove } = paintsOf(theme);
  const lip = round(Math.min(1.5, thick * 0.14));
  const cut = ids("cut");
  return (
    <Svg width={size} height={height} style={fixed.drawn}>
      <G transform={`translate(${x} ${y})`}>
        <Path d={drawing.whole} fill={groove} />
        {/* The shade of its upper edge is what the lower copy doesn't cover. */}
        <Defs>
          <ClipPath id={cut.id}>
            <Path d={drawing.whole} />
          </ClipPath>
        </Defs>
        <G clipPath={cut.url}>
          <Path d={drawing.whole} transform={`translate(0 ${lip})`} fill={theme.colors.groove} />
        </G>
        <Scale place={place} drawing={drawing} />
      </G>
    </Svg>
  );
});

/** The light, all of it, and what it throws on what's round it. How much of it is let through is up to the windows over it. */
const Light = memo(function Light({ thick, bands, reach }: { thick: number; bands: Drawing["bands"]; reach: number }) {
  const { lamp } = paintsOf(useTheme());
  const blur = thick * 0.4;
  return (
    <Svg width={2 * reach} height={2 * reach} viewBox={`${-reach} ${-reach} ${2 * reach} ${2 * reach}`}>
      {layersOf(0.3, 22).flatMap(({ out, alpha }) => (out > 0 ? bands.map(([each, d]) => <Path key={`${each}${out}`} d={d} fill={lamp(each)} fillOpacity={alpha} stroke={lamp(each)} strokeOpacity={alpha} strokeWidth={2 * out * blur} strokeLinejoin="round" />) : []))}
      {bands.map(([each, d]) => <Path key={each} d={d} fill={lamp(each)} />)}
    </Svg>
  );
});

/**
 * Half of a ring of light, let out by a window that turns while what's in it
 * stands still. Two of them make more than half a turn. Nothing's drawn again.
 */
const Half = memo(function Half({ index, place, drawing, turned, reach }: { index: number; place: Plan; drawing: Drawing; turned: SharedValue<number>; reach: number }) {
  const { start, sweep } = place;
  const { count } = drawing;
  const from = start + 180 * (index + 1);
  const cut = useAnimatedStyle(() => {
    const share = between(turned.value, 0, 1);
    // Whole pieces only, and the cut goes between two of them.
    const by = between((count ? Math.round(share * count) / count : share) * sweep - index * 180, 0, 180) - 180;
    // Two edges that only touch still let a hair of light through.
    return { opacity: by <= -180 ? 0 : 1, transform: [{ rotate: `${by}deg` }] };
  }, needs([turned, count, sweep, index]));
  const still = useAnimatedStyle(() => {
    const share = between(turned.value, 0, 1);
    const by = between((count ? Math.round(share * count) / count : share) * sweep - index * 180, 0, 180) - 180;
    return { transform: [{ rotate: `${-from - by}deg` }] };
  }, needs([turned, count, sweep, index, from]));
  const half: ViewStyle = { position: "absolute", left: 0, top: 0, width: reach, height: 2 * reach, overflow: "hidden", transformOrigin: [reach, reach, 0] };
  return (
    <View style={[half, { transform: [{ rotate: `${from}deg` }] }]}>
      <Animated.View style={[half, cut]}>
        <Animated.View style={[{ position: "absolute", left: 0, top: 0, width: 2 * reach, height: 2 * reach }, still]}>
          <Light thick={place.thick} bands={drawing.bands} reach={reach} />
        </Animated.View>
      </Animated.View>
    </View>
  );
});

/** The last piece that has been lit, in the colour it has there. One for each colour, and all but one are out. */
function Held({ tone, place, drawing: { count, corner, tones }, high }: Drawn & { high: SharedValue<number> }) {
  const { lamp } = paintsOf(useTheme());
  const { x, y, radius, thick, start, sweep } = place;
  const each = sweep / count;
  const half = Math.ceil(((each / 360) * Math.PI * radius) + 2);
  const [out, height] = [radius + thick / 2 + 1, thick + 2];
  const own = useMemo(() => tones.map((every) => every === tone), [tones, tone]);
  const turn = useAnimatedStyle(() => {
    const index = Math.max(0, Math.round(high.value * count) - 1);
    return { opacity: own[index] ? 1 : 0, transform: [{ rotate: `${start + (index + 0.5) * each}deg` }] };
  }, needs([high, count, own, start, each]));
  return (
    <Animated.View style={[{ position: "absolute", left: x - half, top: y - out, width: 2 * half, height, transformOrigin: [half, out, 0] }, turn]}>
      <Svg width={2 * half} height={height} viewBox={`${-half} ${-out} ${2 * half} ${height}`}>
        <Path d={stretch(-0.33 * each, 0.33 * each, radius, thick, corner)} fill={lamp(tone)} />
      </Svg>
    </Animated.View>
  );
}

/** A band of light in its groove. */
const Band = memo(function Band({ place, drawing, tone, turned, high, peak, testID }: Omit<Turning, "shake">) {
  const theme = useTheme();
  const { lead } = paintsOf(theme);
  const { size, x, y, radius, thick, sweep } = place;
  const reach = round(radius + thick / 2 + size * 0.1);
  const wide = round(between(size * 0.009, 1.5, 3));
  const shown = useAnimatedStyle(() => ({ opacity: turned.value <= 0 ? 0 : 1 }), needs([turned]));
  return (
    <>
      <View testID={testID && `${testID}-light`} style={{ position: "absolute", left: x - reach, top: y - reach, width: 2 * reach, height: 2 * reach }}>
        {/* The second begins under the first, so that no hairline shows between them. */}
        {[0, 1].slice(0, sweep > 180 ? 2 : 1).map((index) => <Half key={index} index={index} place={place} drawing={drawing} turned={turned} reach={reach} />)}
      </View>
      {!drawing.count && (
        <Animated.View style={shown}>
          <Arm place={place} at={turned} from={radius - thick / 2 - 1} to={radius + thick / 2 + 1} half={wide} testID={testID && `${testID}-lead`}>
            <Path d={`M${-wide / 2} ${-radius - thick / 2}h${wide}v${thick}h${-wide}Z`} fill={lead(tone)} />
          </Arm>
        </Animated.View>
      )}
      {peak && (drawing.count ? (
        [...new Set(drawing.tones)].map((each) => <Held key={each} tone={each} place={place} drawing={drawing} high={high} />)
      ) : (
        <Arm place={place} at={high} from={radius - thick / 2 - 1} to={radius + thick / 2 + 1} half={3} testID={testID && `${testID}-peak`}>
          <Path d={`M-1 ${-radius - thick / 2}h2v${thick}h-2Z`} fill={theme.colors.ink} />
        </Arm>
      ))}
    </>
  );
});

/** The value in figures. It's the only part that's drawn again while it changes, and not every time. */
function Figure({ ref, first, size, write }: { ref: Ref<(value: number) => void>; first: number; size: number; write: (value: number) => string }) {
  const [now, setNow] = useState(first);
  const [given, setGiven] = useState(first);
  if (given !== first) {
    setGiven(first);
    setNow(first);
  }
  useImperativeHandle(ref, () => setNow, []);
  return <Text aria-hidden tabular weight="semibold" numberOfLines={1} allowFontScaling={false} style={{ fontSize: size, lineHeight: size * 1.1, letterSpacing: -0.03 * size }}>{write(now)}</Text>;
}

const EMPTY: readonly Zone[] = [];

/**
 * A value on a scale, to be read from across the room. The needle has mass: it
 * swings, overshoots a little and rests against a pin at each end. For a value
 * that changes many times a second, give it a shared one, or a ref and call
 * `set`: nothing is drawn again but the needle. To let someone choose a value,
 * use Dial.
 */
export function Gauge({ ref, label, value, min = 0, max = 100, look = "needle", shape = "round", size: asked = 240, ticks, minor, place, zones, peak = false, mass = look === "needle" ? 0.5 : 0, tremble = 0, wake = false, tone = "accent", format, scale, figure = false, onZoneChange, onPeg, style, children, onLayout, testID, ...props }: GaugeProps) {
  const locale = useLocale();
  const still = useStill();
  const say = format ?? ((each: number) => numberFormat(locale, { maximumFractionDigits: 1 }).format(each));
  const write = scale ?? ((each: number) => numberFormat(locale).format(each));
  const lit = look !== "needle";
  const [room, setRoom] = useState(asked);
  const size = Math.max(24, Math.min(asked, room));
  const bigger = useTextScale();
  /* What it's drawn from is often written in place, new each time, so it's told apart by what it says. */
  const zoned = JSON.stringify(zones ?? EMPTY);
  const kept = useMemo<readonly Zone[]>(() => JSON.parse(zoned), [zoned]);
  const written = [min, max].map(write).join(" ");
  const marks = JSON.stringify([ticks, minor, place && placesOf(place, min, max).filter((_, index) => index % 32 === 0)]);
  const foot = figure || Boolean(children);
  const geometry = useMemo(() => plan(size, look, shape, foot, kept.length > 0, between(bigger, 1, 1.5)), [size, look, shape, foot, kept, bigger]);
  // `written` and `marks` stand for the app's own functions, which are new each time.
  const drawing = useMemo(() => draw(geometry, { look, min, max, ticks, minor, place, zones: kept, tone, write }), [geometry, look, min, max, kept, tone, written, marks]);

  const given = isShared(value) ? undefined : value;
  const [first] = useState(() => given ?? min);
  /** What's read aloud: at once when the app draws with it, and no more than once a second when it moves by itself. */
  const [read, setRead] = useState(first);
  const [was, setWas] = useState(given);
  if (was !== given) {
    setWas(given);
    if (given !== undefined) setRead(given);
  }
  const [shake, setShake] = useState(0);
  const shown = useRef<(value: number) => void>(null);
  const show = useSteady((next: number) => shown.current?.(next));
  const cross = useSteady((index: number) => onZoneChange?.(zones?.[index] ?? null));
  const peg = useSteady(onPeg);
  const stays = peak === true ? Number.POSITIVE_INFINITY : Number(peak) / 1000;
  const how = useMemo<How>(() => ({ min, max, places: place ? placesOf(place, min, max) : null, zones: kept, mass, tremble, peak: stays, lit, figure, still }), [min, max, marks, kept, mass, tremble, stays, lit, figure, still]);
  const { turned, high, put, forget } = useNeedle(how, first, wake, { show, read: setRead, cross, peg, shiver: setShake });
  /** For whoever asked for less motion it's there at once, and comes back out of a fade so that it's seen to have changed. */
  const seen = useSharedValue(1);
  const settled = useRef(given);
  useEffect(() => {
    if (given === undefined || settled.current === given) return;
    settled.current = given;
    scheduleOnUI(put, given);
    if (!still) return;
    seen.value = 0.35;
    seen.value = easeTo(1, 200);
  }, [given, put, still, seen]);
  useImperativeHandle(ref, () => ({ set: (next) => scheduleOnUI(put, next), reset: () => scheduleOnUI(forget) }), [put, forget]);
  const fade = useAnimatedStyle(() => ({ opacity: seen.value }), needs([seen]));

  const { height, half, window, edge } = { ...geometry, edge: drawing.edge - drawing.long };
  const longest = Math.max(...[min, max, read].map((each) => widthOf(say(each, false))));
  /** As large as the web's, for as long as the longest it can say has room between the lines. */
  const figures = round(Math.min(size * (lit ? 0.19 : half ? 0.095 : 0.105), ((lit ? 1.7 : 1.1) * edge) / Math.max(1, longest)));
  const unit = round(between(size * 0.052, 11, 16) * between(bigger, 1, 1.35));
  const words = window ? { top: height * 0.5 } : half ? (lit ? { top: size * 0.2, bottom: 0 } : { top: size * 0.578 }) : lit ? { top: 0, height: size } : { top: size * 0.64 };
  /** A name stands under the hub, between the first number and the last. Below both, where it's too long for that, or where the figure has taken it there. */
  const seat = (() => {
    const low = lit || window ? [] : drawing.numbers.filter((each) => each.y > size * 0.1);
    const beside = lit || window ? 1.75 * edge : 2 * Math.min(0.5 * size, ...low.map((each) => Math.abs(each.x) - (widthOf(each.text) * geometry.text) / 2 - 4).filter((each) => each > 0));
    const from = size * 0.14 + (figure ? figures * 1.1 : 0);
    const below = Math.max(from, ...low.map((each) => each.y + geometry.text * 0.6));
    const longest = Math.max(...String(children).split(/\s+/).map(widthOf)) * unit;
    if (!low.length || (longest <= beside && from < below - geometry.text * 0.4)) return { maxWidth: beside };
    return { marginTop: below - from, maxWidth: 2 * Math.sqrt(Math.max(1, (size / 2 - geometry.rim - 4) ** 2 - (below + unit * 1.3) ** 2)) };
  })();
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
      aria-valuetext={say(read, true)}
      onLayout={(event: LayoutChangeEvent) => {
        setRoom(event.nativeEvent.layout.width);
        onLayout?.(event);
      }}
      style={[fixed.box, { width: asked, height }, style]}
    >
      {isShared(value) && <Follow from={value} onMove={put} />}
      <View aria-hidden style={[fixed.drawn, { width: size, height }]}>
        {lit ? <Groove place={geometry} drawing={drawing} tone={tone} /> : <Face place={geometry} drawing={drawing} tone={tone} />}
        {foot && (
          <View style={[fixed.words, words]}>
            {figure && <Figure ref={shown} first={given ?? first} size={figures} write={(each) => say(each, false)} />}
            {typeof children === "string" || typeof children === "number" ? <Text tone="ink3" allowFontScaling={false} style={[fixed.unit, seat, { fontSize: unit, lineHeight: unit * 1.3 }]}>{children}</Text> : children}
          </View>
        )}
        <Animated.View style={[fixed.drawn, { width: size, height }, fade]}>
          {lit ? <Band place={geometry} drawing={drawing} tone={tone} turned={turned} high={high} peak={stays > 0} testID={testID} /> : <Hands place={geometry} drawing={drawing} tone={tone} turned={turned} high={high} peak={stays > 0} shake={shake} testID={testID} />}
        </Animated.View>
        {!lit && <Glass place={geometry} />}
      </View>
    </View>
  );
}

const fixed = StyleSheet.create({
  // Clockwise is more, whichever way the words run.
  box: { maxWidth: "100%", direction: "ltr" },
  drawn: { position: "absolute", left: 0, top: 0, pointerEvents: "none" },
  middle: { alignItems: "center", justifyContent: "center" },
  round: { borderRadius: 999 },
  words: { position: "absolute", left: 0, right: 0, alignItems: "center", justifyContent: "center" },
  unit: { textAlign: "center" },
});

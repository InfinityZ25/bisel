"use client";

import { memo, useEffect, useId, useMemo, useRef, useState } from "react";
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { GestureDetector, useLongPressGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, type CSSAnimationKeyframes } from "react-native-reanimated";
import { Circle, Defs, LinearGradient, Path, RadialGradient, Stop, Svg } from "react-native-svg";

import { icon, useTextScale, type IconType } from "../icons/icon";
import { announce } from "../lib/announce";
import { mix, relight, rgb, toHex, type Paint } from "../lib/color";
import { touch } from "../lib/haptics";
import type { LampTone } from "../lib/metal";
import { needs } from "../lib/needs";
import { Press, type PressProps } from "../lib/press";
import * as say from "../lib/say";
import { easeTo, springTo } from "../lib/spring";
import { useStill, useTheme, useWords } from "../theme/provider";
import type { Theme } from "../theme/theme";

import { Limit } from "./limit";
import { Text } from "./text";

export type PowerButtonProps = Omit<PressProps, "children" | "style" | "tint" | "hover" | "sinks" | "wide" | "felt" | "aria-label"> & {
  /** What it turns on: "Bilge pump". It's read aloud, and stays the same whatever the state. */
  label: string;
  /** Off, on its way, or on. On its way it can't be pressed. */
  state?: "off" | "working" | "on";
  /** The colour of its ring. */
  tone?: LampTone;
  /** Across, in points: from 56 to 240. */
  size?: number;
  /** What's cut in its face, when it isn't the sign for power. */
  icon?: IconType;
  /** Or a word as short as "Start". */
  children?: string;
  style?: StyleProp<ViewStyle>;
};

const Power = icon("M12 3v9M18 6.9a8 8 0 1 1-12 0");
const lamps = { accent: "lampAccent", highlight: "lampHighlight", third: "lampThird", good: "lampGood", warn: "lampWarn", bad: "lampBad" } as const;

/** Every colour it's drawn in, worked out from the theme as the web's stylesheet does. */
type Paints = ReturnType<typeof paint>;
function paint({ colors, scheme }: Theme, tone: LampTone) {
  const day = scheme === "light";
  const own = rgb(colors[lamps[tone]]);
  const white = rgb("#ffffff");
  const lit = (to: (l: number, c: number) => [number, number], of: Paint = own) => toHex(relight(of, to));
  return {
    day,
    tone: toHex(own),
    // Where the light is strongest it's nearly white, and on paper, where nothing's brighter than the page, it's deeper.
    core: day ? lit((_, c) => [0.55, c]) : toHex(mix(own, 0.32, white)),
    // From where the light falls on it to the other side. A drawing blends by red, green and blue, and would be dull half-way, so the steps between are the eye's.
    lit: [0, 0.25, 0.5, 0.75, 1].map((at) => toHex(mix(day ? relight(own, (l, c) => [l - 0.07, c]) : own, at, mix(own, day ? 0.85 : 0.55, white)))),
    sign: day ? lit((_, c) => [0.52, c]) : toHex(own),
    bed: day ? lit((l, c) => [l - 0.04, c], rgb(colors.groove)) : lit((l, c) => [Math.max(0, l - 0.07), c], rgb(colors.well)),
    ink: day ? "#1b1a18" : "#000000",
    metalHigh: colors.metalHigh,
    metal: colors.metal,
    metalLow: colors.metalLow,
    metalFace: colors.metalFace,
    ink2: colors.ink2,
  };
}

/* The numbers of the web's own drawing, as parts of how wide it is. */
const LINE = 0.052;
const RING = 0.5 - 0.028 - LINE / 2;
const CAP = 0.5 - 0.115;
const FACE = CAP - 0.042;
/** How far the light it throws would reach. It's all but gone long before that. */
const GLOW = 0.36;
/** How far round it the canvas goes, for that and for the shadow of the cap. */
const ROOM = 0.16;

const DEGREE = Math.PI / 180;
/** Where an angle is on a circle. 0 is up, and it goes round as a clock does. */
const at = (centre: number, radius: number, angle: number) => [centre + radius * Math.sin(angle * DEGREE), centre - radius * Math.cos(angle * DEGREE)] as const;
const xy = (centre: number, radius: number, angle: number) => at(centre, radius, angle).map((each) => each.toFixed(2)).join(" ");
const stretch = (centre: number, radius: number, from: number, to: number) => `M${xy(centre, radius, from)}A${radius.toFixed(2)} ${radius.toFixed(2)} 0 ${to - from > 180 ? 1 : 0} 1 ${xy(centre, radius, to)}`;
const wedge = (centre: number, radius: number, angle: number, half: number) => `M${centre} ${centre}L${xy(centre, radius, angle - half)}A${radius.toFixed(2)} ${radius.toFixed(2)} 0 0 1 ${xy(centre, radius, angle + half)}Z`;

type StopAt = [at: number, color: string, opacity: number];
/** A phone drops what a colour says about being seen through, so that's said beside it. */
const stops = (list: StopAt[]) => list.map(([offset, color, opacity], index) => <Stop key={index} offset={Number(offset.toFixed(4))} stopColor={color} stopOpacity={Number(opacity.toFixed(3))} />);
/** The way the light falls, over a circle: from the side of the sun to the other. */
const ray = (centre: number, radius: number, sun: number) => {
  const angle = 40 * sun;
  const half = radius * (Math.abs(Math.sin(angle * DEGREE)) + Math.cos(angle * DEGREE));
  const [[x1, y1], [x2, y2]] = [at(centre, half, angle), at(centre, half, angle + 180)];
  return { x1, y1, x2, y2, gradientUnits: "userSpaceOnUse" as const };
};
/** The edge of a blurred circle, as far as it's blurred to either side. */
const blurred = (radius: number, blur: number, color: string, opacity: number): StopAt[] => [[(radius - blur) / (radius + blur), color, opacity], [(radius - blur / 2) / (radius + blur), color, opacity * 0.84], [radius / (radius + blur), color, opacity * 0.5], [(radius + blur / 2) / (radius + blur), color, opacity * 0.16], [1, color, 0]];

type Drawn = { size: number; paints: Paints; sun: number };
/** An id of its own for each gradient: in a browser every drawing on the page shares them. */
const useIds = () => {
  const own = useId().replace(/\W/g, "");
  return (name: string) => ({ id: `${own}${name}`, url: `url(#${own}${name})` });
};

/** What it's set in: a hole in the page, and in it a ring of glass that's out. It never changes, so it's drawn once. */
const Bed = memo(function Bed({ size, paints: { day, bed, ink }, sun }: Drawn) {
  const id = useIds();
  const [centre, radius] = [size / 2 + 2, size / 2];
  const [shade, glass] = [id("shade"), id("glass")];
  return (
    <Svg width={size + 4} height={size + 4} style={fixed.bed}>
      <Defs>
        {/* What the upper lip throws in. */}
        <RadialGradient id={shade.id} cx={centre - sun * size * 0.02} cy={centre + size * 0.02} r={radius + size * 0.02} gradientUnits="userSpaceOnUse">
          {stops([[(0.5 - 0.035) / 0.52, ink, 0], [(0.5 - 0.015) / 0.52, ink, day ? 0.04 : 0.12], [0.5 / 0.52, ink, day ? 0.125 : 0.35], [1, ink, day ? 0.23 : 0.66]])}
        </RadialGradient>
        <LinearGradient id={glass.id} {...ray(centre, size * (RING + LINE / 2), sun)}>{stops([[0, "#ffffff", day ? 0.22 : 0.05], [1, "#ffffff", day ? 0.6 : 0.13]])}</LinearGradient>
      </Defs>
      <Circle cx={centre - sun} cy={centre + 1} r={radius} fill="#ffffff" fillOpacity={day ? 0.9 : 0.12} />
      <Circle cx={centre} cy={centre} r={radius} fill={bed} />
      <Circle cx={centre} cy={centre} r={radius} fill={shade.url} />
      <Circle cx={centre} cy={centre} r={radius - 0.5} fill="none" stroke={ink} strokeOpacity={day ? 0.16 : 0.7} strokeWidth={1} />
      <Circle cx={centre} cy={centre} r={size * RING} fill="none" stroke={glass.url} strokeWidth={size * LINE} />
    </Svg>
  );
});

/** The part of the ring that's nearest the hand. It's drawn at the top and turned to where the hand is. */
const Wake = memo(function Wake({ size, paints: { tone, core } }: Drawn) {
  const id = useIds();
  const light = id("wake");
  const [centre, radius] = [size / 2, size * RING];
  // How far 15 degrees are from the middle of it, where 75 are the end.
  const near = Math.sin(7.5 * DEGREE) / Math.sin(37.5 * DEGREE);
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={light.id} cx={centre} cy={centre - radius} r={2 * radius * Math.sin(37.5 * DEGREE)} gradientUnits="userSpaceOnUse">{stops([[0, core, 1], [near, tone, 1], [1, tone, 0]])}</RadialGradient>
      </Defs>
      <Path d={stretch(centre, radius, -76, 76)} fill="none" stroke={light.url} strokeWidth={size * LINE} />
    </Svg>
  );
});

/**
 * A light with a tail, for as long as there's something to wait for. A phone has
 * no gradient that goes round, so it's four pieces of the ring, each with one
 * that goes along it. The head is in the middle of a piece, where that's as good
 * as going round.
 */
const Run = memo(function Run({ size, paints: { tone, core } }: Drawn) {
  const id = useIds();
  const [centre, radius] = [size / 2, size * RING];
  const [oneTone, oneCore] = [rgb(tone), rgb(core)];
  const seen = (angle: number): [string, number] => (angle < 309.6 ? [tone, Math.max(0, (angle - 90) / 219.6)] : angle < 354.6 ? [toHex(mix(oneCore, (angle - 309.6) / 45, oneTone)), 1] : [core, Math.max(0, (360 - angle) / 5.4)]);
  const pieces = [45, 135, 225, 315];
  // A tenth of a point further than where the next begins, or their soft edges would show as a line between them.
  const hair = 6 / radius;
  return (
    <Svg width={size} height={size}>
      <Defs>
        {pieces.map((from) => {
          const [[x1, y1], [x2, y2]] = [at(centre, radius, from), at(centre, radius, from + 90)];
          const along = [0, 15, 30, 39.6, 45, 60, 75, 84.6, 90].map((step): StopAt => [(Math.sin((step - 45) * DEGREE) / Math.SQRT1_2 + 1) / 2, ...seen(from + step)]);
          return <LinearGradient key={from} id={id(`run${from}`).id} x1={x1} y1={y1} x2={x2} y2={y2} gradientUnits="userSpaceOnUse">{stops(along)}</LinearGradient>;
        })}
      </Defs>
      {pieces.map((from) => <Path key={from} d={stretch(centre, radius, Math.max(88, from), Math.min(362, from + 90 + hair))} fill="none" stroke={id(`run${from}`).url} strokeWidth={size * LINE} />)}
    </Svg>
  );
});

/** On: the whole ring, and what it throws on what's round it. In rings of light and not in a shadow, which costs a phone more and can't be faded. */
const Lit = memo(function Lit({ size, paints: { tone, lit }, sun, glow }: Drawn & { glow: boolean }) {
  const id = useIds();
  const [light, thrown] = [id("lit"), id("thrown")];
  const wide = size * (1 + 2 * ROOM);
  const centre = wide / 2;
  const reach = size * (0.472 + GLOW);
  return (
    <Svg width={wide} height={wide} style={{ position: "absolute", left: -size * ROOM, top: -size * ROOM }}>
      <Defs>
        <LinearGradient id={light.id} {...ray(centre, size * (RING + LINE / 2), sun)}>{stops(lit.map((color, index) => [index / 4, color, 1]))}</LinearGradient>
        <RadialGradient id={thrown.id} cx={centre} cy={centre} r={reach} gradientUnits="userSpaceOnUse">{stops([[0.55, tone, 0], [0.56, tone, 0.41], [0.6, tone, 0.22], [0.65, tone, 0.09], [0.7, tone, 0.028], [0.76, tone, 0]])}</RadialGradient>
      </Defs>
      <Circle cx={centre} cy={centre} r={size * RING} fill="none" stroke={light.url} strokeWidth={size * LINE} />
      {glow && <Circle cx={centre} cy={centre} r={reach * 0.76} fill={thrown.url} />}
    </Svg>
  );
});

/** What the cap throws. By itself, because it goes as the cap is pushed down on it. */
const Thrown = memo(function Thrown({ size, paints: { day, ink }, sun }: Drawn) {
  const id = useIds();
  const [close, far] = [id("close"), id("far")];
  const wide = size * (1 + 2 * ROOM);
  const centre = wide / 2;
  const shadow = (fall: number, spread: number, blur: number) => ({ cx: centre - sun * size * fall, cy: centre + size * fall, r: size * (CAP + spread + blur) });
  const [near, long] = [shadow(0.025, 0, 0.035), shadow(0.08, -0.015, 0.11)];
  return (
    <Svg width={wide} height={wide} style={{ position: "absolute", left: -size * ROOM, top: -size * ROOM }}>
      <Defs>
        <RadialGradient id={close.id} {...near} gradientUnits="userSpaceOnUse">{stops(blurred(CAP, 0.035, ink, day ? 0.3 : 0.7))}</RadialGradient>
        <RadialGradient id={far.id} {...long} gradientUnits="userSpaceOnUse">{stops(blurred(CAP - 0.015, 0.11, ink, day ? 0.3 : 0.75))}</RadialGradient>
      </Defs>
      <Circle {...long} fill={far.url} />
      <Circle {...near} fill={close.url} />
    </Svg>
  );
});

/** Turned on a lathe: a rim that slopes away, and a face that's a little hollow. */
const Cap = memo(function Cap({ size, paints: { day, ink, metalHigh, metal, metalLow, metalFace }, sun }: Drawn) {
  const id = useIds();
  const [rim, face] = [id("rim"), id("face")];
  const [centre, line, hair] = [size / 2, Math.max(1, size * 0.007), Math.max(0.5, size * 0.004)];
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={rim.id} {...ray(centre, size * CAP, sun)}>{stops([[0, metalHigh, 1], [0.5, metal, 1], [1, metalLow, 1]])}</LinearGradient>
        <LinearGradient id={face.id} {...ray(centre, size * FACE, sun)}>{stops([[0, metal, 1], [0.7, metalFace, 1], [1, metalHigh, 1]])}</LinearGradient>
      </Defs>
      <Circle cx={centre} cy={centre} r={size * CAP + line / 2} fill="none" stroke={ink} strokeOpacity={day ? 0.24 : 0.7} strokeWidth={line} />
      <Circle cx={centre} cy={centre} r={size * CAP} fill={rim.url} />
      <Circle cx={centre} cy={centre} r={size * FACE + hair / 2} fill="none" stroke={ink} strokeOpacity={day ? 0.12 : 0.45} strokeWidth={hair} />
      <Circle cx={centre} cy={centre} r={size * FACE} fill={face.url} />
    </Svg>
  );
});

/** A glint is so many wedges one on top of the other, each narrower than the last: there's no gradient that goes round. */
const glints = (angles: number[], half: number, peak: number, color: string, centre: number, radius: number, count = 9) => {
  /** What they have to add up to, for the slope to be an even one. */
  const share = (step: number) => (step < 0 ? 0 : ((step + 0.5) / count) * peak);
  return Array.from({ length: count }, (_, step) => (
    <Path key={`${angles[0]}-${step}`} d={angles.map((angle) => wedge(centre, radius, angle, half * (1 - step / count))).join("")} fill={color} fillOpacity={Number(((share(step) - share(step - 1)) / (1 - share(step - 1))).toFixed(4))} />
  ));
};

/** The marks of the tool, and the glint in them. It turns to wherever the light is. */
const Glint = memo(function Glint({ size, paints: { day, ink } }: Drawn) {
  const [centre, radius] = [size * FACE, size * FACE];
  const grooves = Array.from({ length: Math.floor((radius - 1.5) / 3) + 1 }, (_, index) => 2 + 3 * index);
  return (
    <Svg width={2 * radius} height={2 * radius}>
      {glints([90, 270], 28, day ? 0.13 : 0.3, ink, centre, radius)}
      {glints([180], 30, day ? 0.85 : 0.22, "#ffffff", centre, radius)}
      {glints([0], 34, day ? 1 : 0.42, "#ffffff", centre, radius, 16)}
      <Path d={grooves.map((each) => `M${centre} ${centre - each}a${each} ${each} 0 1 1 -0.01 0Z`).join("")} fill="none" stroke={day ? ink : "#ffffff"} strokeOpacity={day ? 0.045 : 0.035} strokeWidth={1} />
    </Svg>
  );
});

const turn: CSSAnimationKeyframes = { from: { transform: [{ rotate: "0deg" }] }, to: { transform: [{ rotate: "360deg" }] } };
const breathe: CSSAnimationKeyframes = { from: { opacity: 1 }, to: { opacity: 0.45 } };
const round = { animationName: turn, animationDuration: 1300, animationTimingFunction: "linear", animationIterationCount: "infinite" } as const;
const breathes = { animationName: breathe, animationDuration: 1000, animationTimingFunction: "ease-in-out", animationDirection: "alternate", animationIterationCount: "infinite" } as const;

const powerButtonWords = { loading: say.loading };

/**
 * The one big thing on a screen. A cap turned on a lathe, in a ring that wakes
 * under the finger, runs round from there while it's working and holds steady
 * when it's on. One to a screen, for what the screen is for.
 */
export function PowerButton({ label, state = "off", tone = "accent", size: asked = 128, icon: Icon = Power, disabled = false, onPress, style, children, ...props }: PowerButtonProps) {
  const t = useWords(powerButtonWords);
  const theme = useTheme();
  const { motion } = theme;
  const still = useStill();
  const size = Math.min(240, Math.max(56, asked));
  const sun = theme.from.sun ?? 0;
  const paints = useMemo(() => paint(theme, tone), [theme, tone]);
  const drawn: Drawn = { size, paints, sun };
  const working = state === "working";
  const on = state === "on";
  const dead = disabled || working;

  /** Where the hand is, or was last: the ring lights up there, and sets off from there. */
  const hand = useSharedValue(0);
  /** Where the glint is. With no hand on it, it's the sun's again. */
  const glint = useSharedValue(0);
  const near = useSharedValue(0);
  const down = useSharedValue(0);
  const lit = useSharedValue(on ? 1 : 0);
  const runs = useSharedValue(working ? 1 : 0);

  useEffect(() => {
    lit.value = easeTo(on ? 1 : 0, 400);
    runs.value = easeTo(working ? 1 : 0, working ? 200 : 400);
  }, [on, working, lit, runs]);
  // The light goes on running for as long as it takes to fade.
  const [running, setRunning] = useState(working);
  if (working && !running) setRunning(true);
  useEffect(() => {
    if (working || !running) return;
    const timer = setTimeout(() => setRunning(false), 420);
    return () => clearTimeout(timer);
  }, [working, running]);

  // What it was asked for arrives like a relay: felt by the hand that asked, and by nobody else.
  const wanted = useRef(false);
  const before = useRef(state);
  useEffect(() => {
    if (before.current === state) return;
    if (working) announce(t.loading);
    else {
      if (on && before.current === "working" && wanted.current) touch("thud");
      wanted.current = false;
    }
    before.current = state;
  }, [state, working, on, t]);

  const gesture = useLongPressGesture(
    useMemo(() => {
      const wakes = state === "off";
      const face = (x: number, y: number, first: boolean) => {
        "worklet";
        const [across, up] = [x - size / 2, size / 2 - y];
        // Right over the middle there's no way it comes from, and it stays as it was.
        if (Math.hypot(across, up) < size * 0.06) return;
        const angle = (Math.atan2(across, up) * 180) / Math.PI;
        // The short way round, from wherever it is.
        const along = (from: number) => from + ((((angle - from) % 360) + 540) % 360) - 180;
        hand.value = along(hand.value);
        if (!still) glint.value = first ? springTo(along(glint.value), { ...motion.springs.quick, precision: 0.2, still: false }) : along(glint.value);
      };
      return {
        testID: props.testID,
        enabled: !dead,
        // It's only here to say where the finger is. The press is the system's to hear.
        minDuration: 600_000,
        maxDistance: 10_000,
        onBegin: ({ x, y }: { x: number; y: number }) => {
          "worklet";
          face(x, y, true);
          down.value = easeTo(1, 70);
          if (wakes) near.value = easeTo(1, 120);
        },
        onTouchesMove: ({ allTouches: [finger] }: { allTouches: { x: number; y: number }[] }) => {
          "worklet";
          if (finger && down.value > 0) face(finger.x, finger.y, false);
        },
        onFinalize: () => {
          "worklet";
          down.value = springTo(0, { ...motion.springs.quick, precision: 0.002, still: false });
          near.value = easeTo(0, 400);
          glint.value = springTo(Math.round(glint.value / 360) * 360, { ...motion.springs.slow, precision: 0.2, still });
        },
      };
    }, [props.testID, dead, state, size, still, motion, hand, glint, near, down]),
  );

  const wake = useAnimatedStyle(() => ({ opacity: near.value, transform: [{ rotate: `${hand.value}deg` }] }), needs([near, hand]));
  const ring = useAnimatedStyle(() => ({ opacity: runs.value, transform: [{ rotate: `${hand.value}deg` }] }), needs([runs, hand]));
  const light = useAnimatedStyle(() => ({ opacity: lit.value }), needs([lit]));
  const plain = useAnimatedStyle(() => ({ opacity: 1 - lit.value }), needs([lit]));
  const cap = useAnimatedStyle(() => ({ transform: [{ scale: still ? 1 : 1 - 0.045 * down.value }] }), needs([still, down]));
  const shadow = useAnimatedStyle(() => ({ opacity: 1 - 0.75 * Math.min(1, Math.max(0, down.value)) }), needs([down]));
  const facing = useAnimatedStyle(() => ({ transform: [{ rotate: `${glint.value}deg` }] }), needs([glint]));

  // It grows with everyone's letters for as long as it stays on the face: a letter is a little over half as wide as it's tall.
  const letters = Math.min(size * 0.13 * Math.min(useTextScale(), 1.4), (size * 0.6) / (0.56 * (children?.length ?? 1)));
  const sign = (color: string) =>
    children === undefined ? (
      <Icon size={size * 0.3055} color={color} strokeWidth={2} />
    ) : (
      <Text weight="semibold" allowFontScaling={false} numberOfLines={1} style={{ color, fontSize: letters, lineHeight: letters * 1.3 }}>
        {children}
      </Text>
    );
  const around = { width: size, height: size };
  const middle = [StyleSheet.absoluteFill, fixed.middle, { paddingHorizontal: size * (0.5 - FACE) }];
  return (
    <GestureDetector gesture={gesture}>
      <Press
        {...props}
        role="switch"
        aria-label={label}
        aria-checked={on}
        aria-busy={working || undefined}
        disabled={dead}
        sinks={false}
        onPress={(event) => {
          touch("press");
          wanted.current = true;
          onPress?.(event);
        }}
        style={[around, fixed.button, disabled && fixed.off, style]}
      >
        <View aria-hidden style={[StyleSheet.absoluteFill, fixed.still]}>
          <Bed {...drawn} />
          <Animated.View testID={props.testID && `${props.testID}-wake`} style={[StyleSheet.absoluteFill, wake]}><Wake {...drawn} /></Animated.View>
          <Animated.View testID={props.testID && `${props.testID}-run`} style={[StyleSheet.absoluteFill, ring]}>
            {running && (still ? <Animated.View style={[around, breathes]}><Lit {...drawn} glow={false} /></Animated.View> : <Animated.View style={[around, round]}><Run {...drawn} /></Animated.View>)}
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, light]}><Lit {...drawn} glow /></Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, cap]}>
            <Animated.View style={[StyleSheet.absoluteFill, shadow]}><Thrown {...drawn} /></Animated.View>
            <Cap {...drawn} />
            <Animated.View style={[{ position: "absolute", left: size * (0.5 - FACE), top: size * (0.5 - FACE), width: 2 * size * FACE, height: 2 * size * FACE }, facing]}><Glint {...drawn} /></Animated.View>
            <Limit to={1}>
              {/* Cut in: the far side of the cut catches the light. */}
              <View style={[middle, { opacity: paints.day ? 0.9 : 0.12, transform: [{ translateX: -sun }, { translateY: 1 }] }]}>{sign("#ffffff")}</View>
              <Animated.View style={[middle, plain]}>{sign(paints.ink2)}</Animated.View>
              <Animated.View style={[middle, light]}>{sign(paints.sign)}</Animated.View>
            </Limit>
          </Animated.View>
        </View>
      </Press>
    </GestureDetector>
  );
}

const fixed = StyleSheet.create({
  button: { borderRadius: 999, alignSelf: "center" },
  still: { pointerEvents: "none", direction: "ltr" },
  bed: { position: "absolute", left: -2, top: -2 },
  middle: { alignItems: "center", justifyContent: "center" },
  off: { opacity: 0.5 },
});

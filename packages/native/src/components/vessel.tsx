"use client";

import { Children, cloneElement, isValidElement, memo, useCallback, useEffect, useId, useImperativeHandle, useMemo, useRef, useState, type ReactElement, type ReactNode, type Ref } from "react";
import { AppState, Platform, StyleSheet, useWindowDimensions, View, type LayoutChangeEvent, type StyleProp, type ViewProps, type ViewStyle } from "react-native";
import { GestureDetector, useLongPressGesture } from "react-native-gesture-handler";
import Animated, { measure, SensorType, useAnimatedProps, useAnimatedReaction, useAnimatedRef, useAnimatedSensor, useAnimatedStyle, useSharedValue, type SharedValue } from "react-native-reanimated";
import { ClipPath, Defs, G, LinearGradient, Path, RadialGradient, Rect, Svg } from "react-native-svg";
import { scheduleOnUI } from "react-native-worklets";

import { mix, oklch, rgb, toHex, type Paint } from "../lib/color";
import { along, outline, Shades, stops } from "../lib/glass";
import { pull, useInstrument, type Moving } from "../lib/instruments";
import { black, blend, layersOf, metalOf, sheet, soot, type LampTone } from "../lib/metal";
import { needs, needsOnWeb } from "../lib/needs";
import { numberFormat } from "../lib/numbers";
import { between } from "../lib/physics";
import { easeTo } from "../lib/spring";
import { numbersOf } from "../theme/look";
import { BiselProvider, useDirection, useForward, useLocale, useStill, useTheme } from "../theme/provider";
import type { Theme } from "../theme/theme";

import { Text, type TextTone } from "./text";
import { Ticker } from "./ticker";

export type VesselHandle = {
  /** Hits it, so what's in it slops about. Which side it's hit from, -1 or 1, and how hard, from 0 to 1. */
  knock: (from?: -1 | 1, strength?: number) => void;
};

export type VesselProps = Omit<ViewProps, "children" | "style" | "role"> & {
  /** What's in it, for a screen reader: "Oil", "Uploading the drawings". */
  label: string;
  /** How much there is. */
  value: number;
  max?: number;
  /** A round flask, a bar that lies down or stands up as its own proportions say, or the outline of anything, as a path in points: "M72 2C84 30…Z", with or without CSS's path() round it. */
  shape?: "round" | "bar" | (string & {});
  /** What it's full of. Or a colour of its own, as hex. */
  tone?: LampTone | (string & {});
  /** Whether what's in it stays level as the phone is tilted. One that lies down only slops. */
  tilts?: boolean;
  /** A figure or a few words over it. They turn light where the liquid covers them, so they're drawn twice: nothing to press. */
  children?: ReactNode;
  /** Lets the app knock it: something landed beside it, the phone was shaken. */
  ref?: Ref<VesselHandle>;
  style?: StyleProp<ViewStyle>;
};

/*
 * The web's vessel is a string of 36 places, each pulling at the next. What such
 * a string does is so many waves on top of each other, each by itself a weight on
 * a spring, and after the seventh nobody sees them. So this is seven weights, with
 * the web's own pull and drag, and the surface is drawn from what they add up to.
 */
const COUNT = 36;
const WAVES = 7;
/** How many places of the surface are drawn, closer together at its ends, where it climbs the glass. */
const PLACES = 21;
const PLACE = Array.from({ length: PLACES }, (_, index) => (1 - Math.cos((Math.PI * index) / (PLACES - 1))) / 2);
/** How much of its height a wave can take. */
const MOST = 0.22;
/** How long it takes to slop from one side to the other and back, in seconds, by how wide it is. */
const swing = (across: number) => {
  "worklet";
  return Math.min(1.15, 0.5 + across / 340);
};
/** How far the phone has to turn for it to be worth moving, and the steepest it ever stands: a sine, and a slope. */
const [TURNED, STEEP] = [0.012, 0.84];
const BUBBLES = 5;

type Bubble = { x: number; y: number; size: number; speed: number; phase: number };
/** What it's in, upright: one that lies down is turned on its side as it's drawn. */
type Glass = { across: number; up: number; lying: boolean; round: boolean; share: number; still: boolean; /** Whether it's drawn on a strip of its own that goes up and down with it. */ strip: boolean };
type State = { level: Moving; height: number[]; speed: number[]; bubbles: Bubble[]; due: number; lean: number };
/** What's on screen of it. */
type Drawn = { /** Where the strip is, and where the liquid begins. */ top: number; crest: number; /** Its far edge, its near one, and the light along that. On a strip they're closed above, or it's the liquid itself, down to the bottom. */ far: string; near: string; shine: string; /** The surface where the words are: how high, and how far it leans. */ middle: number; lean: number; bubbles: readonly Bubble[] };

const tenth = (value: number) => {
  "worklet";
  return Math.round(value * 10) / 10;
};
/** How far above its surface a strip begins, for the highest wave there can be, and how tall it is. */
const roomOf = ({ across, up }: Pick<Glass, "across" | "up">) => {
  "worklet";
  const [over, under] = [Math.ceil(up * MOST + 14), Math.ceil(up * MOST + 8)];
  return { over, tall: over + under, across };
};

/** The surface, from how much there is and how it stands. Everything's the web's: the bow of a surface seen from a little above, and how it climbs where it touches the glass. */
function trace(glass: Glass, { level: { at: level }, height, bubbles }: Pick<State, "level" | "height" | "bubbles">): Drawn {
  "worklet";
  const { across, up, round, strip } = glass;
  const { over } = roomOf(glass);
  // Full, the surface is out of sight above the glass. Until then there's room over it to be seen, however little is missing.
  const full = Math.max(0, (level - 0.99) / 0.01);
  let deep = level * up + 6 * full - 3 * (1 - level) * (level < 0.02 ? 1 : 0);
  if (level <= 0.001) deep = -16;
  // Where the surface meets the glass: the whole width, or the chord of a circle.
  const half = round ? Math.sqrt(Math.max(0, (up / 2) ** 2 - (deep - up / 2) ** 2)) : across / 2;
  const thick = Math.min(9, half * 0.16) * between((up - deep) / 12, 0, 1);
  if (!full && level > 0.001) deep = Math.min(deep, up - 2 - thick * 0.65);
  const calm = between(Math.min(deep / 14, (up - deep + 8) / 14), 0, 1);
  const climb = Math.min(4.5, across * 0.09) * between(deep / 10, 0, 1);
  const top = strip ? up - deep - over : 0;
  const zero = up - deep - top;
  const most = up * MOST;
  /** The waves at this place, and what they are at the same one from the other side. */
  const wave = (place: number) => {
    const angle = Math.PI * place;
    const twice = 2 * Math.cos(angle);
    let [before, now, even, odd] = [1, twice / 2, 0, 0];
    for (let index = 0; index < WAVES; index++) {
      if (index % 2) even += height[index]! * now;
      else odd += height[index]! * now;
      [before, now] = [now, twice * now - before];
    }
    return [between(even + odd, -most, most), between(even - odd, -most, most)] as const;
  };
  const front: number[] = [];
  const back: number[] = [];
  const xs: number[] = [];
  for (let index = 0; index < PLACES; index++) {
    const x = across / 2 - half + 2 * half * PLACE[index]!;
    const [own, other] = wave(across ? x / across : 0);
    const edge = 2 * half * Math.min(PLACE[index]!, 1 - PLACE[index]!);
    const lift = climb * Math.exp(-edge / 5);
    const bow = thick * Math.sqrt(Math.max(0, 1 - (1 - Math.min(1, edge / (half || 1))) ** 2));
    xs.push(tenth(x));
    front.push(tenth(zero - own * calm - lift + bow * 0.35));
    back.push(tenth(zero - own * calm * 0.45 + other * calm * 0.2 - lift - bow * 0.65));
  }
  // Beyond the glass it goes on as it is there.
  const line = (ys: readonly number[]) => {
    let path = `M-3 ${ys[0]}L${xs[0]} ${ys[0]}`;
    for (let index = 1; index < PLACES - 1; index++) path += `Q${xs[index]} ${ys[index]} ${tenth((xs[index]! + xs[index + 1]!) / 2)} ${tenth((ys[index]! + ys[index + 1]!) / 2)}`;
    return `${path}L${xs[PLACES - 1]} ${ys[PLACES - 1]}L${tenth(across + 3)} ${ys[PLACES - 1]}`;
  };
  const shine = line(front);
  // The air goes past the end of the strip, and what's under it stops short of that, or it would show through as a line.
  const [left, right] = [wave(0.35)[0] * calm * 0.45, wave(0.65)[0] * calm * 0.45];
  return { top, crest: Math.floor(top + Math.min(...back)) - 1, far: `${line(back)}V${strip ? -4 : up + 4}H-3Z`, near: `${shine}V${strip ? 3 : up + 4}H-3Z`, shine, middle: up - deep - (left + right) / 2 - thick * 0.6, lean: Math.atan2(left - right, across * 0.3), bubbles: bubbles.map((each) => ({ ...each })) };
}

/** Pushes the surface at one place. A bump is so much of each wave. */
function stir(speed: number[], place: number, power: number, spread = 3) {
  "worklet";
  const middle = place * (COUNT - 1) + 0.5;
  for (let index = 0; index < WAVES; index++) {
    const wave = (Math.PI * (index + 1)) / COUNT;
    speed[index]! += ((2 * power * spread * Math.sqrt(Math.PI)) / COUNT) * Math.exp(-((wave * spread) ** 2) / 4) * Math.cos(wave * middle);
  }
}

function bubble(glass: Glass, { level, bubbles }: State, many: number) {
  "worklet";
  const { across, up } = glass;
  if (level.at < 0.12 || across < 24) return;
  for (let each = 0; each < many && bubbles.length < BUBBLES; each++) bubbles.push({ x: across * (0.25 + Math.random() * 0.5), y: up * level.at * Math.random() * 0.45, size: 1.2 + Math.random() * Math.min(3, across * 0.02), speed: 34 + Math.random() * 46, phase: Math.random() * 6 });
}

/** Everything that moves in it, on the thread that draws. It's worked out for as long as it's restless, and then not at all. */
function useLiquid(glass: Glass, isSeen: () => boolean) {
  const asked = useSharedValue(glass);
  const state = useSharedValue<State | null>(null);
  const [first] = useState(() => trace(glass, { level: { at: glass.share, speed: 0 }, height: Array.from({ length: WAVES }, () => 0), bubbles: [] }));
  const drawn = useSharedValue(first);
  const it = useCallback(() => {
    "worklet";
    state.value ??= { level: { at: asked.value.share, speed: 0 }, height: Array.from({ length: WAVES }, () => 0), speed: Array.from({ length: WAVES }, () => 0), bubbles: [], due: 0, lean: 0 };
    return state.value;
  }, [state, asked]);
  const step = useCallback(
    (seconds: number) => {
      "worklet";
      const now = asked.value;
      const { across, up, share, lying } = now;
      const liquid = it();
      const { level, height, speed } = liquid;
      if (!across) return false;
      const before = level.at;
      pull(level, share, seconds, 0.95);
      if (Math.abs(level.at - share) < 0.0004 && Math.abs(level.speed) < 0.004) Object.assign(level, { at: share, speed: 0 });
      // What's poured in lands in the middle, and what's let out draws it down.
      const poured = (level.at - before) * up;
      if (Math.abs(poured) > 0.05) stir(speed, 0.42 + Math.random() * 0.16, poured * 9 * (Math.random() - 0.25), 2.5);
      liquid.due += Math.max(0, poured) * 0.05;
      if (liquid.due > 1) {
        liquid.due = 0;
        bubble(now, liquid, 1);
      }
      const tight = ((2 * (COUNT - 1)) / swing(across)) ** 2;
      /** How high one side stands over the middle for it to be level in the room, and not in the hand. */
      const slope = lying ? 0 : between(liquid.lean / Math.sqrt(1 - liquid.lean ** 2), -Math.min(STEEP, (2 * MOST * up) / across), Math.min(STEEP, (2 * MOST * up) / across));
      let restless = 0;
      for (let left = Math.min(seconds, 0.05); left > 0; left -= 1 / 240) {
        const time = Math.min(left, 1 / 240);
        restless = 0;
        for (let index = 0; index < WAVES; index++) {
          const wave = index + 1;
          const bend = 2 - 2 * Math.cos((Math.PI * wave) / COUNT);
          // A straight line is every other wave, each so much smaller than the last.
          const rest = index % 2 ? 0 : (-slope * across * 4) / (Math.PI * wave) ** 2;
          speed[index]! += (-(height[index]! - rest) * (bend * tight + 6) - speed[index]! * (26 * bend + 1.7)) * time;
          height[index]! += speed[index]! * time;
          restless = Math.max(restless, Math.abs(height[index]! - rest), Math.abs(speed[index]!) / 14);
        }
      }
      liquid.bubbles = liquid.bubbles.filter((each) => {
        each.phase += seconds * 5;
        each.y += each.speed * seconds;
        each.x += Math.sin(each.phase) * 9 * seconds;
        if (each.y < level.at * up - each.size) return true;
        stir(speed, each.x / across, 16, 1.5);
        return false;
      });
      const calm = restless < 0.22 && level.at === share && !liquid.bubbles.length;
      if (calm)
        for (let index = 0; index < WAVES; index++) {
          height[index] = index % 2 ? 0 : (-slope * across * 4) / (Math.PI * (index + 1)) ** 2;
          speed[index] = 0;
        }
      drawn.value = trace(now, liquid);
      return !calm;
    },
    [asked, it, drawn],
  );
  const go = useInstrument(step);

  /** All of it leans away from the side it was hit on, and where it was touched it's pushed down. */
  const knock = useCallback(
    (from: number, strength: number, place: number | null) => {
      "worklet";
      const { across, still } = asked.value;
      if (still) return;
      const liquid = it();
      // A second wave half as long rides on the first, or it would only be a seesaw.
      const push = strength * Math.min(420, 60 + across * 3);
      liquid.speed[0]! -= push * from;
      liquid.speed[1]! -= push * 0.45;
      if (place !== null) stir(liquid.speed, place, -Math.min(420, 75 + across * 2.5) * strength, 2.5);
      bubble(asked.value, liquid, Math.round(strength * 4));
      go();
    },
    [asked, it, go],
  );
  /** A finger that's drawn across the glass takes some of it along. */
  const drag = useCallback(
    (by: number) => {
      "worklet";
      if (asked.value.still) return;
      it().speed[0]! -= between(by, -24, 24) * 2.2;
      go();
    },
    [asked, it, go],
  );
  /** Which way is down, as how far it is to the side: 1 is the right edge. */
  const tilt = useCallback(
    (lean: number) => {
      "worklet";
      const { still, lying } = asked.value;
      const liquid = it();
      const by = lean - liquid.lean;
      // Scrolled out of sight it needn't follow. It catches up as it comes back.
      if (still || Math.abs(by) < TURNED || !isSeen()) return;
      liquid.lean = between(lean, -0.98, 0.98);
      // On its side it's more a measure than a liquid: it slops, and stands straight again.
      if (lying) liquid.speed[0]! -= between(by, -0.5, 0.5) * 200;
      go();
    },
    [asked, it, go, isSeen],
  );
  /** What it's in, or how much of it there is, has changed. */
  const settle = useCallback(
    (next: Glass) => {
      "worklet";
      const { share, across, up } = asked.value;
      asked.value = next;
      const liquid = it();
      const resized = across !== next.across || up !== next.up;
      if (next.still || !across) {
        Object.assign(liquid, { level: { at: next.share, speed: 0 }, bubbles: [], lean: 0 });
        for (let index = 0; index < WAVES; index++) liquid.height[index] = liquid.speed[index] = 0;
      }
      // It tilts as it sets off, more for a large pour than for a drop.
      else if (share !== next.share) liquid.speed[0]! += between((next.share - liquid.level.at) * 2.4, -1, 1) * Math.min(180, next.across * 1.8);
      if (next.still || resized || !across) drawn.value = trace(next, liquid);
      if (!next.still) go();
    },
    [asked, it, drawn, go],
  );
  useEffect(() => scheduleOnUI(settle, glass), [glass, settle]);
  return { drawn, knock, drag, tilt };
}

/* ---- The phone ---- */

/** Which way is down, thirty times a second. It's mounted for as long as anyone looks, and a phone reads its motor once for all that ask. */
function Down({ onTilt }: { onTilt: (lean: number) => void }) {
  const { sensor } = useAnimatedSensor(SensorType.GRAVITY, { interval: 33 });
  useAnimatedReaction(() => sensor.value, ({ x, y, z }) => {
    const all = Math.hypot(x, y, z);
    // Before the first word of it there's no down at all. Flat on a table it's away from the glass, and the surface is as it was drawn.
    if (all > 1) onTilt(x / all);
  }, needsOnWeb([sensor, onTilt]));
  return null;
}
/** A browser asks whoever is reading for leave first, and that isn't worth a question. Neither is it in a test without one. */
const feelsDown = () => (Platform.OS !== "web" && process.env.NODE_ENV !== "test") || "GravitySensor" in globalThis;
declare const process: { env: { NODE_ENV?: string } };
function useAwake() {
  const [awake, setAwake] = useState(() => AppState.currentState !== "background");
  useEffect(() => {
    const heard = AppState.addEventListener("change", (state) => setAwake(state !== "background"));
    return () => heard.remove();
  }, []);
  return awake;
}

/* ---- Drawing ---- */

/** A colour of the wheel with another lightness, and turned a little: from yellow towards orange as it darkens, or it would be brown. */
const relit = ([, a, b]: Paint, to: number, strength = 1, turn = 0) => {
  const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  const yellow = Math.max(0, 1 - Math.abs(hue - 75) / 35);
  return oklch(to, Math.hypot(a, b) * strength, hue - turn * yellow);
};
const lamps = { accent: "lampAccent", highlight: "lampHighlight", third: "lampThird", good: "lampGood", warn: "lampWarn", bad: "lampBad" } as const;
/** The light of a tone, all of it. In a theme's own hex what's stronger than a screen can show has been cut off, and darker, as it is in here, a screen can. */
function strongest({ colors, scheme, from }: Theme, tone: string): Paint {
  const { hue, chroma, highlightTurn, thirdTurn } = numbersOf(from);
  const turn = { accent: 0, highlight: highlightTurn, third: thirdTurn }[tone];
  if (turn === undefined) return rgb(colors[lamps[tone as LampTone]] ?? tone);
  return oklch(0.7, scheme === "light" ? Math.min(0.2, 1.6 * chroma) : Math.min(0.19, 1.5 * chroma), hue + turn);
}
/** What it's lit with at the top and at the bottom, what its surface looks like from above, and the light along its edge. With no words over it, it can be as bright as it likes. */
function paint(theme: Theme, tone: string, words: boolean) {
  const { colors, scheme } = theme;
  const day = scheme === "light";
  const lit = strongest(theme, tone);
  const [high, low] = words ? [relit(lit, 0.53, 1, 13), relit(lit, day ? 0.42 : 0.34, day ? 0.9 : 0.8, 25)] : [relit(lit, 0.68), relit(lit, 0.47, 1, 12)];
  return {
    day,
    high: toHex(high),
    low: toHex(low),
    over: toHex(relit(lit, day ? 0.82 : 0.78, day ? 0.6 : 0.7)),
    // Behind words the surface is as dark as what's under it, and the light along its edge is only at its ends.
    dim: words ? toHex(mix(high, 0.6, low)) : null,
    shine: day ? 0.75 : 0.6,
    empty: day ? blend(colors.groove, colors.surface, 0.45) : blend(colors.well, "#000000", 0.35),
  };
}
type Paints = ReturnType<typeof paint>;

const Moved = /* @__PURE__ */ Animated.createAnimatedComponent(Path);
const useIds = () => {
  const own = useId().replace(/\W/g, "");
  return (name: string) => ({ id: `${own}${name}`, url: `url(#${own}${name})` });
};

/**
 * The surface as it's seen from above, and the light along it. On a strip that's
 * drawn over the liquid it's what's not the liquid, up to the air in the colour
 * of the empty glass: so what it's full of is drawn once, and only this again.
 * Without a strip it's given the liquid's own paint, and draws that as well.
 */
function Surface({ across, drawn, body, paints: { over, dim, shine, empty }, testID }: { across: number; drawn: SharedValue<Drawn>; body?: string; paints: Paints; testID?: string }) {
  const ids = useIds();
  const [surface, light] = [ids("surface"), ids("light")];
  const far = useAnimatedProps(() => ({ d: drawn.value.far }), needs([drawn]));
  const near = useAnimatedProps(() => ({ d: drawn.value.near }), needs([drawn]));
  const edge = useAnimatedProps(() => ({ d: drawn.value.shine }), needs([drawn]));
  const line = { x1: 0, y1: 0, x2: across, y2: 0, gradientUnits: "userSpaceOnUse" } as const;
  return (
    <>
      {dim && (
        <Defs>
          <LinearGradient id={surface.id} {...line}>{stops([[0.02, over], [0.24, dim], [0.76, dim], [0.98, over]])}</LinearGradient>
          <LinearGradient id={light.id} {...line}>{stops([[0.02, "#ffffff", shine], [0.24, "#ffffff", shine * 0.3], [0.76, "#ffffff", shine * 0.3], [0.98, "#ffffff", shine]])}</LinearGradient>
        </Defs>
      )}
      {body && <Moved animatedProps={far} fill={dim ? surface.url : over} />}
      <Moved animatedProps={near} fill={body ?? (dim ? surface.url : over)} />
      {!body && <Moved animatedProps={far} fill={empty} />}
      <Moved testID={testID && `${testID}-edge`} animatedProps={edge} fill="none" stroke={dim ? light.url : "#ffffff"} strokeOpacity={dim ? 1 : shine} strokeWidth={1.25} />
    </>
  );
}

/** A bubble on its way up. There are a few, and they're out of sight until one's needed. */
function Bubbling({ index, up, drawn, shine }: { index: number; up: number; drawn: SharedValue<Drawn>; shine: number }) {
  const move = useAnimatedStyle(() => {
    const own = drawn.value.bubbles[index];
    return own ? { opacity: shine, transform: [{ translateX: own.x - 5 }, { translateY: up - own.y - 5 }, { scale: own.size / 5 }] } : { opacity: 0, transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] };
  }, needs([drawn, index, up, shine]));
  return <Animated.View style={[fixed.bubble, move]} />;
}

/** The words, in the middle: a figure that rolls is a row of its own, and would stand where the line starts. */
const placed = (node: ReactNode) => Children.map(node, (each) => (isValidElement(each) && each.type === Ticker ? cloneElement(each as ReactElement<{ style?: StyleProp<ViewStyle> }>, { style: [fixed.alone, (each as ReactElement<{ style?: StyleProp<ViewStyle> }>).props.style] }) : each));
/** The words where the liquid covers them, all of them in white. */
function whiten(node: ReactNode): ReactNode {
  return Children.map(node, (each) => {
    if (!isValidElement(each)) return each;
    const element = each as ReactElement<{ tone?: TextTone; children?: ReactNode }>;
    if (element.type === Ticker) return cloneElement(element, { tone: "onAccent" });
    const { children } = element.props;
    return cloneElement(element, element.type === Text ? { tone: "onAccent" } : {}, ...(children === undefined || typeof children === "function" ? [] : [whiten(children)]));
  });
}

/**
 * The second copy of the words, behind a gap whose upper edge is the surface. A
 * phone can't cut something out along a curve, so it's a box that leans as the
 * liquid does where the words are, and what's in it stays where it was.
 */
function Sunk({ glass: { across, up }, box, turned, drawn, children }: { glass: Glass; box: { width: number; height: number }; turned: string; drawn: SharedValue<Drawn>; children: ReactNode }) {
  const gap = useAnimatedStyle(() => ({ transform: [{ translateY: drawn.value.middle }, { rotate: `${drawn.value.lean}rad` }] }), needs([drawn]));
  const back = useAnimatedStyle(() => ({ transform: [{ rotate: `${-drawn.value.lean}rad` }, { translateY: -drawn.value.middle }] }), needs([drawn]));
  return (
    <Animated.View style={[{ position: "absolute", left: -across / 2 - up, top: 0, width: 2 * (across + up), height: 2 * (across + up), overflow: "hidden", transformOrigin: [across + up, 0, 0] }, gap]}>
      <Animated.View style={[{ position: "absolute", left: across / 2 + up, top: 0, width: across, height: up, transformOrigin: [across / 2, 0, 0] }, back]}>
        <View style={{ position: "absolute", left: (across - box.width) / 2, top: (up - box.height) / 2, ...box, transform: [{ rotate: turned }] }}>{children}</View>
      </Animated.View>
    </Animated.View>
  );
}

type Box = { width: number; height: number };

/** The glass: the shade of its rim, a window in it on the side of the sun, and light that comes back from the far edge. It's drawn once. */
const Pane = memo(function Pane({ width, height, corner }: Box & { corner: number }) {
  const { day, lean } = metalOf(useTheme());
  const ids = useIds();
  const [shine, clip] = [ids("shine"), ids("clip")];
  const ink = day ? "#1b1a18" : "#000000";
  return (
    <Svg width={width} height={height} style={fixed.fill}>
      <Defs>
        <RadialGradient id={shine.id} cx={0} cy={0} fx={0} fy={0} r={1} gradientUnits="userSpaceOnUse" gradientTransform={`translate(${width * (0.346 - 0.22 * lean)} ${height * 0.15}) scale(${width * 0.42} ${height * 0.26})`}>{stops([[0, "#ffffff", day ? 0.75 : 0.28], [1, "#ffffff", 0]])}</RadialGradient>
      </Defs>
      <Path d={outline(0, 0, width, height, corner)} fill={shine.url} />
      <Shades id={clip.id} width={width} height={height} top={corner} shades={[{ x: -3 * lean, y: -5, blur: 8, spread: -3, color: "#ffffff", strength: 0.35 }, { x: 4 * lean, y: 5, blur: 9, color: ink, strength: day ? 0.22 : 0.55 }]} />
      <Path d={outline(0.5, 0.5, width - 1, height - 1, corner - 0.5)} fill="none" stroke={ink} strokeOpacity={day ? 0.2 : 0.6} strokeWidth={1} />
    </Svg>
  );
});

/** A shape of your own, set in the same metal: the outline again, a little larger, and what it throws. */
const Setting = memo(function Setting({ width, height, d }: Box & { d: string }) {
  const { colors } = useTheme();
  const { day, lean, ray } = metalOf(useTheme());
  const ids = useIds();
  const metal = ids("metal");
  const ink = day ? "#1b1a18" : "#000000";
  const [grown, room] = [1.065, 12];
  const about = (x: number, y: number) => `translate(${x + (width / 2) * (1 - grown)} ${y + (height / 2) * (1 - grown)}) scale(${grown})`;
  const thrown = (fall: number, blur: number, strength: number, layers: number) => layersOf(strength, layers).map(({ out, alpha }) => out > -1.2 && <Path key={`${fall}${out}`} d={d} transform={about(lean * fall, fall)} fill={ink} fillOpacity={alpha} stroke={ink} strokeOpacity={alpha} strokeWidth={Math.max(0, (2 * out * blur) / grown)} strokeLinejoin="round" />);
  return (
    <Svg width={width + 2 * room} height={height + 2 * room} viewBox={`${-room} ${-room} ${width + 2 * room} ${height + 2 * room}`} style={{ position: "absolute", left: -room, top: -room }}>
      <Defs>
        <LinearGradient id={metal.id} {...along(ray, 0, 0, width, height)}>{stops([[0, colors.metalHigh], [0.5, colors.metal], [1, colors.metalLow]])}</LinearGradient>
      </Defs>
      {thrown(3.5, 2.4, day ? 0.15 : 0.42, 16)}
      {thrown(1, 0.7, day ? 0.3 : 0.6, 7)}
      <Path d={d} transform={about(0, 0)} fill={metal.url} stroke={day ? soot(0.24) : black(0.7)} strokeWidth={0.8} strokeLinejoin="round" />
    </Svg>
  );
});

/**
 * How far along something is, as a liquid. Tilt the phone and it stays level,
 * press the glass and it slops, change the level and it pours. It climbs a
 * little where it touches the glass, and comes to rest: then nothing's drawn any
 * more. For what's read at a glance across a list, use Progress. This is for the
 * one worth watching.
 */
export function Vessel({ label, value, max = 100, shape = "round", tone = "accent", tilts = true, children, style, ref, onLayout, testID, ...props }: VesselProps) {
  const locale = useLocale();
  const direction = useDirection();
  const forward = useForward();
  const theme = useTheme();
  const still = useStill();
  const awake = useAwake();
  const share = max > 0 ? between(value / max || 0, 0, 1) : 0;
  const known = shape === "round" || shape === "bar";
  const bar = shape === "bar";
  const cut = known ? null : (/^\s*path\(\s*["'](.*)["']\s*\)\s*$/s.exec(shape)?.[1] ?? shape);
  const rim = shape === "round" ? 5 : bar ? 3 : 0;
  const own: ViewStyle = bar ? { width: "100%", height: 32 } : { width: 176, aspectRatio: 1 };
  const given: ViewStyle = StyleSheet.flatten([own, style]) ?? own;
  /** Its size, once it's known. Until then what its style says, if that's a figure. */
  const [room, setRoom] = useState<Box>(() => {
    const width = Number(given.width) || 0;
    return { width, height: Number(given.height) || (bar ? 0 : width) };
  });
  const [width, height] = [Math.max(0, room.width - 2 * rim), Math.max(0, room.height - 2 * rim)];
  const lying = width > height * 1.6;
  const glass = useMemo<Glass>(() => ({ across: lying ? height : width, up: lying ? width : height, lying, round: shape === "round", share, still, strip: known }), [width, height, lying, shape, share, still, known]);
  const { across, up } = glass;
  const root = useAnimatedRef<View>();
  const { height: tallest } = useWindowDimensions();
  const isSeen = useCallback(() => {
    "worklet";
    const at = measure(root);
    return !at || (at.pageY < tallest && at.pageY + at.height > 0);
  }, [root, tallest]);
  const { drawn, knock, drag, tilt } = useLiquid(glass, isSeen);
  const words = children !== undefined && children !== null;
  const paints = useMemo(() => paint(theme, tone, words), [theme, tone, words]);
  const { knob, day } = metalOf(theme);

  useImperativeHandle(ref, () => ({ knock: (from = -1, strength = 0.6) => scheduleOnUI(knock, from, strength, null) }), [knock]);
  /** With less motion it's there at once, and comes back out of a fade so that it's seen to have changed. */
  const seen = useSharedValue(1);
  const before = useRef(share);
  useEffect(() => {
    if (before.current === share) return;
    before.current = share;
    if (!still) return;
    seen.value = 0.35;
    seen.value = easeTo(1, 200);
  }, [share, still, seen]);

  const last = useSharedValue(0);
  const gesture = useLongPressGesture(
    useMemo(() => {
      /** How far along its surface this is, from 0 to 1. On its side that runs down, or up where it reads the other way. */
      const along = ({ x, y }: { x: number; y: number }) => {
        "worklet";
        const place = lying ? (y - rim) / (height || 1) : (x - rim) / (width || 1);
        return between(lying && forward < 0 ? 1 - place : place, 0, 1);
      };
      return {
        testID,
        // It never takes the finger: a list it's in still scrolls, and what's in it slops as it goes.
        minDuration: 600_000,
        maxDistance: 10_000,
        onBegin: (event: { x: number; y: number }) => {
          "worklet";
          const place = along(event);
          last.value = place;
          knock(place < 0.5 ? -1 : 1, 0.55, place);
        },
        onTouchesMove: ({ allTouches: [finger] }: { allTouches: { x: number; y: number }[] }) => {
          "worklet";
          if (!finger) return;
          const place = along(finger);
          drag((place - last.value) * (lying ? height : width));
          last.value = place;
        },
      };
    }, [testID, lying, forward, rim, width, height, knock, drag, last]),
  );

  const { over, tall } = roomOf(glass);
  const strip = useAnimatedStyle(() => ({ transform: [{ translateY: drawn.value.top }] }), needs([drawn]));
  const window = useAnimatedStyle(() => ({ transform: [{ translateY: drawn.value.crest }] }), needs([drawn]));
  const inside = useAnimatedStyle(() => ({ transform: [{ translateY: -drawn.value.crest }] }), needs([drawn]));
  const fade = useAnimatedStyle(() => ({ opacity: seen.value }), needs([seen]));
  const ids = useIds();
  const [clip, body, sheen] = [ids("cut"), ids("body"), ids("sheen")];
  /** One that lies down is an upright one turned on its side, with its bottom where the line starts. */
  const turned = !lying ? "0deg" : forward > 0 ? "90deg" : "-90deg";
  const back = !lying ? "0deg" : forward > 0 ? "-90deg" : "90deg";
  const upright: ViewStyle = { position: "absolute", left: (width - across) / 2, top: (height - up) / 2, width: across, height: up, transform: [{ rotate: turned }] };
  const box = { width, height };
  const written = (node: ReactNode) => <View style={[fixed.fill, fixed.middle, { direction }]}>{placed(node)}</View>;
  const light = words ? written(<BiselProvider scheme="dark">{whiten(placed(children))}</BiselProvider>) : null;
  const ready = width > 0 && height > 0;
  return (
    <GestureDetector gesture={gesture}>
      <View
        ref={root}
        testID={testID}
        {...props}
        accessible
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(share * 100)}
        aria-valuetext={numberFormat(locale, { style: "percent" }).format(share)}
        onLayout={(event: LayoutChangeEvent) => {
          const { width: wide, height: high } = event.nativeEvent.layout;
          setRoom((now) => (now.width === wide && now.height === high ? now : { width: wide, height: high }));
          onLayout?.(event);
        }}
        style={[own, fixed.box, !bar && fixed.alone, style]}
      >
        {tilts && !still && awake && feelsDown() && <Down onTilt={tilt} />}
        {known && <View style={[fixed.fill, fixed.round, knob]} />}
        {ready && cut !== null && (
          <>
            <Setting {...box} d={cut} />
            <Animated.View style={[fixed.fill, fade]}>
              <Svg width={width} height={height}>
                <Defs>
                  <ClipPath id={clip.id}>
                    <Path d={cut} />
                  </ClipPath>
                  <LinearGradient id={body.id} x1={0} y1={0} x2={0} y2={height} gradientUnits="userSpaceOnUse">{stops([[0, paints.high], [1, paints.low]])}</LinearGradient>
                  <RadialGradient id={sheen.id} cx={0} cy={0} fx={0} fy={0} r={1} gradientUnits="userSpaceOnUse" gradientTransform={`translate(${width * 0.346} ${height * 0.15}) scale(${width * 0.42} ${height * 0.26})`}>{stops([[0, "#ffffff", day ? 0.75 : 0.28], [1, "#ffffff", 0]])}</RadialGradient>
                </Defs>
                <G clipPath={clip.url}>
                  <Rect width={width} height={height} fill={paints.empty} />
                  <Surface across={across} drawn={drawn} body={body.url} paints={paints} testID={testID} />
                  <Rect width={width} height={height} fill={sheen.url} />
                </G>
              </Svg>
            </Animated.View>
          </>
        )}
        {ready && known && (
          <View aria-hidden style={[fixed.round, fixed.glass, { left: rim, top: rim, ...box, backgroundColor: paints.empty }]}>
            <Animated.View style={[fixed.fill, fade]}>
              <View style={upright}>
                {/* The liquid stands still behind a window that begins where it does: all of it, with the air drawn over, would show through along the rim. */}
                <Animated.View style={[fixed.window, { left: 0, top: 0, width: across, height: up + over }, window]}>
                  <Animated.View style={[{ width: across, height: up }, inside]}>
                    <View style={[{ position: "absolute", left: (across - width) / 2, top: (up - height) / 2, ...box, transform: [{ rotate: back }] }, sheet(180, [[paints.high], [paints.low]])]} />
                  </Animated.View>
                </Animated.View>
                {across >= 24 && Array.from({ length: BUBBLES }, (_, index) => <Bubbling key={index} index={index} up={up} drawn={drawn} shine={paints.shine} />)}
                <Animated.View testID={testID && `${testID}-surface`} style={[{ position: "absolute", left: 0, top: 0, width: across, height: tall }, strip]}>
                  <Svg width={across} height={tall}>
                    <Surface across={across} drawn={drawn} paints={paints} testID={testID} />
                  </Svg>
                </Animated.View>
              </View>
              {words && written(children)}
              {light && <View style={upright}><Sunk glass={glass} box={box} turned={back} drawn={drawn}>{light}</Sunk></View>}
            </Animated.View>
            <Pane {...box} corner={Math.min(width, height) / 2} />
          </View>
        )}
        {cut !== null && ready && words && (
          <View aria-hidden style={[fixed.fill, fixed.seen]}>
            {written(children)}
            <Sunk glass={glass} box={box} turned={back} drawn={drawn}>{light}</Sunk>
          </View>
        )}
      </View>
    </GestureDetector>
  );
}

const fixed = StyleSheet.create({
  fill: { ...StyleSheet.absoluteFill },
  seen: { pointerEvents: "none", overflow: "hidden" },
  box: { maxWidth: "100%", direction: "ltr" },
  alone: { alignSelf: "center" },
  round: { borderRadius: 999 },
  glass: { position: "absolute", overflow: "hidden", pointerEvents: "none" },
  window: { position: "absolute", overflow: "hidden" },
  middle: { alignItems: "center", justifyContent: "center" },
  bubble: { position: "absolute", left: 0, top: 0, width: 10, height: 10, borderRadius: 5, borderWidth: 1.25, borderColor: "#ffffff" },
});

import { memo } from "react";
import { Platform, StyleSheet, View, type StyleProp, type ViewStyle } from "react-native";
import { ClipPath, Defs, G, Path, Rect, Svg } from "react-native-svg";

import { useTheme } from "../theme/provider";
import { numbersOf } from "../theme/look";
import { makeTheme, type Theme } from "../theme/theme";

import { fade, mix, oklchToHex, rgb, toHex, type Paint } from "./color";

/*
 * What an instrument is made of: plates and knobs of metal, the lamps on them,
 * and shadows with a shape of their own. The web's own gauges.css, as styles for
 * a phone. It's all drawn once, and what moves carries it along.
 */

/** What a lamp or a line means, by its colour. */
export type LampTone = "accent" | "highlight" | "third" | "good" | "warn" | "bad";

const paint = (hex: string): Paint => rgb(hex, hex.length > 7 ? Number.parseInt(hex.slice(7), 16) / 255 : 1);
/** One colour with this much of another in it, as color-mix(in oklab) does it. */
export const blend = (one: string, other: string, share: number) => toHex(mix(paint(other), share, paint(one)));
export const black = (alpha: number) => toHex(fade(rgb("#000000"), alpha));
export const white = (alpha: number) => toHex(fade(rgb("#ffffff"), alpha));
/** The warm black of ink on paper. */
export const soot = (alpha: number) => toHex(fade(rgb("#1b1a18"), alpha));

/** A gradient as a style, in words that iOS, Android and a browser all read. The angle is CSS's: 180 falls, 90 goes to the right. */
export const sheet = (angle: number, stops: readonly (readonly [color: string, at?: number])[]): ViewStyle => ({
  backgroundImage: `linear-gradient(${angle}deg, ${stops.map(([color, at]) => (at === undefined ? color : `${color} ${Number((at * 100).toFixed(1))}%`)).join(", ")})`,
});

/** A shadow close under something, or the light round a small lamp. */
export const cast = (y: number, blur: number, spread: number, color: string): ViewStyle => ({ boxShadow: `0px ${y.toFixed(2)}px ${blur.toFixed(2)}px ${spread.toFixed(2)}px ${color}` });

const lamps = { accent: ["accent", "lampAccent", 0], highlight: ["highlight", "lampHighlight", 0], third: ["third", "lampThird", 0], good: ["good", "lampGood", 0.45], warn: ["warn", "lampWarn", 0.6], bad: ["bad", "lampBad", 0.45] } as const;

function work(theme: Theme) {
  const { colors, scheme, from } = theme;
  const day = scheme === "light";
  const { chroma, hue, sun, edgeLight, edgeShadow, edgeWidth, castSoft } = numbersOf(from);
  const few = (from.detail ?? (Platform.OS === "web" ? "full" : "few")) === "few";
  const [lean, ray] = [-sun, 180 + 40 * sun];
  const px = (value: number) => `${Number(value.toFixed(2))}px`;
  const fall = (y: number, blur: number, spread: number, color: string) => `${px(lean * y)} ${px(y)} ${px(blur)} ${px(spread)} ${color}`;
  const light = white((day ? 0.95 : 0.13) * edgeLight);
  const drop = [fall(2, 5 * castSoft, 0, day ? soot(0.22 * edgeShadow) : black(0.6 * edgeShadow)), ...(few ? [] : [fall(6, 10 * castSoft, -4, day ? soot(0.24 * edgeShadow) : black(0.6 * edgeShadow))])];
  /** Its outline: a real border where a phone draws it, and one of the shadows in a browser. */
  const line: ViewStyle = few ? { borderWidth: edgeWidth, borderColor: colors.metalRing } : {};
  const ring = few ? [] : [`0px 0px 0px ${px(edgeWidth)} ${colors.metalRing}`];
  const standing: ViewStyle = { ...line, boxShadow: [`inset ${px(lean)} 1px 0px 0px ${light}`, ...ring, ...drop, fall(14, 22, -12, day ? soot(0.3 * edgeShadow) : black(0.7 * edgeShadow))].join(", ") };
  return {
    day,
    lean,
    ray,
    /** What catches the light along a lower edge that's been cut into metal. */
    light,
    /** The light of a dial: the main colour, and by night a brighter one. */
    dial: day ? colors.accent : oklchToHex(0.68, chroma, hue),
    /** What a lamp or a line is lit with: paint on paper, and light in the dark. */
    lamp: (tone: LampTone) => {
      const [own, lit, share] = lamps[tone];
      return day ? blend(colors[own], colors[lit], share) : colors[lit];
    },
    /** What an instrument is let into: a flat panel, standing on the page. */
    plate: { ...sheet(ray, [[colors.metalHigh], [colors.metalFace, 0.24], [colors.metal]]), ...standing } as ViewStyle,
    /** A rim, turned from the same metal. */
    rim: { ...sheet(ray, [[colors.metalHigh], [colors.metal, 0.45], [colors.metalLow]]), ...standing } as ViewStyle,
    /** A knob: the bevel round its edge, and what it throws on what it stands on. */
    knob: { ...sheet(ray, [[colors.metalHigh], [colors.metal, 0.5], [colors.metalLow]]), ...line, boxShadow: [...ring, ...drop].join(", ") } as ViewStyle,
    /** The flat face of a knob. */
    face: { ...sheet(ray, [[blend(colors.metalFace, colors.metal, 0.3)], [day ? blend(colors.metalFace, "#ffffff", 0.6) : blend(colors.metalFace, colors.metalHigh, 0.14)]]), borderWidth: 0.5, borderColor: day ? soot(0.08) : black(0.35) } as ViewStyle,
  };
}

export type Metal = ReturnType<typeof work>;
const made = new WeakMap<Theme, Metal>();

/** The metals of a theme. Worked out once for each. */
export function metalOf(theme: Theme): Metal {
  let metal = made.get(theme);
  if (!metal) made.set(theme, (metal = work(theme)));
  return metal;
}

export const useMetal = () => metalOf(useTheme());

/** The same look by night: for rubber, which is dark by day as well. */
export const nightOf = (theme: Theme) => (theme.scheme === "dark" ? theme : makeTheme("dark", theme.from));

/** How much of a blurred edge is there, so far outside of it: a bell curve, added up. */
const spill = (away: number) => 1 / (1 + Math.exp(1.7 * away));
/** The layers a blur is made of: how far each reaches past the edge, in blurs, and how solid it is, for all of them together to fall off as light does. */
export function layersOf(strength: number, count: number) {
  let before = 0;
  return Array.from({ length: count }, (_, index) => {
    const out = 2.2 - (4.4 * index) / count;
    const whole = strength * spill(out - 2.2 / count);
    const alpha = 1 - (1 - whole) / (1 - before);
    before = whole;
    return { out, alpha };
  });
}

export type SoftProps = { width: number; height: number; round?: number; blur: number; color: string; /** From 0 to 1. */ strength: number; style?: StyleProp<ViewStyle> };

/**
 * A blurred shape, for a shadow that moves by itself. An iPhone has no blur, and
 * a shadow that isn't its own thing's can't be a boxShadow. It's a stack of
 * shapes one over another, drawn once: what moves it moves a picture.
 */
export const Soft = memo(function Soft({ width, height, round = 0, blur, color, strength, style }: SoftProps) {
  const room = Math.ceil(blur * 2.2);
  // As many as it takes for nobody to see where one ends.
  const count = Math.round(Math.min(32, Math.max(8, blur * 6)));
  return (
    <View aria-hidden style={[styles.soft, { width, height }, style]}>
      <Svg width={width + 2 * room} height={height + 2 * room} style={{ position: "absolute", left: -room, top: -room }}>
        {layersOf(strength, count).map(({ out, alpha }) => {
          const by = out * blur;
          const [wide, tall] = [width + 2 * by, height + 2 * by];
          return wide > 0 && tall > 0 && <Rect key={out} x={room - by} y={room - by} width={wide} height={tall} rx={Math.min(wide / 2, tall / 2, Math.max(0, round + by, blur * 0.6))} fill={color} fillOpacity={alpha} />;
        })}
      </Svg>
    </View>
  );
});

export type HollowProps = { id: string; cx: number; cy: number; r: number; /** How far it falls. */ y: number; blur: number; spread: number; color: string; strength: number };

const disc = (cx: number, cy: number, r: number) => `M${cx - r} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** The shade an upper lip throws into something round, inside of an Svg: an inset shadow, which on an Android costs too much to leave to the system. */
export function Hollow({ id, cx, cy, r, y, blur, spread, color, strength }: HollowProps) {
  return (
    <>
      <Defs>
        <ClipPath id={id}>
          <Path d={disc(cx, cy, r)} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${id})`}>
        {layersOf(strength, 9).map(({ out, alpha }) => (
          // What's outside of the hole: one big disc with the hole cut out of it.
          <Path key={out} d={`${disc(cx, cy, r * 1.6)}${disc(cx, cy + y, Math.max(0.01, r - spread - out * blur))}`} fillRule="evenodd" fill={color} fillOpacity={alpha} />
        ))}
      </G>
    </>
  );
}

const styles = StyleSheet.create({ soft: { position: "absolute", pointerEvents: "none" } });

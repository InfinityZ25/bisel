import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from "react";
import { StyleSheet, View, type LayoutChangeEvent, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, type SharedValue } from "react-native-reanimated";
import { Path, Svg } from "react-native-svg";

import type { Theme } from "../theme/theme";

import { mix, oklch, relight, rgb, toHex, type Paint } from "./color";
import { soot, black, sheet, white } from "./metal";
import { needs } from "./needs";

/*
 * What a Surface is made of, where that's more than a colour: metal that has
 * been brushed or polished, and paper torn by hand. The web draws both with
 * filters of noise, and a phone has none, so here they're lines. Each is drawn
 * once for its size. What shines in metal is laid over the lines' ground and
 * slides, and nothing is drawn again for that.
 */

export type Box = { width: number; height: number };

/** How large something is, asked before it's on the screen, and again whenever that changes. */
export function useBox(): { ref: RefObject<ComponentRef<typeof View> | null>; box: Box | null; onLayout: (event: LayoutChangeEvent) => void } {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const [box, setBox] = useState<Box | null>(null);
  const know = useCallback((width: number, height: number) => setBox((now) => (width > 0 && height > 0 && (now?.width !== width || now.height !== height) ? { width, height } : now)), []);
  useLayoutEffect(() => {
    const asked = ref.current as unknown as { offsetWidth?: number; offsetHeight?: number } | null;
    know(asked?.offsetWidth ?? 0, asked?.offsetHeight ?? 0);
  }, [know]);
  const onLayout = useCallback(({ nativeEvent: { layout } }: LayoutChangeEvent) => know(layout.width, layout.height), [know]);
  return { ref, box, onLayout };
}

/** The same scratches for the same thing every time: chance, but always the same. */
function chances(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
const round = (value: number) => Math.round(value * 10) / 10;

type Lines = { d: string; color: string; width: number }[];
/** Drawn once, and then it's a picture. */
const Drawn = memo(function Drawn({ width, height, lines }: Box & { lines: Lines }) {
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
      {lines.map(({ d, color, width: wide }, index) => <Path key={index} d={d} fill="none" stroke={color.slice(0, 7)} strokeOpacity={color.length > 7 ? Number.parseInt(color.slice(7), 16) / 255 : 1} strokeWidth={wide} strokeLinecap="round" />)}
    </Svg>
  );
});

/* ---- Metal ---- */

/** Four shades of a metal, from where it shines to where it's dull. By night the words on it are pale, and any brighter they'd be lost. */
export function metalShades(stain: Paint, day: boolean) {
  const shade = (light: number, strength: number) => toHex(relight(stain, (_, c) => [light, c * strength], 1));
  return day
    ? { white: shade(0.99, 0.22), bright: shade(0.94, 0.5), plain: shade(0.865, 0.76), dull: shade(0.775, 0.92) }
    : { white: shade(0.43, 0.62), bright: shade(0.375, 0.56), plain: shade(0.3, 0.48), dull: shade(0.225, 0.42) };
}
export type MetalShades = ReturnType<typeof metalShades>;

const brushed = ({ white: lit, bright, plain, dull }: MetalShades) =>
  sheet(90, [[plain], [dull, 0.14], [plain, 0.27], [dull, 0.36], [plain, 0.42], [bright, 0.465], [lit, 0.496], [lit, 0.504], [bright, 0.535], [plain, 0.58], [dull, 0.64], [plain, 0.73], [dull, 0.86], [plain]]);
/** A room: the ceiling, the far wall, the line where it meets the floor, and the floor coming nearer. */
const polished = ({ white: lit, bright, plain, dull }: MetalShades) => sheet(180, [[lit], [bright, 0.3], [plain, 0.42], [dull, 0.494], [lit, 0.5], [bright, 0.54], [plain, 0.66], [bright]]);

/** The lines of a brush: a row for each point down, some dark and some light, and none from one side to the other in one go. */
function scratches({ width, height }: Box): Lines {
  const next = chances(3);
  const kinds = [[0.045, 0.4], [0.09, 0.3], [0.17, 0.12]] as const;
  const rows = kinds.flatMap(([alpha]) => [{ color: black(alpha), width: 0.8, d: "" }, { color: white(alpha * 1.5), width: 0.8, d: "" }]);
  for (let y = 0.5; y < height; y += 1) {
    for (const [index, [, often]] of kinds.entries())
      for (const side of [0, 1] as const) {
        if (next() > often) continue;
        const long = width * (0.5 + next() * 1.1);
        const from = next() * (width + long) - long;
        rows[index * 2 + side]!.d += `M${round(Math.max(0, from))} ${round(y + next() * 0.6)}H${round(Math.min(width, from + long))}`;
      }
  }
  return rows.filter(({ d }) => d);
}

/** How far the light has gone from where the theme's sun is, across and down, in parts of the thing: half of it is an edge. */
export type Shine = { across: SharedValue<number>; down: SharedValue<number> };

type MetalProps = { shades: MetalShades; finish: "brushed" | "polished"; box: Box | null; sun: number; shine: Shine | null };

export function Metal({ shades, finish, box, sun, shine }: MetalProps) {
  const brush = finish === "brushed";
  const lines = useMemo(() => (box && brush ? scratches(box) : null), [box, brush]);
  const { width, height } = box ?? { width: 0, height: 0 };
  const ground: ViewStyle = brush ? brushed(shades) : polished(shades);
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: shades.plain }]}>
      {shine && box ? <Sliding shine={shine} box={box} sun={sun} brush={brush} ground={ground} /> : <View style={[brush ? fixed.wide : fixed.tall, ground, { transform: brush ? [{ translateX: 0.32 * sun * width }] : [{ rotate: "-1.5deg" }] }]} />}
      {lines && <Drawn width={width} height={height} lines={lines} />}
    </View>
  );
}

/** The same ground, somewhere else as soon as the light is. */
function Sliding({ shine: { across, down }, box: { width, height }, sun, brush, ground }: { shine: Shine; box: Box; sun: number; brush: boolean; ground: ViewStyle }) {
  const place = useAnimatedStyle(
    () => ({ transform: brush ? [{ translateX: (across.value + 0.32 * sun) * width }] : [{ translateY: down.value * -0.66 * height }, { rotate: `${across.value * 5 - 1.5}deg` }] }),
    needs([across, down, sun, brush, width, height]),
  );
  return <Animated.View style={[brush ? fixed.wide : fixed.tall, ground, place]} />;
}

/* ---- Paper ---- */

export const paperShades = (stain: Paint | null, { scheme }: Theme) => {
  const day = scheme === "light";
  // Its own, warm by day and by night. A stain goes into it, as in a dyed sheet.
  const own = day ? oklch(0.978, 0.013, 86) : oklch(0.255, 0.01, 70);
  const face = stain ? mix([stain[0], stain[1], stain[2], 1], 0.22, own) : own;
  // Where it's torn it shows the inside, which is paler.
  return { face: toHex(face), torn: toHex(mix(day ? rgb("#ffffff") : oklch(0.5, 0.02, 75), 0.65, own)), line: day ? soot(0.35) : black(0.7) };
};
export type PaperShades = ReturnType<typeof paperShades>;

/** A line that wanders: three waves with no measure in common, and a tremble. Always the same for the same seed. */
function wander(seed: number, reach: number) {
  const next = chances(seed);
  const waves = [[63, 0.36], [23, 0.3], [9, 0.22]].map(([long, much]) => ({ long: long! * (0.8 + next() * 0.4), much: much!, from: next() * 6.283 }));
  return (at: number) => reach * (waves.reduce((sum, { long, much, from }) => sum + much * Math.sin((at / long) * 6.283 + from), 0) + (next() - 0.5) * 0.24);
}

/** The outline of a sheet that was torn and not cut, this far inside of its box. */
export function tear({ width, height }: Box, inset: number, reach: number, seed: number): string {
  const off = wander(seed, reach);
  const [wide, tall] = [width - 2 * inset, height - 2 * inset];
  const points: string[] = [];
  let along = 0;
  const side = (length: number, place: (at: number, out: number) => [number, number]) => {
    const steps = Math.max(2, Math.round(length / 3));
    // A corner belongs to the side that comes after it.
    for (let step = 0; step < steps; step++) points.push(place((step / steps) * length, off(along + (step / steps) * length)).map(round).join(" "));
    along += length;
  };
  side(wide, (at, out) => [inset + at, inset + out]);
  side(tall, (at, out) => [width - inset + out, inset + at]);
  side(wide, (at, out) => [width - inset - at, height - inset + out]);
  side(tall, (at, out) => [inset + out, height - inset - at]);
  return `M${points.join("L")}Z`;
}

/** What's in the sheet: its tooth, as small marks that lie along it, half of them lit and half in shade, and a few long fibres. */
function pulp({ width, height }: Box, day: boolean): Lines {
  const next = chances(11);
  const marks: Lines = [
    { d: "", color: day ? "#8a6f4d12" : black(0.26), width: 2.2 },
    { d: "", color: day ? "#ffffffb8" : white(0.035), width: 2.2 },
    { d: "", color: day ? "#8a6f4d17" : black(0.3), width: 1.1 },
    { d: "", color: day ? "#ffffffd0" : white(0.05), width: 1.1 },
  ];
  const many = Math.min(1400, Math.round((width * height) / 46));
  for (let index = 0; index < many; index++) {
    const mark = marks[index % 4]!;
    const [x, y, long, lift] = [7 + next() * (width - 20), 7 + next() * (height - 14), 2 + next() * 7, (next() - 0.5) * 2.4];
    mark.d += `M${round(x)} ${round(y)}q${round(long / 2)} ${round(lift)} ${round(long)} ${round(lift / 3)}`;
  }
  const fibres = { d: "", color: day ? "#8a6f4d4d" : "#8a6f4d59", width: 0.7 };
  for (let index = 0; index < Math.max(2, (width * height) / 16_000); index++) fibres.d += `M${round(12 + next() * (width - 40))} ${round(12 + next() * (height - 30))}q${round((next() - 0.3) * 18)} ${round((next() - 0.5) * 14)} ${round(8 + next() * 18)} ${round((next() - 0.5) * 20)}`;
  return [...marks, fibres].filter(({ d }) => d);
}

export function Paper({ shades: { face, torn, line }, box, day }: { shades: PaperShades; box: Box | null; day: boolean }) {
  const drawing = useMemo(() => box && { outer: tear(box, 3, 1.9, 4), inner: tear(box, 5.4, 2.1, 9), lines: pulp(box, day) }, [box, day]);
  // Until its size is known it's a plain sheet, and that's before anyone has seen it.
  if (!box || !drawing) return <View style={[StyleSheet.absoluteFill, { backgroundColor: face }]} />;
  return (
    <>
      <Svg width={box.width} height={box.height} style={StyleSheet.absoluteFill}>
        <Path d={drawing.outer} fill={torn} stroke={line.slice(0, 7)} strokeOpacity={Number.parseInt(line.slice(7), 16) / 255} strokeWidth={0.7} strokeLinejoin="round" />
        <Path d={drawing.inner} fill={face} />
      </Svg>
      <Drawn width={box.width} height={box.height} lines={drawing.lines} />
    </>
  );
}

const fixed = StyleSheet.create({
  wide: { position: "absolute", top: 0, bottom: 0, left: "-100%", right: "-100%" },
  tall: { position: "absolute", left: "-10%", right: "-10%", top: "-100%", bottom: "-100%" },
});

/*
 * What light there is at an hour: the colours of the sky, where the sun and the
 * moon stand in the window, and what of it gets into the room. The sky, the
 * small pictures of days and the shadows on the wall are all painted from this,
 * so they can't disagree.
 */
import { moonAt, sunAt } from "../model/heavens.js";
import { between, exp, max, min, mix, ramp } from "../model/maths.js";
import type { Air } from "../model/weather.js";

/** Red, green and blue as light: linear, and past 1 for what's too bright to look at. */
export type Tint = [number, number, number];
const lin = (hex: number): Tint => [16, 8, 0].map((shift) => (((hex >> shift) & 255) / 255) ** 2.2) as Tint;
export const blend = (one: Tint, other: Tint, share: number): Tint => [mix(one[0], other[0], share), mix(one[1], other[1], share), mix(one[2], other[2], share)];
const times = (tint: Tint, by: number): Tint => [tint[0] * by, tint[1] * by, tint[2] * by];
const grey = ([red, green, blue]: Tint) => red * 0.25 + green * 0.65 + blue * 0.1;
export const css = (tint: Tint, alpha = 1) => `rgb(${tint.map((part) => Math.round(between(part, 0, 1) ** (1 / 2.2) * 255)).join(" ")}${alpha < 1 ? ` / ${alpha.toFixed(3)}` : ""})`;

/** By how high the sun is: the top of the sky, its middle, the horizon away from the sun and under it, and the sun's own light. */
const hours: [high: number, top: Tint, middle: Tint, far: Tint, near: Tint, sun: Tint][] = [
  [-18, lin(0x070d20), lin(0x0d1836), lin(0x182548), lin(0x182548), lin(0x000000)],
  [-11, lin(0x0c1638), lin(0x1b2b5a), lin(0x2c3b70), lin(0x484b82), lin(0x000000)],
  [-6, lin(0x1b2f63), lin(0x465896), lin(0x6f75a8), lin(0xd08f86), lin(0x5a2a1c)],
  [-2.5, lin(0x365795), lin(0x7f92c2), lin(0xb49fb8), lin(0xf2a878), lin(0xd8683a)],
  [0.5, lin(0x4a74b0), lin(0x9db0d2), lin(0xd2b9c0), lin(0xffbe86), lin(0xff9a55)],
  [5, lin(0x5389c4), lin(0xa6c2dd), lin(0xdfd2ca), lin(0xffdcaa), lin(0xffc284)],
  [13, lin(0x4f8fcf), lin(0x9cc6e4), lin(0xd9e4e6), lin(0xfbecd0), lin(0xffe2ba)],
  [30, lin(0x3f86cd), lin(0x8dc0e6), lin(0xd3e6ef), lin(0xe9f2f0), lin(0xfff1da)],
  [70, lin(0x357dc8), lin(0x80b8e4), lin(0xcbe2f0), lin(0xdcecf3), lin(0xfff8ec)],
];

const STORM = lin(0x3a4a56);

export type Light = {
  /** Where the sun is in the window, from its left edge to its right, and in window heights over the horizon. */
  sun: { x: number; y: number; high: number };
  moon: { x: number; y: number; high: number; lit: number; phase: number };
  top: Tint; middle: Tint; far: Tint; near: Tint; sunny: Tint;
  /** The sides of a cloud: facing the light, and not. */
  bright: Tint; shade: Tint;
  /** What far things fade into. */
  haze: Tint;
  /** From 0 by day to 1 in the dead of night. */
  night: number;
  /** How much of the sun itself gets through, from 0 to 1. */
  direct: number;
  /** The light of the whole sky, from 0 to 1. */
  day: number;
  /** How much of a storm it is, from 0 to 1: a lid of slate, and light under the edge of it. */
  storm: number;
};

/** How far up the window something stands that's so many degrees up the sky. High up they're closer together, so that nothing ever leaves it. */
const rises = (high: number) => (high > 0 ? 0.66 * (1 - exp(-high / 34)) : high * 0.0194);
/** Whatever the season they cross the whole window: the days are shorter, and the way isn't. */
const across = ({ past, arc }: { past: number; arc: number }) => 0.5 + between((0.45 * past) / max(arc, 20), -0.7, 0.7);

/** The rain that's drawn: a spit nobody would call rain isn't, so the glass and the words agree. */
export const rainSeen = (rain: number) => rain * ramp(rain, 0.05, 0.12);

/** Everything the sky's painted with, for an hour and the air at it. */
export function lightOf(at: number, air: Pick<Air, "cover" | "veil" | "fog" | "rain" | "tall">): Light {
  const sun = sunAt(at);
  const { high } = sun;
  const moon = moonAt(at);
  const above = max(1, hours.findIndex(([height]) => height > high) + 1 || hours.length) - 1;
  const [one, other] = [hours[max(0, above - 1)], hours[min(hours.length - 1, above)]];
  const share = other === one ? 0 : between((high - one[0]) / (other[0] - one[0]), 0, 1);
  const clear = [1, 2, 3, 4, 5].map((index) => blend(one[index] as Tint, other[index] as Tint, share)) as [Tint, Tint, Tint, Tint, Tint];

  const day = ramp(high, -9, 16);
  // Under cloud the colour goes out of it, and some of the light.
  const lid = ramp(air.cover, 0.45, 1);
  const heavy = lid * (0.35 + 0.65 * ramp(air.rain, 0.2, 4)) * (0.55 + 0.45 * air.tall);
  const dull = (tint: Tint, much: number): Tint => blend(tint, times(blend([1, 1.03, 1.09], [1, 0.98, 0.95], ramp(high, 8, -2) * 0.7), grey(tint)), much);
  const dim = 1 - 0.18 * lid - 0.42 * heavy;
  // A storm by day is slate overhead, with some green in it, and not the grey of a dull morning.
  const storm = heavy * day;
  const slate = (tint: Tint, much: number): Tint => blend(tint, times(STORM, 0.4 + 2.4 * grey(tint)), much * storm);
  const [top, middle, far, near] = clear.slice(0, 4).map((tint, index) => slate(times(dull(tint, lid * [0.72, 0.78, 0.8, 0.62][index]), dim * mix(1, [1.32, 1.1, 0.94, 0.9][index], lid)), [0.85, 0.6, 0, 0][index])) as Tint[];
  const direct = ramp(high, -1.2, 4) * (1 - ramp(air.cover, 0.4, 0.92)) * (1 - 0.35 * air.veil) * (1 - 0.8 * air.fog);
  const sunny = clear[4];
  // By night clouds are lit from underneath by the towns, and by the moon.
  const moonlight = ramp(moon.high, -3, 20) * moon.lit * (1 - day);
  const bright = blend(blend(blend(sunny, [1, 1, 1], ramp(high, 2, 26) * 0.8), middle, 0.12 + 0.5 * lid), [0.05 + 0.12 * moonlight, 0.062 + 0.14 * moonlight, 0.1 + 0.2 * moonlight], 1 - day);
  const under = blend(times(blend(top, middle, 0.55), 0.8), times(dull(middle, 0.6), 0.68), 0.45 + 0.4 * lid);
  const shade = blend(blend(under, near, 0.16 * (1 - lid) * ramp(high, 14, 0)), [0.02, 0.022, 0.034], (1 - day) * 0.75);
  const haze = blend(blend(far, near, 0.35), times(dull(blend(far, middle, 0.4), 0.7), 1), 0.4 * lid + 0.3 * air.fog);
  return {
    sun: { x: across(sun), y: rises(high), high },
    moon: { x: across(moon), y: rises(moon.high), high: moon.high, lit: moon.lit, phase: moon.phase },
    top, middle, far, near, sunny, bright: times(bright, 1 - 0.3 * heavy), shade: times(shade, 1 - 0.34 * heavy), haze,
    night: 1 - ramp(high, -13, -3), direct, day: day * (1 - 0.3 * lid) * (1 - 0.25 * heavy), storm,
  };
}

const spot = <Spot extends Record<string, number>>(one: Spot, other: Spot, share: number) => Object.fromEntries(Object.keys(one).map((name) => [name, mix(one[name], other[name], share)])) as Spot;
/** From one light to another by a share of the way. */
export const meltLight = (one: Light, other: Light, share: number): Light => ({
  sun: spot(one.sun, other.sun, share),
  // The moon doesn't wane on the way: it's the other one, a little further on.
  moon: { ...spot(one.moon, other.moon, share), phase: other.moon.phase, lit: other.moon.lit },
  top: blend(one.top, other.top, share), middle: blend(one.middle, other.middle, share), far: blend(one.far, other.far, share), near: blend(one.near, other.near, share),
  sunny: blend(one.sunny, other.sunny, share), bright: blend(one.bright, other.bright, share), shade: blend(one.shade, other.shade, share), haze: blend(one.haze, other.haze, share),
  night: mix(one.night, other.night, share), direct: mix(one.direct, other.direct, share), day: mix(one.day, other.day, share), storm: mix(one.storm, other.storm, share),
});

/** The sky as a slope of CSS colours: for the rail, for a browser that can't paint one, and for the moment before the first picture. */
export const slope = ({ top, middle, far, near }: Light) => `linear-gradient(${css(top)}, ${css(middle)} 48%, ${css(blend(far, near, 0.5))} 76%, ${css(times(blend(far, middle, 0.5), 0.62))} 76.3%, ${css(times(middle, 0.4))})`;

/** What the room gets of it. */
export type Inside = {
  /** Where the light comes from, from -1 on the left to 1 on the right, as the theme has it. */
  from: number;
  /** How far a shadow is thrown for each pixel something stands off the wall. */
  throws: number;
  /** The sun itself on the wall, from 0 to 1, and how much of it is gold. */
  sun: number; gold: number;
  /** How far the room has gone dark, from 0 to 1, before anyone's put a lamp on. */
  dark: number;
  /** The grey of a dull day, from 0 to 1. */
  dull: number;
};
export function insideOf(light: Light): Inside {
  const { sun, direct } = light;
  return {
    from: between((sun.x - 0.5) * 2.2, -1, 1),
    throws: between(1 / Math.tan((max(sun.high, 5.5) * Math.PI) / 180), 0.3, 6),
    sun: direct,
    gold: ramp(sun.high, 17, 2),
    dark: ramp(sun.high - light.day * 2, 3.5, -5),
    dull: (1 - direct) * ramp(sun.high, -4, 6),
  };
}

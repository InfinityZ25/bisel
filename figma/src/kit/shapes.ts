/*
 * The arithmetic of what's drawn from data: charts, gauges, liquids. Each gives
 * back an outline for `path`, from the corner of what holds it. Angles are in
 * degrees from the right, with the clock, as in `arc` of an ellipse: up is -90.
 *
 * What the library has already comes from there, so a line here goes where it
 * goes there. Anything else in src/lib that only counts can be imported too:
 * src/lib/plot/shapes has the sankey, the treemap, the web. If it touches the
 * page, the types say so.
 */
import { round } from "./file.ts";

/** `linePath(values, width, base?)`: a line through values that are evenly spaced, already in pixels from the top. With `base`, the area down to it. `ticks(low, high)`: round numbers for an axis. */
export { linePath, ticks } from "../../../src/lib/curve.ts";

/** From one range to another: `scale(0, 40, 200, 0)(10)` is 150. */
export const scale = (from: number, to: number, start: number, end: number) => (value: number) => round(start + ((value - from) / (to - from || 1)) * (end - start));

/** A place on a circle. */
export const onRing = (cx: number, cy: number, r: number, degrees: number): [number, number] => {
  const a = (degrees * Math.PI) / 180;
  return [round(cx + r * Math.cos(a)), round(cy + r * Math.sin(a))];
};

/** Straight from point to point, and back to the first if it's closed. */
export const straight = (points: [number, number][], closed = false) => `${points.map(([x, y], i) => `${i ? "L" : "M"} ${round(x)} ${round(y)}`).join(" ")}${closed ? " Z" : ""}`;

/** Part of a circle as a line. Its thickness is its stroke, and a rounded end its cap. */
export function arcLine(cx: number, cy: number, r: number, from: number, to: number) {
  const full = Math.abs(to - from) >= 360;
  const [x1, y1] = onRing(cx, cy, r, from);
  const [mx, my] = onRing(cx, cy, r, (from + to) / 2);
  const [x2, y2] = onRing(cx, cy, r, to);
  const way = to > from ? 1 : 0;
  // In two halves, so all of it can be said.
  const half = (x: number, y: number) => `A ${r} ${r} 0 0 ${way} ${x} ${y}`;
  return `M ${x1} ${y1} ${half(mx, my)} ${half(x2, y2)}${full ? " Z" : ""}`;
}

/** Part of a ring, or a slice when there's nothing gone from its middle. */
export function band(cx: number, cy: number, outer: number, inner: number, from: number, to: number) {
  const [a, b, c] = [from, (from + to) / 2, to].map((at) => onRing(cx, cy, outer, at)) as [[number, number], [number, number], [number, number]];
  const out = `M ${a.join(" ")} A ${outer} ${outer} 0 0 1 ${b.join(" ")} A ${outer} ${outer} 0 0 1 ${c.join(" ")}`;
  if (inner <= 0) return `${out} L ${cx} ${cy} Z`;
  const [d, e, f] = [to, (from + to) / 2, from].map((at) => onRing(cx, cy, inner, at)) as [[number, number], [number, number], [number, number]];
  return `${out} L ${d.join(" ")} A ${inner} ${inner} 0 0 0 ${e.join(" ")} A ${inner} ${inner} 0 0 0 ${f.join(" ")} Z`;
}

/** A box with corners of its own: top left, top right, bottom right, bottom left. A bar of a chart is round only where it ends. */
export function boxed(x: number, y: number, w: number, h: number, corners: number | [number, number, number, number] = 0) {
  const most = Math.min(w, h) / 2;
  const [a, b, c, d] = (Array.isArray(corners) ? corners : [corners, corners, corners, corners]).map((r) => Math.min(r, corners === 999 ? most : Math.min(w, h))) as [number, number, number, number];
  const turn = (r: number, tx: number, ty: number) => (r ? ` A ${r} ${r} 0 0 1 ${round(tx)} ${round(ty)}` : "");
  return `M ${round(x + a)} ${round(y)} L ${round(x + w - b)} ${round(y)}${turn(b, x + w, y + b)} L ${round(x + w)} ${round(y + h - c)}${turn(c, x + w - c, y + h)} L ${round(x + d)} ${round(y + h)}${turn(d, x, y + h - d)} L ${round(x)} ${round(y + a)}${turn(a, x + a, y)} Z`;
}

/** Chance that always falls the same way: `const next = dice(7)`, and each `next()` is from 0 to 1. */
export function dice(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

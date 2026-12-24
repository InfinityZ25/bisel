import { crisp } from "./scale.js";
import type { Layer } from "./stage.js";
import { fitted } from "./widths.js";

/** A straight line across or down, on whole pixels of the screen so it's as sharp as a border. `at` is its middle. */
export function hairline({ context, ratio }: Layer, way: "across" | "down", at: number, from: number, to: number, color: string, width = 1) {
  const thick = Math.max(1, Math.round(width * ratio)) / ratio;
  const start = crisp(at - thick / 2, ratio);
  context.fillStyle = color;
  if (way === "across") context.fillRect(from, start, to - from, thick);
  else context.fillRect(start, from, thick, to - from);
}

/** The same in dashes: for a limit or a target, never for the lines of a grid. */
export function dashes({ context, ratio }: Layer, way: "across" | "down", at: number, from: number, to: number, color: string, width = 1.5, pattern = [6, 4]) {
  const thick = Math.max(1, Math.round(width * ratio)) / ratio;
  const middle = crisp(at - thick / 2, ratio) + thick / 2;
  context.save();
  context.beginPath();
  context.setLineDash(pattern);
  context.strokeStyle = color;
  context.lineWidth = thick;
  context.lineCap = "butt";
  if (way === "across") {
    context.moveTo(from, middle);
    context.lineTo(to, middle);
  } else {
    context.moveTo(middle, from);
    context.lineTo(middle, to);
  }
  context.stroke();
  context.restore();
}

/** A box with its edges on whole pixels, from one corner to the other however they're given. With `corner`, round at the end away from its base: `end` says which that is. */
export function bar({ context, ratio }: Layer, x0: number, y0: number, x1: number, y1: number, corner = 0, end: "top" | "bottom" | "left" | "right" | "all" = "top") {
  const [left, right] = [crisp(Math.min(x0, x1), ratio), crisp(Math.max(x0, x1), ratio)];
  const [top, bottom] = [crisp(Math.min(y0, y1), ratio), crisp(Math.max(y0, y1), ratio)];
  const [width, height] = [Math.max(1 / ratio, right - left), Math.max(1 / ratio, bottom - top)];
  const round = Math.min(corner, width / 2, end === "all" ? height / 2 : height);
  if (round < 0.5) return context.fillRect(left, top, width, height);
  const [a, b, c, d] = { top: [1, 1, 0, 0], right: [0, 1, 1, 0], bottom: [0, 0, 1, 1], left: [1, 0, 0, 1], all: [1, 1, 1, 1] }[end];
  context.beginPath();
  context.roundRect(left, top, width, height, [a * round, b * round, c * round, d * round]);
  context.fill();
}

/** What's under a line: its colour, a little of it, and less further down. */
export function wash({ context }: Layer, area: Path2D, color: string, top: number, bottom: number, strength = 0.18) {
  context.save();
  const fade = context.createLinearGradient(0, top, 0, bottom);
  fade.addColorStop(0, color);
  // Transparent of the same colour: by way of black it would go grey.
  fade.addColorStop(1, `color-mix(in srgb, ${color} 22%, transparent)`);
  context.globalAlpha *= strength;
  context.fillStyle = fade;
  context.fill(area);
  context.restore();
}

/** A point somebody's reading: a bead of the surface with the line's colour round it. Solid for one that's only there. */
export function bead({ context, ink }: Layer, x: number, y: number, color: string, solid = false, radius = solid ? 3.5 : 4.5) {
  context.beginPath();
  context.arc(x, y, radius + (solid ? 1.5 : 0), 0, Math.PI * 2);
  context.fillStyle = solid ? ink("surface") : color;
  context.fill();
  context.beginPath();
  context.arc(x, y, solid ? radius : radius - 2, 0, Math.PI * 2);
  context.fillStyle = solid ? color : ink("surface");
  context.fill();
}

export type WordsOptions = {
  /** In pixels: 11 is `micro`, 12 `caption`, 13 `small`. */
  size?: number;
  weight?: number;
  color?: string;
  align?: CanvasTextAlign;
  /** Cut short past this many pixels. */
  room?: number;
  /** A rim of the surface round the letters, so they can be read over lines. */
  halo?: boolean;
};
/** Words on the canvas, their middle at `y`. For hundreds of them; a few are better as text on the page, where they can be selected and enlarged. */
export function words({ context, ink }: Layer, text: string, x: number, y: number, { size = 11, weight = 400, color = ink("ink-2"), align = "start", room, halo = false }: WordsOptions = {}) {
  const font = `${weight} ${size}px ${ink.family}`;
  context.font = font;
  context.textAlign = align;
  context.textBaseline = "alphabetic";
  const said = room === undefined ? text : fitted(font, text, room);
  if (!said) return "";
  // By the height of a capital, so it's in the middle to the eye.
  const line = y + size * 0.355;
  if (halo) {
    context.lineWidth = 3;
    context.lineJoin = "round";
    context.strokeStyle = ink("surface");
    context.strokeText(said, x, line);
  }
  context.fillStyle = color;
  context.fillText(said, x, line);
  return said;
}

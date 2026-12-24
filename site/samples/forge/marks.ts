/*
 * What's written on a plate, as a picture for the graphics card. In its red is
 * how far the letters stand out of the iron, and in its green where someone has
 * been over it with a marker.
 */
import { kilos, plateOf } from "./iron.js";

const SIZE = 512;

/** Figures as a hand writes them with a thick marker, in a box one wide and one and a half high. Not a typeface: each is one or two strokes. */
const hand: Record<string, [x: number, y: number][][]> = {
  0: [[[0.55, 0.04], [0.16, 0.3], [0.06, 0.8], [0.2, 1.3], [0.52, 1.46], [0.86, 1.2], [0.94, 0.68], [0.78, 0.2], [0.44, 0.06]]],
  1: [[[0.22, 0.38], [0.48, 0.18], [0.62, 0.02], [0.6, 0.6], [0.56, 1.47]]],
  2: [[[0.1, 0.36], [0.28, 0.08], [0.62, 0.02], [0.84, 0.26], [0.74, 0.62], [0.4, 1.02], [0.06, 1.42], [0.5, 1.38], [0.96, 1.42]]],
  5: [[[0.26, 0.06], [0.2, 0.4], [0.14, 0.68], [0.5, 0.56], [0.84, 0.78], [0.88, 1.14], [0.6, 1.42], [0.08, 1.36]], [[0.24, 0.08], [0.56, 0.08], [0.92, 0.02]]],
};

/** A smooth line through the points, as a hand would go. */
function through(context: CanvasRenderingContext2D, points: [number, number][]) {
  context.beginPath();
  context.moveTo(...points[0]);
  for (let index = 0; index < points.length - 1; index++) {
    const [before, from, to, after] = [points[index - 1] ?? points[index], points[index], points[index + 1], points[index + 2] ?? points[index + 1]];
    context.bezierCurveTo(from[0] + (to[0] - before[0]) / 6, from[1] + (to[1] - before[1]) / 6, to[0] - (after[0] - from[0]) / 6, to[1] - (after[1] - from[1]) / 6, ...to);
  }
  context.stroke();
}

/** Written with a marker, round a middle, so high. */
function written(context: CanvasRenderingContext2D, text: string, x: number, y: number, high: number) {
  const unit = high / 1.5;
  const widths = [...text].map((figure) => (figure === "." ? 0.42 : figure === "1" ? 0.86 : 1.16));
  let at = x - (widths.reduce((sum, wide) => sum + wide, 0) * unit) / 2;
  [...text].forEach((figure, index) => {
    context.save();
    context.translate(at + unit * 0.08, y - high / 2);
    context.rotate((((index * 37 + text.length * 11) % 7) - 3) * 0.012);
    context.scale(unit, unit);
    context.lineWidth = 0.215;
    if (figure === ".") through(context, [[0.12, 1.4], [0.15, 1.42]]);
    else hand[figure]?.forEach((stroke) => through(context, stroke));
    context.restore();
    at += widths[index] * unit;
  });
}

/** Letters round the middle, their feet towards it. */
function round(context: CanvasRenderingContext2D, text: string, radius: number, middle: number, apart: number) {
  const wide = [...text].map((letter) => (context.measureText(letter).width + apart) / radius);
  let angle = middle - wide.reduce((sum, each) => sum + each, 0) / 2;
  [...text].forEach((letter, index) => {
    context.save();
    context.rotate(angle + wide[index] / 2);
    context.fillText(letter, 0, -radius);
    context.restore();
    angle += wide[index];
  });
}

/** The letters and the marker on one plate, seen from the front. */
export function markOf(kg: number): HTMLCanvasElement {
  const { radius } = plateOf(kg);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = SIZE;
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#000";
  context.fillRect(0, 0, SIZE, SIZE);
  // What's added up stays in its own colour.
  context.globalCompositeOperation = "lighter";
  context.lineCap = context.lineJoin = "round";
  context.textAlign = "center";
  context.textBaseline = "middle";
  const small = radius < 0.11;
  const half = SIZE / 2;
  // Halfway between the hub and the lip.
  const [hub, lip] = [small ? 0.041 : 0.056, radius - Math.max(0.016, radius * 0.14) - 0.01];
  const [between, room] = [((hub + lip) / 2 / radius) * half, ((lip - hub) / radius) * half];
  const family = getComputedStyle(document.documentElement).fontFamily;
  context.save();
  context.translate(half, half);
  context.fillStyle = "#f0f";
  const high = room * (small ? 0.86 : 0.74);
  context.font = `700 ${high}px ${family}`;
  round(context, kilos(kg), between, 0, 0);
  context.fillStyle = "#f00";
  if (!small) {
    context.font = `600 ${high * 0.42}px ${family}`;
    context.save();
    context.rotate(Math.PI);
    round(context, "FORGE  KG", between, 0, high * 0.09);
    context.restore();
    // A bar cast on either side, where they'd put the founder's name.
    for (const side of [-1, 1]) {
      context.beginPath();
      context.strokeStyle = "#f00";
      context.lineWidth = room * 0.09;
      context.arc(0, 0, between, (side < 0 ? Math.PI : 0) - 0.34, (side < 0 ? Math.PI : 0) + 0.34);
      context.stroke();
    }
  }
  context.restore();
  context.strokeStyle = "#0f0";
  written(context, kilos(kg), half, half - between, high * 1.02);
  return canvas;
}

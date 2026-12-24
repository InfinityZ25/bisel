/*
 * Asleep at the wheel, which this car doesn't mind. The lids come down, what's
 * left between them is a long exposure, and whatever has a lamp on it goes by
 * as a line. Awake, none of this is here.
 */
import { fade, type Palette } from "./palette.js";
import type { Eye } from "./view.js";

/** The lines of light: which way each runs from where the road disappears, how fast, how thick, and whose lamp it is. */
const lines = Array.from({ length: 34 }, (_, index) => {
  const chance = (by: number) => Math.abs(Math.sin((index + 1) * by) * 43758.5453) % 1;
  // The lamps coming the other way are on the left, and our own side has tail lights on it. High up they're street lamps.
  const high = index % 3 === 0;
  const left = chance(12.9898) < 0.55;
  const angle = high ? -0.16 - chance(78.233) * 0.5 : 0.1 + chance(78.233) * 0.5;
  return { angle: left ? Math.PI - angle : angle, pace: 0.5 + chance(37.719) * 0.8, from: chance(93.989), thick: 0.6 + chance(51.31) * 1.6, tone: (high ? "pane" : left ? "head" : index % 5 === 1 ? "lamp" : "tail") as "pane" | "head" | "lamp" | "tail" };
});

export function streaks(pen: CanvasRenderingContext2D, eye: Eye, palette: Palette, much: number, time: number) {
  const reach = Math.hypot(eye.width, eye.height) * 0.8;
  pen.lineCap = "round";
  for (const { angle, pace, from, thick, tone } of lines) {
    const at = (from + time * pace) % 1;
    // Slow and thin far off, and gone in an instant near by.
    const [near, far] = [(at ** 2.6) * reach, Math.min(1, at + 0.34) ** 2.6 * reach];
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    pen.globalAlpha = much * Math.min(1, at * 5) * 0.85;
    const [x0, y0, x1, y1] = [eye.cx + cos * near, eye.horizon + sin * near, eye.cx + cos * far, eye.horizon + sin * far];
    const run = pen.createLinearGradient(x0, y0, x1, y1);
    run.addColorStop(0, fade(palette[tone], 0));
    run.addColorStop(0.75, fade(palette[tone], 0.75));
    run.addColorStop(1, fade(palette.head, 0.95));
    pen.strokeStyle = run;
    pen.lineWidth = thick * (0.5 + at * 5);
    pen.beginPath();
    pen.moveTo(x0, y0);
    pen.lineTo(x1, y1);
    pen.stroke();
  }
  pen.globalAlpha = 1;
}

const LASHES = 14;
/** Two lids, each with a soft edge. Shut as far as they go, there's still a slit. By day the sun comes through them, as it does. */
export function lids(pen: CanvasRenderingContext2D, eye: Eye, much: number, calm: boolean, night: boolean) {
  const { width, height, cx, horizon } = eye;
  const skin = night ? "0 0 0" : "38 15 9";
  if (calm) {
    pen.fillStyle = `rgb(${skin} / ${0.94 * much})`;
    pen.fillRect(0, 0, width, height);
    return;
  }
  const ease = much * much * (3 - 2 * much);
  const slit = [horizon - height * 0.17, horizon + height * 0.21];
  const bow = height * 0.2;
  for (const [index, way] of [1, -1].entries()) {
    const open = index ? height * 1.5 : -height * 0.5;
    const edge = open + (slit[index] - open) * ease;
    // In many thin goes, so that it ends in something softer than a line.
    for (let go = 0; go <= LASHES; go++) {
      const y = edge + way * height * 0.075 * (1 - go / LASHES);
      pen.fillStyle = `rgb(${skin} / ${(go === LASHES ? 0.99 : 0.17) * Math.min(1, much * 3)})`;
      pen.beginPath();
      pen.moveTo(-10, y + way * bow);
      pen.quadraticCurveTo(cx, y - way * bow, width + 10, y + way * bow);
      pen.lineTo(width + 10, index ? height + 10 : -10);
      pen.lineTo(-10, index ? height + 10 : -10);
      pen.fill();
    }
  }
}

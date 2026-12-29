/*
 * The dust that lies on everything here. It has lain there since the last sale,
 * and gets up when the table is struck: a line of it from under each thing, as
 * the blow gets there, and off with the draught, away from the window.
 */
import { everyFrame } from "@bisel/react";

/** The lower edge of something that jumped: where it is, how long after the blow, and how hard. What hangs lets it fall. */
export type Edge = { x: number; y: number; wide: number; after: number; much: number; hangs?: boolean };
type Fleck = { x: number; y: number; vx: number; vy: number; size: number; wait: number; age: number; life: number; shown: number; soft: boolean };

/** Never more than this many at once, however much there is to jump. */
const MOST = 340;
const { random, min, max, hypot, exp, PI } = Math;
const within = (low: number, high: number) => low + random() * (high - low);

export function createDust(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext("2d")!;
  const puff = document.createElement("canvas");
  let flecks: Fleck[] = [];
  let [width, height] = [0, 0];
  /** In the evening it's only seen where the lamp catches it. */
  let lamp: { x: number; y: number } | null = null;

  /** Before it's needed: at the blow itself there's enough to do. */
  function ready(color: string, light: typeof lamp) {
    lamp = light;
    [width, height] = [canvas.clientWidth, canvas.clientHeight];
    const fine = max(1, min(devicePixelRatio, Math.sqrt(1.6e6 / max(1, width * height))));
    [canvas.width, canvas.height] = [Math.round(width * fine), Math.round(height * fine)];
    pen.setTransform(fine, 0, 0, fine, 0, 0);
    pen.fillStyle = color;
    puff.width = puff.height = 64;
    const soft = puff.getContext("2d")!;
    const fade = soft.createRadialGradient(32, 32, 0, 32, 32, 32);
    // The same colour, thinner and thinner.
    [1, 0.72, 0.3, 0].forEach((much, index) => fade.addColorStop(index / 3, `color-mix(in srgb, ${color} ${much * 100}%, transparent)`));
    soft.fillStyle = fade;
    soft.fillRect(0, 0, 64, 64);
    // Once each, so thin that nobody sees it: the first of anything takes longest.
    canvas.style.visibility = "visible";
    pen.globalAlpha = 0.004;
    pen.drawImage(puff, 0, 0);
    pen.arc(20, 20, 2, 0, 2 * PI);
    pen.fill();
  }

  function step(seconds: number) {
    pen.clearRect(0, 0, width, height);
    flecks = flecks.filter((each) => each.age < each.life);
    const slower = exp(-3.4 * seconds);
    for (const each of flecks) {
      if ((each.wait -= seconds) > 0) continue;
      each.age += seconds;
      // What it was thrown with is soon spent, and then there's only the draught, and its own small weight.
      each.vx = (each.vx + 46) * slower - 46;
      each.vy = (each.vy - (each.soft ? 4 : 34)) * slower + (each.soft ? 4 : 34);
      each.x += each.vx * seconds;
      each.y += each.vy * seconds;
      const left = max(0, 1 - each.age / each.life);
      pen.globalAlpha = each.shown * min(1, each.age * 24) * left ** 1.3 * (lamp ? 0.3 + 0.9 * exp(-hypot(each.x - lamp.x, each.y - lamp.y) / 420) : 1);
      if (each.soft) {
        const size = each.size * (1 + 1.9 * (1 - left ** 2));
        pen.drawImage(puff, each.x - size, each.y - size * 0.6, size * 2, size * 1.2);
        continue;
      }
      pen.beginPath();
      pen.arc(each.x, each.y, each.size, 0, 2 * PI);
      pen.fill();
    }
    if (!flecks.length) canvas.style.visibility = "hidden";
    return flecks.length > 0;
  }

  return {
    ready,
    /** All of it at once: under what was struck, and then under each of the others. */
    rise(at: { x: number; y: number }, edges: Edge[], much: number) {
      if (!much) return;
      const made: Fleck[] = [];
      const add = (part: Pick<Fleck, "x" | "y" | "vx" | "vy" | "wait" | "soft">, much: number, lasts = 1) =>
        made.push({ ...part, age: 0, size: part.soft ? within(11, 26) * (0.6 + 0.4 * much) : within(0.7, 1.7) + (random() < 0.15 ? 0.9 : 0), life: lasts * (part.soft ? within(0.8, 1.35) : within(0.8, 1.5)), shown: (part.soft ? 0.26 : 0.9) * min(1, 0.5 + much * 0.6) });
      // Under the hammer it goes out flat, both ways, as from a book that's shut.
      for (let count = 0; count < 96; count++) {
        const [way, soft] = [count % 2 ? 1 : -1, count % 3 === 0];
        add({ x: at.x + way * within(20, 50), y: at.y + within(-6, 26), vx: way * within(120, soft ? 460 : 820), vy: within(-110, 50), wait: 0, soft }, 1);
      }
      // And under everything else in a line, along the whole of it.
      const long = edges.reduce((sum, { wide, much }) => sum + min(wide, 420) * much, 0) || 1;
      for (const { x, y, wide, after, much: high, hangs } of edges) {
        const count = Math.round(hangs ? 34 : min(max(6, wide / 9), ((MOST - 130) * min(wide, 420) * high) / long));
        for (let each = 0; each < count; each++) {
          const soft = !hangs && each % 3 === 0;
          add({ x: x + ((each + random()) / count) * wide, y: y + within(-3, 3), vx: (x + wide / 2 < at.x ? -1 : 1) * within(0, 70) * high, vy: hangs ? within(10, 90) : -within(10, soft ? 50 : 170) * high, wait: after / 1000 + within(0.03, hangs ? 0.6 : 0.09), soft }, high, hangs ? 1.7 : 1);
        }
      }
      flecks = made.filter(() => random() < much);
      if (!flecks.length) return;
      canvas.style.visibility = "visible";
      everyFrame(step);
    },
    stop() { flecks = []; },
  };
}

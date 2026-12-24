/*
 * The small windows: pictures painted once, by the same card that paints the
 * large one, in between two pictures of it. They wait their turn, one at a time,
 * so that ten of them don't hold up anybody's hand.
 */
import { airAt, snowAt } from "../model/weather.js";
import type { Town } from "../model/island.js";
import { run, type Mover } from "../show/loop.js";
import { lightOf, slope } from "../sky/light.js";
import { painter, type Outside } from "../sky/paint.js";

const waiting = new Map<HTMLCanvasElement, Outside>();
let hosts = 0;
let wake = () => {};
/** The large window paints them while it's there, so that nothing small is ever seen in it. */
export function hostStills(nudge: () => void): () => void {
  hosts++;
  wake = nudge;
  return () => {
    hosts--;
    wake = () => {};
    if (waiting.size) run(alone);
  };
}
/** Paints the next, if there is one. */
export function paintStill(): boolean {
  const [next] = waiting;
  if (!next) return false;
  waiting.delete(next[0]);
  if (next[0].isConnected) painter()?.still(...next);
  return true;
}
const alone: Mover = () => {
  if (hosts || !waiting.size) return false;
  if (painter()?.done() ?? true) paintStill();
  return waiting.size > 0;
};
/** Asks for a picture of a town at an hour. Until it's there, and where it can't be, there's a slope of the same colours. */
export function askStill(canvas: HTMLCanvasElement, town: Town, at: number): () => void {
  const air = airAt(town, at);
  const light = lightOf(at, air);
  canvas.style.backgroundImage = slope(light);
  waiting.set(canvas, { at, air, light, view: town.view, lying: snowAt(town, at) });
  if (hosts) wake();
  else run(alone);
  return () => void waiting.delete(canvas);
}


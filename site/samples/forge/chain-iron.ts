/* The chain, drawn once with the same card and light as the bar, and then it's a picture: nothing of it runs. */
import type { Week } from "./body.js";
import { makeMetal } from "./metal.js";
import { chain } from "./smithy.js";

/** Pixels on every side, for the light round what's hot. The same as in pages.css. */
const AIR = 28;
/** Whether there was anything to draw it with. */
export function castChain(canvas: HTMLCanvasElement, weeks: readonly Week[], day: boolean, sun: number): boolean {
  const [width, height] = [canvas.clientWidth, canvas.clientHeight];
  if (!width || !height) return false;
  const fine = Math.min(3, Math.max(2, devicePixelRatio || 1));
  const room = document.createElement("canvas");
  [room.width, room.height] = [Math.round(width * fine), Math.round(height * fine)];
  const metal = makeMetal(room);
  if (!metal) return false;
  metal.dress(day, sun);
  const size = { width, height };
  const { laid, lamp, view } = chain(weeks.map(({ state }) => state), { width: width - 2 * AIR, height: height - 2 * AIR });
  view.middle = { x: view.middle.x + AIR, y: view.middle.y + AIR };
  metal.beside(laid, lamp, view, { x: 0, y: 0, width, height }, size, 1);
  [canvas.width, canvas.height] = [room.width, room.height];
  canvas.getContext("2d")!.drawImage(room, 0, 0);
  metal.end();
  return true;
}

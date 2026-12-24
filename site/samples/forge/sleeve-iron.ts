/*
 * What's on one end of a bar, cast: the same iron, by the same light, as what
 * one lifts. Each is drawn once, and then it's a picture and nothing of it
 * runs. They're asked for by the dozen, so one card draws them all, one after
 * the other between frames, and is let go of when nobody has asked for a while.
 */
import { plateOf, SLEEVE } from "./iron.js";
import { makeMetal, type Metal } from "./metal.js";
import { cameraFrom, project, type Camera, type Point, type Stage } from "./pose.js";
import { makeSwing } from "./swing.js";

/** Metres of bar behind the plates: enough of it to be seen past the largest. */
const BEHIND = 0.27;
const HIGHEST = plateOf(25).radius;
/** How many are remembered, for when the same page is opened again. */
const MANY = 80;
/** Milliseconds of one turn that are spent on them, and until the card is let go of. */
const [TURN, IDLE] = [5, 6000];

/** What's asked for. `air` is what the picture has round it on every side, for the light. */
export type Order = { canvas: HTMLCanvasElement; stack: readonly number[]; heat: number; day: boolean; sun: number; air: number; then: (made: boolean) => void };

/** From a little round the end, so that each plate shows a face and an edge, and as large as the largest plate allows. */
export function sleeveCamera({ width, height }: Stage, air: number): Camera {
  const camera = cameraFrom(48, 11, [0.06, 0, 0], 2.3);
  const spot = (at: Point) => project(camera, at);
  const wide = spot([-BEHIND, 0, 0]).x - spot([SLEEVE, 0, 0]).x;
  const high = 2 * HIGHEST * spot([0.02, 0, 0]).scale * 1.03;
  camera.zoom = Math.min((width - 2 * air) / wide, (height - 2 * air) / high);
  camera.middle = { x: width / 2 - (spot([SLEEVE, 0, 0]).x + spot([-BEHIND, 0, 0]).x) / 2, y: height / 2 - spot([0.02, 0, 0]).y };
  return camera;
}

let card: { metal: Metal; room: HTMLCanvasElement } | null | undefined;
let idle: ReturnType<typeof setTimeout> | undefined;
let waiting: Order[] = [];
let going = false;
const made = new Map<string, HTMLCanvasElement>();

const sizeOf = ({ canvas }: Order): Stage => ({ width: canvas.clientWidth, height: canvas.clientHeight });
const fine = () => Math.min(3, Math.max(2, devicePixelRatio || 1));
const keyOf = (order: Order) => [order.stack.join(" "), order.heat.toFixed(2), order.day, order.sun, ...Object.values(sizeOf(order)), fine()].join("|");

function cast(order: Order): HTMLCanvasElement | null {
  card ??= (() => {
    const room = document.createElement("canvas");
    const metal = makeMetal(room);
    return metal && { metal, room };
  })();
  if (!card) return null;
  const { metal, room } = card;
  const { stack, heat, day, sun, air } = order;
  const { width, height } = sizeOf(order);
  const [wide, high] = [Math.round(width * fine()), Math.round(height * fine())];
  if (room.width !== wide || room.height !== high) [room.width, room.height] = [wide, high];
  metal.dress(day, sun);
  const swing = makeSwing();
  swing.match(stack, { instant: true });
  metal.draw({ lift: 0, lean: 0, casts: swing.casts(() => heat), fire: heat, time: 3, alone: true }, sleeveCamera({ width, height }, air), { width, height }, 0);
  const picture = document.createElement("canvas");
  [picture.width, picture.height] = [wide, high];
  const context = picture.getContext("2d")!;
  context.drawImage(room, 0, 0);
  // The light goes further than the picture does, so it's gone before it gets there.
  context.globalCompositeOperation = "destination-in";
  for (const [x, y, long] of [[wide, 0, wide], [0, high, high]]) {
    const fade = context.createLinearGradient(0, 0, x, y);
    const part = Math.min(0.5, (air * fine()) / long);
    [0, 0.25, 0.5, 0.75, 1].forEach((step) => {
      const seen = `rgb(0 0 0 / ${step * step * (3 - 2 * step)})`;
      fade.addColorStop(step * part, seen);
      fade.addColorStop(1 - step * part, seen);
    });
    context.fillStyle = fade;
    context.fillRect(0, 0, wide, high);
  }
  return picture;
}

function serve(order: Order, picture: HTMLCanvasElement | null) {
  if (picture) {
    [order.canvas.width, order.canvas.height] = [picture.width, picture.height];
    order.canvas.getContext("2d")!.drawImage(picture, 0, 0);
  }
  order.then(picture !== null);
}
function work() {
  const until = performance.now() + TURN;
  do {
    const order = waiting.shift()!;
    if (!order.canvas.isConnected || !order.canvas.clientWidth) continue;
    const key = keyOf(order);
    const picture = made.get(key) ?? cast(order);
    if (picture && !made.has(key)) {
      if (made.size >= MANY) made.delete(made.keys().next().value!);
      made.set(key, picture);
    }
    serve(order, picture);
  } while (waiting.length && performance.now() < until);
  going = waiting.length > 0;
  if (going) setTimeout(work, 8);
  clearTimeout(idle);
  idle = setTimeout(() => {
    card?.metal.end();
    // Where there's no card there won't be one later.
    if (card) card = undefined;
  }, IDLE);
}

/** Now, if it has been made before, and otherwise as soon as there's time. What comes back takes the order back. */
export function orderSleeve(order: Order): () => void {
  const ready = made.get(keyOf(order));
  if (ready) serve(order, ready);
  else {
    waiting.push(order);
    if (!going) {
      going = true;
      setTimeout(work, 8);
    }
  }
  return () => void (waiting = waiting.filter((each) => each !== order));
}

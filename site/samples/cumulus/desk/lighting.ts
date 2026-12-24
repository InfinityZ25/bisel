/*
 * The light in the room: a few large soft pictures laid over it, which are only
 * ever moved and faded, and the shadow under each card. The browser draws them
 * once and the graphics card does the rest, so an hour costs a handful of
 * transforms.
 */
import { between, max, min, mix, ramp, sin } from "../model/maths.js";
import { onShow, redraw, show, type Show } from "../show/clock.js";
import { onBeat } from "../window/pane.js";

type Spot = { x: number; y: number };
/** The middle of whatever stands on the desk, and of the lamp over it, in pixels of the desk. They're measured when its size changes, and never while time goes by. */
const standing = new Map<HTMLElement, Spot>();
let lampAt: Spot = { x: 0, y: 0 };
let watcher: ResizeObserver | undefined;
function measure() {
  const [first] = standing.keys();
  const desk = first?.closest(".cumulus-desk");
  if (!desk) return;
  const zero = desk.getBoundingClientRect();
  const hangs = desk.querySelector(".cumulus-lamp")?.getBoundingClientRect();
  // In the rooms where it isn't seen it hangs over the edge.
  lampAt = hangs?.height ? { x: hangs.left - zero.left, y: hangs.bottom - zero.top } : { x: zero.width * 0.6, y: -60 };
  for (const [element, spot] of standing) {
    const box = element.getBoundingClientRect();
    [spot.x, spot.y] = [box.left - zero.left + box.width / 2, box.top - zero.top + box.height / 2];
  }
  redraw(true);
}

/** Whatever stands on the desk throws two shadows, a soft one and one right under it. `high` is how far it stands off it. */
export function throwShade(element: HTMLElement, far: HTMLElement, near: HTMLElement, high: number) {
  const spot: Spot = { x: 0, y: 0 };
  standing.set(element, spot);
  watcher ??= new ResizeObserver(measure);
  watcher.observe(element);
  const draw = ({ inside, lamp }: Show) => {
    // The window's behind the desk: whatever stands on it throws its shadow towards us, and away from the sun.
    const long = min(15, inside.throws * 2.7 * high);
    // And away from the lamp, once there's no sun to outshine it.
    const lit = lamp * (1 - inside.sun) * inside.dark;
    const aside = mix(-inside.from * long * 1.2, between((spot.x - lampAt.x) / 600, -1, 1) * 10 * high, lit);
    const down = mix(long * 0.8, between((spot.y - lampAt.y) / 600, 0.1, 1) * 8 * high, lit);
    far.style.transform = `translate3d(${(aside * 1.9).toFixed(1)}px, ${(4 + down * 2).toFixed(1)}px, 0)`;
    near.style.transform = `translate3d(${aside.toFixed(1)}px, ${(1 + down).toFixed(1)}px, 0)`;
    // The further from the lamp, the less of one.
    const share = lit * between(1.25 - Math.hypot(spot.x - lampAt.x, spot.y - lampAt.y) / 1500, 0.35, 1);
    far.style.opacity = max(inside.sun * mix(0.75, 1, inside.gold), share * 0.8).toFixed(3);
    near.style.opacity = (0.4 + 0.6 * max(inside.sun, share)).toFixed(3);
  };
  return { draw, forget: () => (watcher?.unobserve(element), void standing.delete(element)) };
}

/** The layers, by what they're called in the markup. */
const names = ["noon", "early", "night", "lamp", "white", "gold", "leaves", "flash"] as const;
type Layers = Partial<Record<(typeof names)[number], HTMLElement>>;

/** Lights the room from the layers inside an element. There can be more than one: the bars have a light of their own over them. */
export function lightRoom(root: HTMLElement): () => void {
  const layers: Layers = {};
  for (const name of names) layers[name] = root.querySelector<HTMLElement>(`[data-light="${name}"]`) ?? undefined;
  const fade = (name: (typeof names)[number], much: number) => {
    const layer = layers[name];
    if (layer) layer.style.opacity = between(much, 0, 1).toFixed(3);
  };
  let sway = 0;
  const beams = [layers.white, layers.gold];
  const draw = ({ inside, strike, here, lamp }: Show) => {
    const { sun, gold, dark, dull, from, throws } = inside;
    fade("noon", (0.16 + 0.84 * sun) * (1 - gold) * (1 - dark) + 0.5 * dull * (1 - gold));
    fade("early", gold * (0.35 + 0.65 * sun) * (1 - 0.8 * dark));
    fade("night", dark);
    // By day it's on, and that's all one can say for it.
    fade("lamp", lamp * mix(0.45, 1, dark));
    fade("white", sun * (1 - gold));
    fade("gold", sun * gold);
    fade("flash", strike.much * 0.75);
    // As the sun goes down its light reaches further into the room, and thins.
    const reach = mix(0.6, 1.9, ramp(throws, 0.4, 5));
    const lean = -from * mix(24, 46, ramp(throws, 0.4, 5));
    for (const beam of beams) if (beam) beam.style.transform = `skewX(${lean.toFixed(2)}deg) scaleY(${reach.toFixed(3)})`;
    fade("leaves", sun * (1 - 0.6 * here.air.fog));
    if (layers.leaves) layers.leaves.style.transform = `translate3d(${(Math.tan((lean * Math.PI) / 180) * 150 * reach).toFixed(1)}px, 0, 0) rotate(${sway.toFixed(2)}deg)`;
  };
  let time = 0;
  const stop = [
    onShow(draw),
    onBeat((seconds) => {
      const { inside, strike, here: { air } } = show;
      if (strike.much > 0 || layers.flash?.style.opacity !== "0.000") fade("flash", strike.much * 0.75);
      if (inside.sun < 0.02 || !layers.leaves) return;
      // A branch outside, between the sun and us.
      time += seconds * (0.7 + max(0, air.wind) / 26);
      sway = (sin(time) * 0.7 + sin(time * 2.3 + 1) * 0.3) * min(5, 0.5 + air.wind * 0.07) - between(air.u / 14, -4, 4);
      draw(show);
    }),
  ];
  return () => stop.forEach((each) => each());
}

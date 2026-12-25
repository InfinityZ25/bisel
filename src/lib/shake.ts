import { feelOf } from "./feel.js";

export type ShakeOptions = {
  /** From 0 to 1. A tap on the table is .2, a crash is 1. */
  strength?: number;
  /** Which way it was hit from, in degrees: 0 from the right, 90 from below. Without it, every way at once. */
  angle?: number;
  /** Milliseconds until it's still. */
  duration?: number;
};

const { PI, sin, cos, exp, min, max } = Math;
const round = (value: number) => Math.round(value * 1000) / 1000;

/** A wandering line between -1 and 1 that never jumps: a value dealt to every whole number, and a smooth way from one to the next. */
const dealt = (at: number) => (((sin(at * 127.1) * 43758.5453) % 1) + 1) % 1 * 2 - 1;
function wander(at: number) {
  const whole = Math.floor(at);
  const on = at - whole;
  return dealt(whole) + (dealt(whole + 1) - dealt(whole)) * on * on * (3 - 2 * on);
}

/** Pictures for the graphics card to go through by itself: what it looks like at each moment, sixty times a second. `left` goes from 1 to 0, slowly at first, so that it ends where it began. */
function film<T>(duration: number, at: (time: number, left: number) => T): T[] {
  const all = Math.ceil(duration / 16);
  return Array.from({ length: all + 1 }, (_, index) => at((index / all) * duration, 1 - (index / all) ** 4));
}

/** Plays it over whatever the element already does with that. Alone it's left to the graphics card; two at once have to be added up. */
function play(element: Element, property: "translate" | "scale" | "transform", duration: number, frames: string[]) {
  const id = `bisel-${property}`;
  const busy = getComputedStyle(element)[property] !== "none" || element.getAnimations().some((each) => each.id === id && each.playState === "running");
  // It may begin a frame later. Hit again meanwhile, it would stand still for that frame.
  return element.animate({ [property]: frames }, { id, duration, fill: "backwards", composite: busy ? "add" : "replace" });
}

/** What's in the middle of being shaken: how much is left in it, and how it got there. */
type Shaken = {
  /** As it was the last time it was hit, and how strong it got. */
  from: number;
  peak: number;
  hit: number;
  lasts: number;
  /** Where in the wandering line it is. */
  seed: number;
  began: number;
  /** The pushes it's still swinging from. */
  pushes: { at: number; across: number; down: number }[];
  running: Animation[];
  parts?: Part[];
  release?: () => void;
};
const shaken = new WeakMap<Element, Shaken>();
/** Milliseconds from still to the full strength of a blow. In one frame it would be a jump. */
const RISE = 34;
const leftOf = ({ from, peak, hit, lasts }: Shaken, now: number) => {
  const gone = now - hit;
  return gone < RISE ? from + ((peak - from) * gone) / RISE : max(0, peak * (1 - (gone - RISE) / (lasts - RISE)));
};

/** How far it's thrown at the most, in pixels and in degrees, and how often it changes its mind in a second. */
type Reach = { far: number; tilt: number; often: number };
/** Where it is at one moment. */
type Moment = { x: number; y: number; turn: number; much: number };

function hit(key: Element, { strength = 0.5, angle, duration }: ShakeOptions, { far, tilt, often }: Reach, start: (state: Shaken) => void, show: (state: Shaken, moments: Moment[]) => Animation[]) {
  const much = feelOf("shake") * min(1, strength);
  if (!much) return;
  const now = performance.now();
  const before = shaken.get(key);
  const from = before ? leftOf(before, now) : 0;
  const peak = min(1, from + much);
  const state: Shaken = {
    from, peak, hit: now, seed: before?.seed ?? Math.random() * 900, began: before?.began ?? now,
    lasts: max(duration ?? 240 + 620 * peak, before && duration === undefined ? before.lasts - (now - before.hit) : 0),
    pushes: before?.pushes.filter((push) => now - push.at < 600) ?? [],
    running: [], parts: before?.parts, release: before?.release,
  };
  if (angle !== undefined) state.pushes.push({ at: now, across: -cos((angle * PI) / 180) * much ** 2, down: -sin((angle * PI) / 180) * much ** 2 });
  if (!before) start(state);
  shaken.set(key, state);
  const moments = film(state.lasts, (time, still): Moment => {
    const at = now + time;
    // Squared, so a light tap hardly moves it, and it wears off softly.
    const left = leftOf(state, at) ** 2;
    const line = ((at - state.began) / 1000) * often + state.seed;
    const loose = angle === undefined ? 1 : 0.4;
    let [x, y] = [wander(line) * left * loose, wander(line + 311) * left * loose * 0.8];
    for (const push of state.pushes) {
      const gone = at - push.at;
      const swing = still * 1.5 * sin(gone / 26) * exp(-gone / 95);
      x += push.across * swing;
      y += push.down * swing;
    }
    return { x: x * far, y: y * far, turn: wander(line * 0.8 + 577) * left * tilt, much: left };
  });
  // What it was doing goes first, or the new one would be added to it, and the graphics card can't do that by itself.
  before?.running.forEach((animation) => animation.cancel());
  state.running = show(state, moments);
  void Promise.allSettled(state.running.map((animation) => animation.finished)).then(() => {
    if (shaken.get(key) !== state) return;
    shaken.delete(key);
    state.release?.();
  });
}

/** Shakes one thing, as if it had been hit. Hit again while it shakes, the two add up. */
export function shake(element: Element | null | undefined, options: ShakeOptions = {}) {
  if (!element) return;
  // Heavy things move little for their size, and small ones can't move far.
  const { width, height } = element.getBoundingClientRect();
  const size = min(width, height);
  hit(element, options, { far: min(20, 7 + size * 0.05), tilt: min(5, 240 / (max(width, height) + 1)), often: 15 }, () => {}, (state, moments) => [
    play(element, "transform", state.lasts, moments.map(({ x, y, turn }) => `translate(${round(x)}px, ${round(y)}px) rotate(${round(turn)}deg)`)),
  ]);
}

/** What the page takes for the screen: what's marked with data-screen, or the body. */
export const screenOf = (): HTMLElement => document.querySelector<HTMLElement>("[data-screen]") ?? document.body;

/** From how many screens high something is moved in parts. */
const TALL = 1.5;
/** Whether all there is to it are boxes that can be moved without it. Words of its own, a drawing or a link in a line can't be. */
const onlyHolds = (element: Element) =>
  element.childElementCount > 0 && [...element.childNodes].every((node) => (node instanceof Element ? node instanceof HTMLElement && getComputedStyle(node).display !== "inline" : node.nodeType !== Node.TEXT_NODE || !node.nodeValue!.trim()));

/** A piece of the screen that can be moved as a whole, and how far the screen's middle is from the point it turns about. */
type Part = { element: HTMLElement; x: number; y: number };

/**
 * What has to be moved for the whole screen to move. Moving the body would do,
 * but an element that's moved becomes the place its position: fixed is measured
 * from, so on a scrolled page a bar at the bottom would leap a page away. So
 * whatever has such a thing in it is left alone, and its parts are moved
 * instead, each on its own and all alike. What's in the top layer, a dialog or
 * a menu, isn't in anything, and moves by itself too.
 *
 * The same goes for what's much taller than the screen. What moves is made one
 * picture first, with everything in it, seen or not: for a long page that held
 * Safari up for a fifth of a second at every blow.
 */
function partsOf(screen: HTMLElement) {
  const split = new Set<Element>();
  const apart = ":modal, [popover]:popover-open";
  const look = (parent: Element) => {
    for (const element of parent.children) {
      // Nearly everything has a parent to be measured from. Without one it's fixed, not drawn, or only a wrapper.
      if (element instanceof HTMLElement && element.offsetParent === null) {
        const { display, position, opacity } = getComputedStyle(element);
        if (display === "none" || opacity === "0" || element.matches(apart)) continue;
        if (display === "contents") split.add(element);
        else if (position === "fixed") for (let over = element.parentElement; over && !split.has(over) && screen.contains(over); over = over.parentElement) split.add(over);
      }
      if (element instanceof HTMLElement) look(element);
    }
  };
  look(screen);
  const boxes: HTMLElement[] = [document.documentElement];
  const found: HTMLElement[] = [];
  /** Whether something in it is placed by what's outside of it: that would leap too. */
  const reaches = (element: Element, depth = 0): boolean =>
    [...element.children].some((child) => {
      const { position } = getComputedStyle(child);
      return position === "absolute" || (position === "static" && depth < 6 && reaches(child, depth + 1));
    });
  const take = (element: HTMLElement) => {
    const box = element.getBoundingClientRect();
    const free = !split.has(element);
    if (free && (box.bottom <= 0 || box.top >= innerHeight || box.right <= 0 || box.left >= innerWidth || !box.width || element.matches(apart))) return;
    const whole = free && !(box.height > innerHeight * TALL && onlyHolds(element));
    if (whole && (element === screen || getComputedStyle(element).position !== "static" || !reaches(element))) return void found.push(element);
    if (!whole && /auto|scroll/.test(getComputedStyle(element).overflowY)) boxes.push(element);
    for (const child of element.children) if (child instanceof HTMLElement) take(child);
  };
  take(screen);
  document.querySelectorAll<HTMLElement>(apart).forEach((element) => element.dataset.above === undefined && found.push(element));
  const parts = found.map((element) => {
    const box = element.getBoundingClientRect();
    const [x, y] = getComputedStyle(element).transformOrigin.split(" ").map(parseFloat);
    return { element, x: innerWidth / 2 - box.x - x, y: innerHeight / 2 - box.y - y };
  });
  return { parts, boxes };
}

/** While it shakes, what's pushed past an edge must not give the page something to scroll. */
function holdEdges(boxes: HTMLElement[]) {
  const before = boxes.map((box) => {
    const { overflowX, overflowY } = box.style;
    const { scrollHeight, clientHeight } = box;
    box.style.overflowX = "hidden";
    if (scrollHeight <= clientHeight) box.style.overflowY = "hidden";
    return () => Object.assign(box.style, { overflowX, overflowY });
  });
  return () => before.forEach((back) => back());
}

/** Shakes the whole screen. For what's rare and heavy: something lands, breaks or lifts off. */
export function shakeScreen(options: ShakeOptions = {}) {
  const screen = screenOf();
  const [width, height] = [innerWidth, innerHeight];
  const far = min(26, min(width, height) * 0.03);
  const tilt = 0.7;
  // It comes a little nearer as it shakes, by as much as it takes for its edges never to be seen.
  const covers = 2 * max((far + (height / 2) * tilt * 0.0175) / width, (far + (width / 2) * tilt * 0.0175) / height);
  const start = (state: Shaken) => {
    const { parts, boxes } = partsOf(screen);
    state.parts = parts;
    state.release = holdEdges(boxes);
  };
  hit(screen, options, { far, tilt, often: 12 }, start, (state, moments) =>
    state.parts!.filter(({ element }) => element.isConnected).map(({ element, x, y }) =>
      play(element, "transform", state.lasts, moments.map(({ x: across, y: down, turn, much }) => `translate(${round(x + across)}px, ${round(y + down)}px) rotate(${round(turn)}deg) scale(${round(1 + covers * much)}) translate(${round(-x)}px, ${round(-y)}px)`)),
    ),
  );
}

/** How something on a spring comes back after a blow: away at once, back past where it was, and still. From 0, to 1 at its furthest. */
const spring = (time: number, swing: number, wears: number) => 1.35 * sin(time / swing) * exp(-time / wears);

/** No: the sideways shake of a head, for what was refused. With less motion asked for it does nothing, so say it in words too. */
export function refuse(element: Element | null | undefined) {
  const much = feelOf("shake");
  if (!element || !much) return;
  play(element, "translate", 440, film(440, (time) => `${round(-9 * (0.4 + 0.6 * much) * sin(time / 22) * (1 - time / 440) ** 1.6)}px`));
}

/** Something landed on it, or it was hit straight on: it gives, and comes back. */
export function thump(element: Element | null | undefined, { strength = 0.5 }: Pick<ShakeOptions, "strength"> = {}) {
  const much = feelOf("shake") * min(1, strength);
  if (!element || !much) return;
  const { width, height } = element.getBoundingClientRect();
  const gives = much * min(0.2, 14 / (max(width, height) + 1) + 0.012);
  // Pressed flat it gets wider: there's still as much of it.
  play(element, "scale", 460, film(460, (time, left) => `${round(1 + gives * 0.55 * left * spring(time, 42, 90))} ${round(1 - gives * left * spring(time, 42, 90))}`));
}

/** Knocked one way, in degrees as a burst flies, 0 to the right and -90 up: it goes, tips a little, and springs back. */
export function jolt(element: Element | null | undefined, angle = 0, { strength = 0.5 }: Pick<ShakeOptions, "strength"> = {}) {
  const much = feelOf("shake") * min(1, strength);
  if (!element || !much) return;
  const { width, height } = element.getBoundingClientRect();
  const [across, down] = [cos((angle * PI) / 180), sin((angle * PI) / 180)];
  const far = much * min(26, 8 + min(width, height) * 0.12);
  // Pushed at the middle it goes along; what's under it holds its foot back, so it leans.
  const tips = much * across * min(14, 900 / (height + width + 20));
  play(element, "transform", 620, film(620, (time, left) => {
    const swing = far * left * spring(time, 48, 120);
    return `translate(${round(across * swing)}px, ${round(down * swing)}px) rotate(${round(tips * left * spring(max(0, time - 24), 56, 130))}deg)`;
  }));
}

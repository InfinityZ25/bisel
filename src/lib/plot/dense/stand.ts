import { keepApart } from "../../curve.js";
import { still } from "../../flip.js";
import type { Label } from "../labels.js";
import { decimalsOf, ticksOf, type Scale } from "../scale.js";

/*
 * What the works of the charts for a crowd have in common: what they're given
 * to stand on, how they say what's being read, and how figures glide.
 */

export type Parts = {
  /** Holds everything and has the hands on it. */
  root: HTMLElement;
  /** What the canvases go in: as large as the root, and a rim more. */
  picture: HTMLElement;
  /** Exactly over the plot. The works put it there. */
  frame: HTMLElement;
  /** All the words over the drawing. */
  words: HTMLElement;
  card: HTMLElement;
};

export type Works<Facts> = {
  /** What's being read, for the card and for a screen reader. */
  readonly facts: Facts | null;
  subscribe: (listener: () => void) => () => void;
  /** Whether it was a key for the chart. */
  key: (event: KeyboardEvent | React.KeyboardEvent) => boolean;
  /** Something it's told is different. With `anew`, so different that nothing is to be followed there. */
  redraw: (anew?: boolean) => void;
  stop: () => void;
};

/** How much further than the root the canvases go, so what's at the edge is whole. */
export const RIM = 8;
/** Under this a chart keeps its words inside the plot. */
export const NARROW = 460;
/** How far over a plot a card may stand. One that's low has room for it on neither side, and what's under it is cut off sooner than what's over it. */
export const roofOver = (height: number) => Math.min(-20, height - 240);
/** How wide a letter is at 11 pixels, near enough for a gutter. */
export const LETTER = 6.4;
export const gutterFor = (letters: number) => (letters ? Math.ceil(letters * LETTER) + 12 : 0);

/** Keeps what's being read and tells whoever listens, once for each time it's something else. */
export function teller<Facts>() {
  let facts: Facts | null = null;
  let known = "";
  const listeners = new Set<() => void>();
  return {
    get facts() { return facts; },
    say(next: Facts | null, key = next === null ? "" : JSON.stringify(next)) {
      if (key === known) return;
      known = key;
      facts = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export type Glide = {
  /** Where the figures are by now. */
  readonly now: Float64Array;
  /** Where they should go. At once with `jump`, and when there's another number of them. */
  aim: (next: ArrayLike<number>, jump?: boolean) => void;
  /** Puts them somewhere to begin from, as many as there will be. */
  start: (values: Float64Array) => void;
  /** A frame of the way there. True while there's more to go. */
  step: (elapsed: number) => boolean;
};
/** A row of figures that go to other figures softly, all together, and can be sent elsewhere on the way. */
export function createGlide(pace = 0.07): Glide {
  let now: Float64Array = new Float64Array(0);
  let goal: ArrayLike<number> = now;
  let going = false;
  return {
    get now() { return now; },
    aim(next, jump = still()) {
      goal = next;
      if (jump || next.length !== now.length) {
        now = Float64Array.from(next);
        going = false;
      } else going = true;
    },
    start: (values) => void (now = values),
    step(elapsed) {
      if (!going) return false;
      const share = 1 - Math.exp(-elapsed / pace);
      let far = 0;
      let most = 0;
      for (let index = 0; index < now.length; index += 1) {
        const to = goal[index];
        // From nothing to something, or back, there's no way in between.
        if (now[index] !== now[index] || to !== to) now[index] = to;
        else now[index] += (to - now[index]) * share;
        far = Math.max(far, Math.abs(to - now[index]) || 0);
        most = Math.max(most, Math.abs(to) || 0);
      }
      if (far > most * 0.002) return true;
      now.set(goal);
      return (going = false);
    },
  };
}

/** The figures of a scale along the bottom, as many as fit without touching. Pushed inwards at an end where half of one would stick out. */
export function alongLabels(x: Scale, say: (value: number, decimals: number) => string, { y, ticks: given, over = 14, least = 26, kind = "along" }: { y: number; ticks?: readonly number[]; /** How far they may stick out past the plot. */ over?: number; /** The least room between two. */ least?: number; kind?: string }): { labels: Label[]; ticks: number[] } {
  const wide = Math.abs(x.end - x.start);
  let ticks = given ? [...given] : [];
  let labels: Label[] = [];
  for (let most = Math.max(2, Math.floor(wide / 44)); most > 0; most -= 1) {
    if (!given) ticks = ticksOf(x, most);
    const decimals = decimalsOf(ticks);
    labels = ticks.map((value) => {
      const text = say(value, decimals);
      const half = (text.length * LETTER) / 2;
      return { key: `${kind}${value}`, text, x: Math.max(Math.min(x.start, x.end) + half - over, Math.min(Math.max(x.start, x.end) - half + over, x(value))), y, align: "middle" as const, kind: "tick" };
    });
    const longest = Math.max(0, ...labels.map(({ text }) => text.length)) * LETTER;
    if (given || ticks.length < 3 || Math.abs(x(ticks[1]) - x(ticks[0])) >= longest + Math.max(8, least - longest)) break;
  }
  // One that was pushed inwards may have come up against the next. That one stands where it belongs, so it's the one that stays.
  const close = (one?: Label, other?: Label) => one && other && Math.abs(one.x - other.x) < ((one.text.length + other.text.length) * LETTER) / 2 + 6;
  if (labels.length > 2 && close(labels[0], labels[1])) labels.shift();
  if (labels.length > 2 && close(labels.at(-1), labels.at(-2))) labels.pop();
  return { labels, ticks };
}

/** How far a label reaches from where it stands. */
const reachOf = ({ text, x, align = "start" }: Label): [number, number] => {
  const wide = text.length * LETTER;
  const left = align === "start" ? x : align === "end" ? x - wide : x - wide / 2;
  return [left, left + wide];
};
/** The labels without those that one of `over` would cut in half: what's being read stands there instead. */
export function clearOf(labels: readonly Label[], over: readonly Label[]): readonly Label[] {
  if (!over.length) return labels;
  const taken = over.map((label) => ({ y: label.y, reach: reachOf(label) }));
  return labels.filter((label) => {
    const [left, right] = reachOf(label);
    return !taken.some(({ y, reach: [from, to] }) => Math.abs(y - label.y) < 12 && left < to + 10 && right > from - 10);
  });
}

/** Steps a person counts time in, or anything else that doesn't go by tens: the smallest of them that gives no more than so many over a span, then whole times the last. */
export function ticksBy(steps: readonly number[], from: number, to: number, most: number): number[] {
  const last = steps[steps.length - 1];
  let step = steps.find((each) => (to - from) / each <= most);
  for (let times = 2; step === undefined; times += 1) if ((to - from) / (last * times) <= most) step = last * times;
  const first = Math.ceil(from / step - 1e-9);
  return Array.from({ length: Math.max(0, Math.floor(to / step + 1e-9) - first + 1) }, (_, index) => (first + index) * step);
}

/** Heights for some words that each belong somewhere, none closer to the next than a line. */
export const lines = (at: readonly number[], height: number, line = 15) => keepApart(at, line, height);

export type LastDown = {
  readonly x: number;
  readonly y: number;
  /** Whether it set off sideways. A finger that goes up or down is on its way through the page; a mouse has a wheel for that, so for one it's always so. */
  sideways: (event: PointerEvent) => boolean;
  stop: () => void;
};
/** Where in an element a hand last came down, from its top left corner: what's under it then says what a drag will do. */
export function lastDown(root: HTMLElement): LastDown {
  let [x, y, left, top] = [0, 0, 0, 0];
  const hear = (event: PointerEvent) => {
    const box = root.getBoundingClientRect();
    [left, top] = [event.clientX, event.clientY];
    [x, y] = [left - box.left, top - box.top];
  };
  root.addEventListener("pointerdown", hear, true);
  return { get x() { return x; }, get y() { return y; }, sideways: (event) => event.pointerType !== "touch" || Math.abs(event.clientX - left) >= Math.abs(event.clientY - top), stop: () => root.removeEventListener("pointerdown", hear, true) };
}

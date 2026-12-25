import { since } from "./clock.js";
import { prefersReducedMotion, type Spring } from "./spring.js";

/*
 * Things that have several numbers to their place: where a card is, how it's
 * turned, how near it is. They move together, each number on a spring of its
 * own, and everything on the page that does shares one frame loop. It stops
 * when the last of them has come to rest.
 */
const moving = new Set<(seconds: number) => boolean>();
const STEP = 1 / 240;
let frame = 0;
let last = 0;
let before = 0;

function tick(now: number) {
  // As the other springs count: a hitch carries on from where it was, and a slow device shows fewer pictures of the same movement.
  const took = since(last, now);
  const seconds = Math.min(took, Math.max(before, 0.064), 1);
  last = now;
  before = took;
  for (const step of moving) {
    try {
      if (!step(seconds)) moving.delete(step);
    } catch (error) {
      // One that can't be drawn doesn't hold up the others.
      moving.delete(step);
      reportError(error);
    }
  }
  frame = moving.size ? requestAnimationFrame(tick) : 0;
  if (!frame) last = before = 0;
}

type Numbers = Record<string, number>;
/** How one number is on its way: `wait` seconds until it starts, then the spring. */
type Way = { to: number; speed: number; stiffness: number; friction: number; wait: number };

export type Pose<P extends Numbers> = {
  /** Where it is. Whoever draws it may change it on the way, as when it hangs from a hand. */
  readonly now: P;
  /** Sends some of the numbers somewhere, from where they are and at the speed they have. `speed` gives them another, `wait` holds them back so many seconds. */
  go: (to: Partial<P>, options?: Omit<Spring, "velocity"> & { speed?: Partial<P>; wait?: number }) => void;
  /** Is there, with no motion. The numbers it doesn't mention go on. */
  put: (at: Partial<P>) => void;
  /** Goes on at this speed, and nothing slows it down. */
  coast: (speed: Partial<P>) => void;
  /** Draws it, and goes on drawing while `each` wants to. */
  wake: () => void;
  speedOf: (name: keyof P) => number;
  goal: (name: keyof P) => number;
  readonly resting: boolean;
  stop: () => void;
};

export type PoseOptions<P extends Numbers> = {
  draw: (now: P, resting: boolean) => void;
  /** Before each picture: for what depends on a hand and not on a spring. Whether it wants another one. */
  each?: (seconds: number) => boolean;
  /** The smallest difference worth drawing. A hundredth unless it says. */
  precision?: Partial<P>;
};

export function createPose<P extends Numbers>(start: P, { draw, each, precision = {} }: PoseOptions<P>): Pose<P> {
  const now = { ...start };
  const names = Object.keys(start) as (keyof P)[];
  const ways = Object.fromEntries(names.map((name) => [name, { to: start[name], speed: 0, stiffness: 0, friction: 0, wait: 0 } as Way])) as Record<keyof P, Way>;
  const awake = new Set<keyof P>();
  const step = (seconds: number) => {
    const more = each?.(seconds) ?? false;
    for (const name of awake) {
      const way = ways[name];
      let left = seconds;
      if (way.wait > 0) {
        way.wait -= left;
        if (way.wait > 0) continue;
        left = -way.wait;
        way.wait = 0;
      }
      let at = now[name] as number;
      while (left > 0) {
        const part = Math.min(left, STEP);
        way.speed += (-way.stiffness * (at - way.to) - way.friction * way.speed) * part;
        at += way.speed * part;
        left -= part;
      }
      const fine = precision[name] ?? 0.01;
      if (way.stiffness && Math.abs(at - way.to) < fine && Math.abs(way.speed) < fine * 20) {
        at = way.to;
        way.speed = 0;
        awake.delete(name);
      }
      now[name] = at as P[keyof P];
    }
    const resting = !awake.size && !more;
    draw(now, resting);
    // Drawing it may have sent it somewhere else.
    return !resting || awake.size > 0;
  };
  const wake = () => {
    moving.add(step);
    frame ||= requestAnimationFrame(tick);
  };
  const put = (at: Partial<P>) => {
    for (const name of Object.keys(at) as (keyof P)[]) {
      now[name] = at[name] as P[keyof P];
      Object.assign(ways[name], { to: at[name], speed: 0, wait: 0 });
      awake.delete(name);
    }
    draw(now, !moving.has(step));
  };
  return {
    now,
    put,
    wake,
    go(to, { damping = 1, response = 0.32, speed, wait = 0 } = {}) {
      if (prefersReducedMotion()) return put(to);
      for (const name of Object.keys(to) as (keyof P)[]) {
        const way = ways[name];
        way.to = to[name] as number;
        way.wait = wait;
        way.stiffness = ((2 * Math.PI) / response) ** 2;
        way.friction = (4 * Math.PI * damping) / response;
        if (speed?.[name] !== undefined) way.speed = speed[name] as number;
        awake.add(name);
      }
      wake();
    },
    coast(speed) {
      for (const name of Object.keys(speed) as (keyof P)[]) {
        Object.assign(ways[name], { speed: speed[name], stiffness: 0, friction: 0, wait: 0 });
        awake.add(name);
      }
      wake();
    },
    speedOf: (name) => ways[name].speed,
    goal: (name) => ways[name].to,
    get resting() {
      return !moving.has(step);
    },
    stop() {
      moving.delete(step);
    },
  };
}

export type Point = { x: number; y: number };

/** An element drawn turned by so many degrees and so much bigger about its middle has a point `from` that middle here. */
export function turned({ x, y }: Point, degrees: number, size = 1): Point {
  const [sin, cos] = [Math.sin((degrees * Math.PI) / 180) * size, Math.cos((degrees * Math.PI) / 180) * size];
  return { x: x * cos - y * sin, y: x * sin + y * cos };
}

/** Where the middle of an element would be drawn if nothing moved it from its place. */
export function middleOf(element: HTMLElement): Point {
  const { transform } = element.style;
  element.style.transform = "none";
  const box = element.getBoundingClientRect();
  element.style.transform = transform;
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
}

/**
 * Takes something that's placed by its transform out of the page and puts it on
 * the window, where it is. There nothing cuts it off, and however far it goes
 * it can't make the page wider. If the page scrolls meanwhile it goes along, so
 * that its place is still under it when it lands. `moved` hears of that. What it
 * returns puts it back.
 */
export function lift(element: HTMLElement, moved?: (by: Point) => void): () => void {
  const { style } = element;
  const at = middleOf(element);
  const [width, height] = [element.offsetWidth, element.offsetHeight];
  const kept = style.cssText;
  Object.assign(style, { position: "fixed", inset: "auto", margin: "0", minWidth: "0", width: `${width}px`, height: `${height}px`, left: `${at.x - width / 2}px`, top: `${at.y - height / 2}px` });
  // Something around it that's moved by a transform is its window.
  const off = middleOf(element);
  if (Math.abs(off.x - at.x) > 0.5 || Math.abs(off.y - at.y) > 0.5) Object.assign(style, { left: `${at.x - width / 2 - (off.x - at.x)}px`, top: `${at.y - height / 2 - (off.y - at.y)}px` });
  // Not if what it's in is its window too: then it has gone along already.
  const home = element.parentElement!;
  let was = home.getBoundingClientRect();
  const scrolled = () => {
    const now = home.getBoundingClientRect();
    const by = { x: now.x - was.x, y: now.y - was.y };
    was = now;
    if (!by.x && !by.y) return;
    const drawn = middleOf(element);
    if (Math.hypot(drawn.x - at.x, drawn.y - at.y) < 0.5) Object.assign(style, { left: `${parseFloat(style.left) + by.x}px`, top: `${parseFloat(style.top) + by.y}px` });
    at.x += by.x;
    at.y += by.y;
    moved?.(by);
  };
  addEventListener("scroll", scrolled, { capture: true, passive: true });
  return () => {
    removeEventListener("scroll", scrolled, true);
    const { transform, zIndex } = style;
    style.cssText = kept;
    Object.assign(style, { transform, zIndex });
  };
}

/**
 * How fast something is being carried, without the jitter of a hand: told where
 * it is on every frame, it forgets in a few hundredths of a second.
 */
export function carried() {
  let was: Point | null = null;
  const speed = { x: 0, y: 0 };
  return {
    speed,
    /** Whether it's still slowing down. */
    follow(at: Point, seconds: number) {
      const keep = Math.exp(-seconds / 0.06);
      for (const axis of ["x", "y"] as const) speed[axis] = speed[axis] * keep + (was ? (at[axis] - was[axis]) / seconds : 0) * (1 - keep);
      was = { ...at };
      return Math.hypot(speed.x, speed.y) > 4;
    },
  };
}

/** What the theme's knobs say here: where the light stands, how much things shine, and how much they overshoot. Read as something starts to move. */
export function knobs(element: Element) {
  const style = getComputedStyle(element);
  const read = (name: string) => Number(style.getPropertyValue(`--bisel-${name}`)) || 0;
  return { sun: read("sun"), glow: read("glow"), lively: read("lively") };
}

export const between = (value: number, low: number, high: number) => Math.max(low, Math.min(value, high));

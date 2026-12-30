import { since } from "./clock.js";
import { feelOf } from "./feel.js";
import { keyboardInitiated } from "./modality.js";
import { prefersReducedMotion } from "./spring.js";

export type LampLight = {
  /** Where the light is from the element's own top left corner, in pixels. It can be outside. */
  x: number;
  y: number;
  /** How near it is: 1 over it, 0 out of reach. */
  near: number;
  /** How large the element is, for whoever needs to know. Measuring it again would cost a layout. */
  width: number;
  height: number;
};

export type LampOptions = {
  /** How far from its edge the light still reaches it, in pixels. */
  reach?: number;
  /** The hand itself instead of the light it carries: exactly where it is, however bright someone set the light. For what has a spring of its own. */
  hand?: boolean;
};

type Point = { x: number; y: number };
type Reader = { read: (light: LampLight) => void; reach: number; hand: boolean; /** What it heard last, while it's lit. */ told: LampLight | null };
/** Something that's lit, and where it was when it was last looked at. */
type Place = { element: HTMLElement; readers: Set<Reader>; left: number; top: number; width: number; height: number };

/** How far behind the hand the light is: it has some weight. In radians a second, as springs count. */
const STIFF = 34;
/** Boxes are read again this often while the light moves, for whatever moved without telling anyone. */
const TRUST = 400;
/** A finger that hasn't moved for this long, in milliseconds, isn't on its way past. */
const REST = 90;

const places = new Map<Element, Place>();
const inView = new Set<Place>();
let views: IntersectionObserver | undefined;
let sizes: ResizeObserver | undefined;
let listening: AbortController | undefined;

const hand = { x: 0, y: 0, on: false };
let focused: Element | null = null;
let held: Element | Point | null = null;
let burns = 1;
const light = { x: 0, y: 0, vx: 0, vy: 0, strength: 0 };

let frame = 0;
let last = 0;
let read = 0;
let stale = true;
/** The light was somewhere else a moment ago and isn't going to travel from there. */
let jump = false;
/** The page has scrolled since the last frame. */
let scrolled = false;
/** What the light hangs over, and where that was in the last frame. */
let over: { element: Element; at: Point } | null = null;

const wake = () => {
  if (!frame && inView.size) frame = requestAnimationFrame(tick);
};
const doubt = () => {
  stale = true;
  if (light.strength || hand.on || held || focused) wake();
};

const middleOf = (at: Element | Point): Point => {
  if (!(at instanceof Element)) return at;
  const box = at.getBoundingClientRect();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};

function tick(now: number) {
  const took = Math.min(since(last, now), 0.05);
  last = now;
  // Everything is read here, before anyone writes: at most one layout, and mostly none.
  if (stale || now - read > TRUST) {
    stale = false;
    read = now;
    for (const place of inView) keep(place, place.element.getBoundingClientRect());
  }
  const goal = held ?? focused ?? (hand.on ? hand : null);
  const bright = goal ? feelOf("glow") * (held ? burns : 1) : 0;
  let resting = true;
  if (goal) {
    const at = middleOf(goal);
    const { x, y } = at;
    // It hangs from something on the page, so it scrolls with that, and with all that it lights there. For them nothing has changed.
    if (scrolled && over?.element === goal) Object.assign(light, { x: light.x + x - over.at.x, y: light.y + y - over.at.y });
    over = goal instanceof Element ? { element: goal, at } : null;
    if (jump || !light.strength || prefersReducedMotion()) Object.assign(light, { x, y, vx: 0, vy: 0 });
    else {
      // A critically damped spring, solved: as steady at 20 frames a second as at 120.
      const fade = Math.exp(-STIFF * took);
      const step = (from: number, to: number, speed: number) => {
        const off = from - to;
        const push = (speed + STIFF * off) * took;
        return [to + (off + push) * fade, (speed - STIFF * push) * fade];
      };
      [light.x, light.vx] = step(light.x, x, light.vx);
      [light.y, light.vy] = step(light.y, y, light.vy);
      if (Math.abs(light.x - x) + Math.abs(light.y - y) < 0.2 && Math.abs(light.vx) + Math.abs(light.vy) < 6) Object.assign(light, { x, y, vx: 0, vy: 0 });
      else resting = false;
    }
    jump = false;
  } else over = null;
  scrolled = false;
  // It comes up quicker than it dies away.
  light.strength += (bright - light.strength) * (1 - Math.exp(-took / (goal ? 0.06 : 0.11)));
  if (Math.abs(light.strength - bright) < 0.004) light.strength = bright;
  else resting = false;

  frame = resting ? 0 : requestAnimationFrame(tick);
  if (resting) last = 0;
  for (const place of inView) for (const reader of place.readers) tell(place, reader);
}

function tell({ left, top, width, height }: Place, reader: Reader) {
  const [from, strength] = reader.hand ? [hand, Number(hand.on)] : [light, light.strength];
  const x = from.x - left;
  const y = from.y - top;
  let near = 0;
  if (strength) {
    const away = Math.hypot(Math.max(-x, 0, x - width), Math.max(-y, 0, y - height));
    near = (away ? Math.max(0, 1 - away / reader.reach) : 1) * strength;
  }
  const { told } = reader;
  if (!near && !told) return;
  if (told && near === told.near && width === told.width && height === told.height && Math.abs(x - told.x) + Math.abs(y - told.y) < 0.05) return;
  const now = { x, y, near, width, height };
  reader.told = near ? now : null;
  // One of them failing doesn't put the light out for the rest.
  try {
    reader.read(now);
  } catch (error) {
    reportError(error);
  }
}
/** Out of view it's out of the light too. */
const putOut = (place: Place) => {
  const { left, top, width, height } = place;
  for (const reader of place.readers) if (reader.told) {
    reader.told = null;
    reader.read({ x: light.x - left, y: light.y - top, near: 0, width, height });
  }
};

const keep = (place: Place, { left, top, width, height }: DOMRectReadOnly) => Object.assign(place, { left, top, width, height });

function start() {
  views ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting, boundingClientRect } of entries) {
      const place = places.get(target);
      if (!place) continue;
      keep(place, boundingClientRect);
      if (isIntersecting) inView.add(place);
      else if (inView.delete(place)) putOut(place);
    }
    if (light.strength || hand.on || held || focused) wake();
  });
  sizes ??= new ResizeObserver(doubt);
  sizes.observe(document.documentElement);
  listening = new AbortController();
  const { signal } = listening;
  const quiet = { capture: true, passive: true, signal };
  const bring = (at: Point) => {
    Object.assign(hand, at, { on: true });
    focused = null;
    wake();
  };
  /*
   * A finger that comes down may only be scrolling past. It carries the light
   * once it has rested a moment, or as soon as it goes across and not up or
   * down. If the page takes it first, nothing was ever lit.
   */
  let finger: { from: Point; still: Point; carries: boolean } | null = null;
  let resting = 0;
  const carry = (at: Point) => {
    clearTimeout(resting);
    finger!.carries = true;
    // Set down again somewhere else, the light doesn't fly there from where it was lifted.
    jump = true;
    bring(at);
  };
  const follow = (event: PointerEvent) => {
    if (!event.isPrimary) return;
    const at = { x: event.clientX, y: event.clientY };
    if (event.pointerType !== "touch" || finger?.carries) return bring(at);
    const down = event.type === "pointerdown";
    if (down) finger = { from: at, still: at, carries: false };
    if (!finger) return;
    const across = Math.abs(at.x - finger.from.x);
    if (across > 5 && across > Math.abs(at.y - finger.from.y)) return carry(at);
    if (!down && Math.hypot(at.x - finger.still.x, at.y - finger.still.y) < 3) return;
    finger.still = at;
    clearTimeout(resting);
    resting = window.setTimeout(carry, REST, at);
  };
  const leave = () => {
    clearTimeout(resting);
    finger = null;
    if (!hand.on) return;
    hand.on = false;
    wake();
  };
  signal.addEventListener("abort", () => clearTimeout(resting));
  // A finger is only there while it's down, and a mouse while it's over the page.
  const lift = (event: PointerEvent) => event.isPrimary && event.pointerType === "touch" && leave();
  addEventListener("pointermove", follow, quiet);
  addEventListener("pointerdown", follow, quiet);
  addEventListener("pointerup", lift, quiet);
  addEventListener("pointercancel", lift, quiet);
  document.documentElement.addEventListener("pointerleave", leave, { signal });
  addEventListener("scroll", () => {
    scrolled = true;
    doubt();
  }, quiet);
  addEventListener("resize", doubt, quiet);
  // From the keyboard the light is wherever the focus is, and it's there at once.
  addEventListener("focusin", (event) => {
    if (!keyboardInitiated() || !(event.target instanceof Element)) return;
    focused = event.target;
    jump = true;
    wake();
  }, quiet);
  addEventListener("focusout", (event) => {
    if (!focused || event.relatedTarget) return;
    focused = null;
    wake();
  }, quiet);
}

/**
 * The pointer as a lamp. Calls `read` on every frame in which the light has
 * moved and reaches this element, and once more when it goes. One listener and
 * one frame for the whole page, however many are lit, and what's out of view
 * is never asked. The light has some weight: it follows a little behind the
 * hand. With a finger there's no pointer until it touches: the light then
 * follows the finger and goes when it's lifted, and one that only scrolls past
 * brings none. From the keyboard it's wherever the focus is.
 */
export function underLamp(element: HTMLElement, read: (light: LampLight) => void, { reach = 240, hand: bare = false }: LampOptions = {}): () => void {
  if (!places.size) start();
  const reader: Reader = { read, reach, hand: bare, told: null };
  let place = places.get(element);
  if (!place) {
    places.set(element, (place = { element, readers: new Set(), left: 0, top: 0, width: 0, height: 0 }));
    // Both of these say where it is and how large after the browser's own layout, so asking costs none.
    views!.observe(element);
    sizes!.observe(element);
  }
  place.readers.add(reader);
  doubt();
  return () => {
    place.readers.delete(reader);
    if (place.readers.size || places.get(element) !== place) return;
    places.delete(element);
    inView.delete(place);
    views!.unobserve(element);
    sizes!.unobserve(element);
    if (places.size) return;
    listening?.abort();
    listening = undefined;
    sizes!.disconnect();
    cancelAnimationFrame(frame);
    Object.assign(hand, { on: false });
    focused = null;
    light.strength = frame = last = 0;
    over = null;
  };
}

/**
 * Takes the lamp out of the hand and puts it somewhere: a point of the window,
 * or an element, which it then hangs over wherever that goes. Call it again as
 * it moves. `null` gives it back to the hand. `bright` is how brightly it burns
 * there, from 0 to 1: at 0 it's put out, and what's lit falls back to the sun.
 */
export function moveLamp(to: Element | Point | null, bright = 1) {
  held = to;
  burns = bright;
  wake();
}

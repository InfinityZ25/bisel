import { still } from "./flip.js";
import { createSpring, type LiveSpring } from "./spring.js";

/** How long after a tip has gone the next one still starts from it: as long as it takes to fade. */
const FADING = 120;
/** Further apart than this it's another place, not the next control along. */
const NEAR = 360;

type Box = { left: number; top: number; width: number; height: number };
const sides = ["left", "top", "width", "height"] as const;

let shown: { bubble: HTMLElement; close: () => void } | null = null;
let gone: { bubble: HTMLElement; box: Box; side: string | undefined; words: Node | null; at: number } | null = null;
/** Where the bubble is being drawn and where it's going, in the window. */
let drawn: Box = { left: 0, top: 0, width: 0, height: 0 };
let home: Box = drawn;
let springs: Record<keyof Box, LiveSpring> | null = null;

const boxOf = (element: Element): Box => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
};

const sideOf = (bubble: HTMLElement) => bubble.parentElement?.dataset.side;

function settle(bubble: HTMLElement) {
  bubble.removeAttribute("data-gliding");
  for (const property of ["translate", "width", "height", "--words"]) bubble.style.removeProperty(property);
}

function draw() {
  const bubble = shown?.bubble;
  if (!bubble || !springs) return;
  if (sides.every((side) => springs![side].velocity === 0 && springs![side].value === home[side])) return settle(bubble);
  bubble.style.translate = `${drawn.left - home.left}px ${drawn.top - home.top}px`;
  bubble.style.width = `${drawn.width}px`;
  bubble.style.height = `${drawn.height}px`;
}

/**
 * One bubble, as far as anyone can see. Each control has its own in the
 * document, for screen readers. Opened while the last one is still there, a
 * bubble starts where that one was drawn, at the speed it had, and glides to
 * its own control. Call it once the bubble is in its place; returns what to
 * call as it closes.
 */
export function showTip(bubble: HTMLElement, close: () => void): () => void {
  const last = shown;
  const from = last ? { box: boxOf(last.bubble), side: sideOf(last.bubble), words: last.bubble.firstElementChild } : gone && performance.now() - gone.at < FADING ? gone : null;
  settle(bubble);
  home = boxOf(bubble);
  shown = { bubble, close };
  // Another took its place: there's never more than one.
  last?.close();
  if (from === gone) gone?.bubble.parentElement?.setAttribute("data-instant", "");
  // From above one control to below another it would cross both, so it doesn't.
  const near = from && from.side === sideOf(bubble) && Math.hypot(from.box.left + from.box.width / 2 - home.left - home.width / 2, from.box.top - home.top) < NEAR;
  springs ??= Object.fromEntries(sides.map((side) => [side, createSpring(0, (value) => {
    drawn = { ...drawn, [side]: value };
    draw();
  }, 0.1)])) as Record<keyof Box, LiveSpring>;
  if (!near || still()) for (const side of sides) springs[side].jump(home[side]);
  else {
    bubble.setAttribute("data-gliding", "");
    bubble.style.setProperty("--words", `${home.width}px`);
    for (const side of sides) {
      const { velocity } = springs[side];
      springs[side].jump(from.box[side]);
      springs[side].to(home[side], { response: 0.28, velocity });
    }
    const words = bubble.firstElementChild;
    words?.animate([{ opacity: 0, filter: "blur(2px)" }, { opacity: 1, filter: "blur(0)" }], { duration: 180, easing: "ease-out" });
    if (from.words) {
      const before = from.words.cloneNode(true) as HTMLElement;
      before.setAttribute("aria-hidden", "true");
      Object.assign(before.style, { position: "absolute", width: `${from.box.width}px`, left: `calc(50% - ${from.box.width / 2}px)`, top: `calc(50% - ${from.box.height / 2}px)` });
      bubble.append(before);
      const fade = before.animate([{ opacity: 1, filter: "blur(0)" }, { opacity: 0, filter: "blur(2px)" }], { duration: 100, easing: "ease-out", fill: "forwards" });
      const done = () => before.remove();
      fade.finished.then(done, done);
    }
  }
  return () => {
    if (shown?.bubble !== bubble) return;
    gone = { bubble, box: boxOf(bubble), side: sideOf(bubble), words: bubble.firstElementChild, at: performance.now() };
    shown = null;
  };
}

import { onSize } from "../size.js";

import { askDraw } from "./frame.js";
import { createInk, onTheme, type Ink } from "./ink.js";

export type Layer = {
  readonly context: CanvasRenderingContext2D;
  /** In CSS pixels, which is also what it's drawn in. */
  readonly width: number;
  readonly height: number;
  /** Pixels of the screen for each of those. */
  readonly ratio: number;
  readonly ink: Ink;
};

/** Draws a layer from nothing. Give back true to be asked again on the next frame, while something's still on its way. */
export type Draw = (layer: Layer, elapsed: number, now: number) => boolean | void;

export type Stage = {
  readonly width: number;
  readonly height: number;
  readonly ratio: number;
  readonly ink: Ink;
  /** Something's different: that layer is drawn on the next frame, or all of them. Cheap to call, and however often. */
  redraw: (layer?: number) => void;
  /** Draws what's waiting now. Before the browser paints, there's never a frame with nothing on it. */
  flush: () => void;
  stop: () => void;
};

export type StageOptions = {
  /** The most pixels of the screen for each of the page's: 3 for lines, 2 for what's mostly filled. */
  sharp?: number;
  /** After it has got another size, and before it's drawn. */
  onSize?: (width: number, height: number) => void;
};

/*
 * Charts nobody has come to yet, each drawn once the page has nothing else to
 * do, one at a time. Whoever gets there finds it drawn, and so does whatever
 * takes a picture of the whole page.
 */
const ahead = new Set<() => void>();
const idle = (work: () => void) => (typeof requestIdleCallback === "function" ? requestIdleCallback(work, { timeout: 3000 }) : setTimeout(work, 300));
function drawAhead(draw: () => void) {
  if (!ahead.size) idle(goOn);
  ahead.add(draw);
}
function goOn() {
  const [draw] = ahead;
  if (!draw) return;
  ahead.delete(draw);
  if (ahead.size) idle(goOn);
  draw();
}

/**
 * Canvases one over the other in an element, each drawn by a function of its
 * own and only when it's told to: the first for the data, which is dear, and
 * one over it for what follows the hand, which is cheap. They keep to the size
 * of the element and the sharpness of the screen, read the theme and read it
 * again when it changes, and rest while they're out of view.
 */
export function createStage(host: HTMLElement, draws: readonly Draw[], { sharp = 3, onSize: resized }: StageOptions = {}): Stage {
  const ink = createInk(host);
  const canvases = draws.map(() => {
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    canvas.style.cssText = "position:absolute;top:0;left:0;pointer-events:none";
    host.append(canvas);
    return canvas;
  });
  const contexts = canvases.map((canvas) => canvas.getContext("2d")!);
  const stale = new Set(draws.keys());
  let [width, height, ratio] = [0, 0, 1];
  let seen = false;
  let doubt = false;
  /** How often it may still be drawn before anybody has come to it: empty, with its figures, and with its letters. */
  let early = 3;

  const paint = (elapsed: number, now: number) => {
    if (!width || !height) return false;
    if (doubt) {
      doubt = false;
      if (ink.renew()) draws.forEach((_, index) => stale.add(index));
    }
    for (const index of [...stale].sort()) {
      stale.delete(index);
      const context = contexts[index];
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.globalAlpha = 1;
      context.clearRect(0, 0, width, height);
      if (draws[index]({ context, width, height, ratio, ink }, elapsed, now)) stale.add(index);
    }
    return stale.size > 0;
  };
  // What's out of view stays as it was, and is drawn once it's back.
  const draw = (elapsed: number, now: number) => seen && paint(elapsed, now);
  const unseen = () => {
    if (seen || !stale.size) return;
    early--;
    paint(0, performance.now());
  };
  const wake = () => {
    if (seen) askDraw(draw);
    else if (early > 0) drawAhead(unseen);
  };

  const fit = () => {
    const box = host.getBoundingClientRect();
    const next = Math.min(sharp, devicePixelRatio || 1);
    const [wide, tall] = [Math.round(host.clientWidth * next), Math.round(host.clientHeight * next)];
    if (wide === canvases[0]?.width && tall === canvases[0]?.height && next === ratio) return;
    // The element may begin half way through a pixel. The drawing doesn't, or every hairline would be a blur.
    const aside = [box.left, box.top].map((at) => `${(Math.round(at * next) / next - at).toFixed(3)}px`).join(" ");
    return () => {
      ratio = next;
      width = wide / next;
      height = tall / next;
      for (const canvas of canvases) {
        canvas.width = wide;
        canvas.height = tall;
        canvas.style.width = `${width}px`;
        canvas.style.height = `${height}px`;
        canvas.style.translate = aside;
      }
      draws.forEach((_, index) => stale.add(index));
      resized?.(width, height);
      // Another size empties a canvas. Drawn at once, nobody sees it.
      if (seen) draw(0, performance.now());
      else wake();
    };
  };
  let met = false;
  const sized = onSize([host], () => {
    if (met) return fit();
    // It's told what's in view only once there has been a picture, and that one would be empty: seen, when the chart came with a press.
    met = true;
    const { top, bottom } = host.getBoundingClientRect();
    seen = bottom > 0 && top < innerHeight;
    return fit() ?? (() => draw(0, performance.now()));
  });
  const seer = new IntersectionObserver((entries) => {
    seen = entries.at(-1)!.isIntersecting;
    if (seen && (stale.size || doubt)) wake();
  }, { rootMargin: "80px" });
  seer.observe(host);
  const themed = onTheme(host, () => {
    doubt = true;
    wake();
  });
  const over = new AbortController();
  const all = () => {
    draws.forEach((_, index) => stale.add(index));
    wake();
  };
  // Words drawn before their letters had come.
  document.fonts?.addEventListener("loadingdone", all, over);
  // On paper everything's in view.
  addEventListener("beforeprint", () => paint(0, performance.now()), over);
  // A window taken to another screen may keep its size and not its sharpness.
  const screen = () => {
    if (over.signal.aborted) return;
    fit()?.();
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener("change", screen, { once: true, signal: over.signal });
  };
  screen();

  return {
    get width() { return width; },
    get height() { return height; },
    get ratio() { return ratio; },
    ink,
    redraw(layer) {
      if (layer === undefined) return all();
      stale.add(layer);
      wake();
    },
    flush: () => void draw(0, performance.now()),
    stop() {
      sized();
      seer.disconnect();
      themed();
      over.abort();
      stale.clear();
      ahead.delete(unseen);
      seen = false;
      canvases.forEach((canvas) => canvas.remove());
      ink.stop();
    },
  };
}

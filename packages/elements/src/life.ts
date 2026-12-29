/*
 * When elements are drawn. What's asked of them is drawn once, before the
 * browser paints. One that's still being read waits for its children, and one
 * that's taken out and put back in the same breath hasn't left.
 */
import { options } from "preact";

import { inBrowser } from "./browser.js";
import { tellNow } from "./children.js";
import type { Host } from "./host.js";
import { onFlush } from "./react.js";

/** One that breaks says so, as an error of the page's, and doesn't keep the rest from their turn. */
function alone(act: () => void) {
  try {
    act();
  } catch (error) {
    reportError(error);
  }
}

const waiting = new Set<Host>();

export function drawLater(host: Host) {
  if (!waiting.size) queueMicrotask(drawWaiting);
  waiting.add(host);
}
export const dontDraw = (host: Host) => void waiting.delete(host);

/** Draws whatever is waiting to be, and what that asks for in turn. */
export function drawWaiting() {
  tellNow();
  for (const host of waiting) {
    waiting.delete(host);
    if (host._root) alone(() => host._draw());
  }
}
onFlush(drawWaiting);

/*
 * A component that says it has another value has often changed something of its
 * own in the same breath. In React the two are drawn together. Here one is with
 * Preact and the other with the element, so the elements go first, and take
 * what's waiting inside them along.
 */
options.debounceRendering = (draw) => queueMicrotask(() => {
  drawWaiting();
  draw();
});

/* A list that changes order takes things out and puts them back. Only what's still out once that's done has left. */
const gone = new Set<Host>();
export function leaves(host: Host) {
  if (!gone.size) queueMicrotask(tidy);
  gone.add(host);
}
function tidy() {
  for (const host of gone) {
    gone.delete(host);
    if (!host.isConnected) alone(() => host._stop());
  }
}

/* While the page is still arriving an element may be here before its children. */
const early = new Set<Host>();
const arriving = inBrowser ? new MutationObserver(startEarly) : null;
/** Whether all of it has arrived: something comes after it, or after what it's in. */
function whole(host: Node) {
  for (let node: Node | null = host; node && node !== document.body; node = node.parentNode) if (node.nextSibling) return true;
  return false;
}
function startEarly() {
  const done = document.readyState !== "loading";
  for (const host of early) {
    if (!done && !whole(host)) continue;
    early.delete(host);
    if (host.isConnected) alone(() => host.connectedCallback());
  }
  if (!early.size) arriving!.disconnect();
}
/** Says so if it's too soon to draw this one, and sees to it that it's drawn once it's all here. */
export function isEarly(host: Host) {
  if (document.readyState !== "loading" || whole(host)) return false;
  if (!early.size) {
    arriving!.observe(document, { childList: true, subtree: true });
    document.addEventListener("DOMContentLoaded", startEarly, { once: true });
  }
  early.add(host);
  return true;
}

import { keyboardInitiated } from "./modality.js";
import { onSize } from "./size.js";
import { prefersReducedMotion, springEasing } from "./spring.js";

const places = new WeakMap<HTMLElement, { x: number; y: number }>();
const glides = new WeakMap<HTMLElement, Animation>();

/** How far from its place an element is being drawn, part-way through a glide. */
function drift(element: HTMLElement) {
  const { translate } = getComputedStyle(element);
  if (translate === "none") return { x: 0, y: 0 };
  const [x, y = "0"] = translate.split(" ");
  return { x: parseFloat(x), y: parseFloat(y) };
}

/** Whether a change should simply be there: made from the keyboard, or motion isn't wanted. */
export const still = () => keyboardInitiated() || prefersReducedMotion();

/**
 * Elements the page has just laid out somewhere else glide there from where
 * they were drawn, even in the middle of an earlier glide. Call it after every
 * layout, with the same elements. Returns the ones it had never seen.
 */
export function glideMoved(elements: Iterable<HTMLElement>, { instant = still(), duration = 440 } = {}): HTMLElement[] {
  const fresh: HTMLElement[] = [];
  const moves: [HTMLElement, number, number][] = [];
  // All reads, then all writes.
  for (const element of elements) {
    const now = { x: element.offsetLeft, y: element.offsetTop };
    const before = places.get(element);
    places.set(element, now);
    if (!before) fresh.push(element);
    else if (before.x !== now.x || before.y !== now.y) {
      const { x, y } = glides.get(element)?.playState === "running" ? drift(element) : { x: 0, y: 0 };
      moves.push([element, before.x - now.x + x, before.y - now.y + y]);
    }
  }
  for (const [element, x, y] of moves) {
    glides.get(element)?.cancel();
    if (instant) continue;
    glides.set(element, element.animate([{ translate: `${x}px ${y}px` }, { translate: "0px 0px" }], { duration, easing: springEasing }));
  }
  return fresh;
}

/**
 * Keeps the places right while nothing is rendered: the window changes width,
 * a phone turns, a panel opens beside the list. Without it the next change
 * would send everything back to where it was before that, to glide from there.
 * Tell it after every layout what there is; it only starts over when that's new.
 */
export function placeKeeper() {
  let kept: HTMLElement[] = [];
  let stop = () => {};
  let changed = () => {};
  return {
    keep(container: HTMLElement, elements: HTMLElement[], onChange: () => void = () => {}) {
      changed = onChange;
      if (elements.length === kept.length && elements.every((element, index) => element === kept[index])) return;
      stop();
      kept = elements;
      stop = onSize([container, ...elements], () => {
        // Something on its way goes on: it's drawn so far from its place, wherever that is.
        for (const element of kept) if (places.has(element)) places.set(element, { x: element.offsetLeft, y: element.offsetTop });
        changed();
      });
    },
    stop() {
      stop();
      kept = [];
    },
  };
}

/**
 * Keeps one cursor for the whole page while something is held, whatever the
 * pointer passes over, and lets no text be selected on the way. Returns what
 * lets go.
 */
export function holdCursor(cursor: string): () => void {
  const root = document.documentElement;
  root.style.setProperty("--bisel-cursor", cursor);
  root.setAttribute("data-bisel-holding", "");
  getSelection()?.removeAllRanges();
  return () => {
    root.style.removeProperty("--bisel-cursor");
    root.removeAttribute("data-bisel-holding");
  };
}

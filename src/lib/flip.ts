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

/** What scrolls under a point, that way. */
function scrollerAt(from: Element | null, across: number, down: number): Element | null {
  for (let each = from; each && each !== document.documentElement; each = each.parentElement) {
    const { overflowX, overflowY } = getComputedStyle(each);
    const room = (by: number, at: number, all: number, seen: number, overflow: string) => /auto|scroll/.test(overflow) && (by > 0 ? Math.ceil(at + seen) < all : by < 0 && at > 0);
    if (room(down, each.scrollTop, each.scrollHeight, each.clientHeight, overflowY) || room(across, Math.abs(each.scrollLeft), each.scrollWidth, each.clientWidth, overflowX)) return each;
  }
  return document.scrollingElement;
}

/** What's at a point of the window. While something is held there's a clear sheet over the page, and this looks under it. */
export const beneath = (x: number, y: number): Element | null => document.elementsFromPoint(x, y).find((each) => !each.hasAttribute("data-bisel-hold")) ?? null;

/**
 * Keeps one cursor for the whole page while something is held, whatever the
 * pointer passes over, and lets no text be selected on the way. Returns what
 * lets go.
 *
 * It's the cursor of a clear sheet over everything, there from when the hand
 * moves until it lets go: to tell the page itself, every element of it would
 * have to hear. `beneath` says what's under it.
 */
export function holdCursor(cursor: string): () => void {
  if (!matchMedia("(any-pointer: fine)").matches) return () => {};
  const sheet = document.createElement("div");
  sheet.popover = "manual";
  sheet.ariaHidden = "true";
  sheet.dataset.biselHold = "";
  sheet.style.cssText = `position:fixed;inset:0;width:auto;height:auto;max-width:none;max-height:none;margin:0;border:0;padding:0;background:none;overflow:hidden;contain:strict;user-select:none;-webkit-user-select:none;cursor:${cursor}`;
  const held = new AbortController();
  const listen = { signal: held.signal };
  // Not before it has moved: a press that stays where it is has to come out as a click.
  let from: { x: number; y: number } | null = null;
  addEventListener("pointermove", ({ clientX, clientY, pointerType }) => {
    from ??= { x: clientX, y: clientY };
    if (sheet.isConnected || pointerType === "touch" || Math.hypot(clientX - from.x, clientY - from.y) < 3) return;
    ([...document.querySelectorAll(":modal")].at(-1) ?? document.body).append(sheet);
    sheet.showPopover();
  }, listen);
  // The wheel goes on turning what the pointer is over.
  sheet.addEventListener("wheel", (event) => {
    if (event.ctrlKey) return;
    event.preventDefault();
    const [left, top] = [event.deltaX, event.deltaY].map((by) => by * (event.deltaMode === 1 ? 16 : 1));
    scrollerAt(beneath(event.clientX, event.clientY), left, top)?.scrollBy({ left, top, behavior: "instant" });
  }, { passive: false });
  const clear = () => getSelection()?.isCollapsed === false && getSelection()!.removeAllRanges();
  clear();
  document.addEventListener("selectstart", (event) => event.preventDefault(), listen);
  document.addEventListener("selectionchange", clear, listen);
  return () => {
    held.abort();
    sheet.remove();
  };
}

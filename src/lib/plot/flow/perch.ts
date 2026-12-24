import { onSize } from "../../size.js";
import { keyboardInitiated } from "../../modality.js";
import { createSpring } from "../../spring.js";
import { askWrite } from "../frame.js";

import { freeSpot, type Box } from "./words.js";

/** What a card is about, in pixels from the top left corner of what it's in. */
export type PerchPlace = {
  about: Box;
  /** The words that are part of the answer, the thing itself and a finger: it's never on those. */
  never: readonly Box[];
  /** What it had better not cover. */
  rather: readonly Box[];
  width: number;
  height: number;
};
export type Perch = { place: (at: PerchPlace) => void; hide: () => void; stop: () => void };

/** From the edge of the drawing to a card that has found no room on it. */
const OFF = 8;
/** What there is to be seen of the window, from the top: not what's under something that stays there, and nothing outside of whatever cuts its content off. */
function inView(element: HTMLElement): [top: number, bottom: number] {
  let [top, bottom] = [0, innerHeight];
  for (let node = document.elementFromPoint(innerWidth / 2, 1); node && !node.contains(element); node = node.parentElement) {
    const { bottom: end } = node.getBoundingClientRect();
    if (end < innerHeight / 3 && /fixed|sticky/.test(getComputedStyle(node).position)) top = Math.max(top, end);
  }
  for (let node = element.offsetParent; node; node = node.parentElement) {
    if (getComputedStyle(node).overflowY === "visible") continue;
    const box = node.getBoundingClientRect();
    [top, bottom] = [Math.max(top, box.top), Math.min(bottom, box.bottom)];
  }
  return [top, bottom];
}

/**
 * Puts a card where it hides nothing of what it's about: in any gap there is, as
 * near as can be. Where there's none it says less (`data-short`), and if that has
 * no room either it stands outside, over the drawing or under it, whichever can
 * be seen, or else at an end of the window. It stays where it is until it's
 * about something else, so nobody reads a card that moves.
 */
export function createPerch(element: HTMLElement): Perch {
  let now: PerchPlace | null = null;
  let [wide, tall] = [0, 0];
  /** Where it is, and where it was before what it's about now. */
  type Spot = { x: number; y: number };
  let spot: Spot | null = null;
  let was: Spot | null = null;
  let shown = 0;
  const put = () => askWrite(() => void (element.style.transform = `translate(${x.value.toFixed(1)}px, ${y.value.toFixed(1)}px)`));
  const [x, y] = [createSpring(0, put, 0.3), createSpring(0, put, 0.3)];
  const measure = () => void ([wide, tall] = [element.offsetWidth, element.offsetHeight]);
  /** `told` of its size by the browser, which won't have it changed there and then. */
  const place = (at: PerchPlace, jump: boolean, told = false) => {
    now = at;
    if (!wide || !at.width) return;
    const { about, never, rather, width, height } = at;
    const look = () => freeSpot({ wide, tall, paper: { left: 2, right: width - 2, top: 2, bottom: height - 2 }, about, never, rather, was });
    let found = look();
    if (!found && !element.hasAttribute("data-short")) {
      if (told) return void requestAnimationFrame(() => now === at && place(at, jump));
      element.setAttribute("data-short", "");
      measure();
      found = look();
    }
    if (!found) {
      const box = element.offsetParent!.getBoundingClientRect();
      const [top, bottom] = inView(element);
      const aim = box.top + (about.top + about.bottom) / 2;
      const under = height + OFF;
      const y =
        box.top - OFF - tall >= top ? -OFF - tall
        : box.top + under + tall <= bottom ? under
        // Nor there: over the names at the beginning, since what it says is how much is theirs, unless the thing itself is up there.
        : aim > top + (bottom - top) / 3 ? top + OFF - box.top
        : bottom - OFF - tall - box.top;
      found = { x: Math.max(0, Math.min(width - wide, (about.left + about.right - wide) / 2)), y };
    }
    spot = found;
    for (const [spring, goal] of [[x, spot.x], [y, spot.y]] as const) {
      if (jump) spring.jump(goal);
      else if (spring.target !== goal) spring.to(goal, { response: 0.26 });
    }
    put();
  };
  // Its words are there a moment after it's told where to stand, and make it another size. It's the same place it's looking for then, and not a way to go.
  const sized = onSize([element], () => {
    measure();
    return () => now && place(now, performance.now() - shown < 60, true);
  });
  return {
    place(at) {
      const open = element.hasAttribute("data-open");
      was = open ? spot : null;
      if (!open || keyboardInitiated()) shown = performance.now();
      element.removeAttribute("data-short");
      place(at, !open || keyboardInitiated());
      if (!open) element.setAttribute("data-open", "");
    },
    hide() {
      element.removeAttribute("data-open");
      now = null;
    },
    stop() {
      now = null;
      sized();
      x.stop();
      y.stop();
    },
  };
}

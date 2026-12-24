import { onSize } from "../size.js";
import { keyboardInitiated } from "../modality.js";
import { createSpring } from "../spring.js";
import { between } from "../steps.js";
import { askWrite } from "./frame.js";

export type CardPlace = {
  /** What it's about, in pixels along the plot: a place, or the two ends of a stretch. */
  from: number;
  to?: number;
  /** How large the plot is. It stays inside, and under `top` when there are words along there. */
  width: number;
  height: number;
  top?: number;
  /** How far down what it's about is, when that's a point and not everything over a place: it stands a little below, or above where there's no room. */
  y?: number;
  /** Where the hand is, when it's a finger: the card is never under it, and stands along the top. */
  finger?: { x: number; y: number } | null;
  /** From what height to what height there's something to see between two places along the plot. The card goes where it covers least of it. */
  busy?: (left: number, right: number) => readonly [top: number, bottom: number] | null;
};

export type Card = {
  /** Puts it where it belongs, and shows it. */
  place: (at: CardPlace) => void;
  hide: () => void;
  stop: () => void;
};

const AWAY = 14;
const EDGE = 6;

/**
 * Puts a card beside what's being read. It goes along with the hand to the
 * pixel, keeps to the side and to the end of the plot where it hides least, and
 * glides over when the other one has become much better. The element is
 * positioned, and shown while it has data-open.
 */
export function createCard(element: HTMLElement): Card {
  let [wide, tall] = [0, 0];
  let now: CardPlace | null = null;
  let side: "after" | "before" = "after";
  let low = false;
  let stay = 0;
  let base = 0;
  const put = () => askWrite(() => void (element.style.transform = `translate(${(base + aside.value).toFixed(1)}px, ${down.value.toFixed(1)}px)`));
  const aside = createSpring(AWAY, put, 0.3);
  const down = createSpring(EDGE, put, 0.3);

  const place = (at: CardPlace, jump: boolean) => {
    now = at;
    const { from, to, width, height, top: roof = 0, y, finger, busy } = at;
    if (!wide || !width) return;
    const under = y === undefined ? 0 : y + AWAY + tall + EDGE > height && y - AWAY - tall > roof - AWAY ? y - AWAY - tall : y + AWAY;
    const ends = y === undefined ? ([roof + EDGE, Math.max(roof + EDGE, height - tall - EDGE)] as const) : ([under, under] as const);
    /** How much it would hide standing there. */
    const hides = (left: number, bottom: boolean) => {
      const seen = busy?.(left, left + wide);
      if (!seen) return 0;
      const top = ends[Number(bottom)];
      return Math.max(0, Math.min(seen[1], top + tall) - Math.max(seen[0], top)) / tall;
    };
    const [left, right] = to === undefined ? [from, from] : [between(Math.min(from, to), 0, width), between(Math.max(from, to), 0, width)];
    if (finger) {
      // Beside a finger while there's room there, over it where there isn't.
      const x = between(finger.x > width / 2 ? finger.x - AWAY * 2 - wide : finger.x + AWAY * 2, EDGE, Math.max(EDGE, width - wide - EDGE));
      low = finger.y < ends[0] + tall + 20 && finger.x > x - 20 && finger.x < x + wide + 20;
      base = x;
      aside.jump(0);
    } else {
      const spots = { after: right + AWAY, before: left - AWAY - wide };
      const room = { after: spots.after + wide <= width + 2, before: spots.before >= -2 };
      const cost = (way: "after" | "before", bottom: boolean) => (room[way] ? 0 : 4) + hides(spots[way], bottom) - (way === side && bottom === low ? 0.35 : 0);
      const [best] = (["after", "before"] as const).flatMap((way) => [false, true].map((bottom) => ({ way, bottom, cost: cost(way, bottom) }))).sort((one, other) => one.cost - other.cost);
      ({ way: side, bottom: low } = best);
      base = right;
      let x = spots[side];
      if (!room[side]) {
        // Neither side has room: it stays in the plot, at the end where it's over the least.
        const ways = [0, width - wide].flatMap((at) => [false, true].map((bottom) => ({ at: Math.max(0, at), bottom, cost: hides(at, bottom) + Math.max(0, Math.min(right, at + wide) - Math.max(left, at)) / wide / 2 + (at === stay && bottom === low ? 0 : 0.2) }))).sort((one, other) => one.cost - other.cost);
        ({ at: x, bottom: low } = ways[0]);
        stay = x;
      }
      const goal = x - right;
      // A stretch being drawn has an end that moves and one that doesn't. Only beside a single place there's something to glide over.
      if (jump || to !== undefined || !room[side]) aside.jump(goal);
      else if (aside.target !== goal) aside.to(goal, { response: 0.26 });
    }
    const top = ends[Number(low)];
    // Beside a point it goes along with the hand, up and down as well.
    if (jump || (y !== undefined && !finger)) down.jump(top);
    else if (down.target !== top) down.to(top, { response: 0.26 });
    put();
  };
  const sized = onSize([element], () => {
    [wide, tall] = [element.offsetWidth, element.offsetHeight];
    return () => now && place(now, !element.hasAttribute("data-open"));
  });
  return {
    place(at) {
      const open = element.hasAttribute("data-open");
      place(at, !open || keyboardInitiated());
      if (!open) element.setAttribute("data-open", "");
    },
    hide() {
      element.removeAttribute("data-open");
    },
    stop() {
      sized();
      aside.stop();
      down.stop();
    },
  };
}

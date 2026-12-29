/*
 * A card on its way into the fire. What leaves the hand is a double that's
 * nobody's: it goes where the card was put, burns from its tail as it flies, and
 * is gone in the moment it does what it does, so that nothing lies over that.
 */
import { prefersReducedMotion } from "@bisel/react";

export type Spot = { x: number; y: number };
/** Milliseconds it burns for, on its way. */
const BURNS = 110;

let taken: { double: HTMLElement; middle: Spot; turn: number; keyed: boolean } | null = null;

/** Copies the card as it's held right now. Its picture has to be drawn again: the copy of a canvas is an empty one. */
export function takeUp(layer: HTMLElement | null, card: string) {
  leaveIt();
  const held = layer?.parentElement?.querySelector<HTMLElement>(`[data-card="${card}"]`);
  const front = held?.querySelector<HTMLElement>(".embers-face")?.parentElement;
  if (!layer || !held || !front || document.hidden) return;
  const [box, inside] = [held.getBoundingClientRect(), layer.getBoundingClientRect()];
  const { a, b } = new DOMMatrix(getComputedStyle(held).transform);
  const double = document.createElement("div");
  double.className = "embers-thrown";
  const copy = front.cloneNode(true) as HTMLElement;
  const boards = front.querySelectorAll("canvas");
  copy.querySelectorAll("canvas").forEach((board, at) => boards[at].width && board.getContext("2d")!.drawImage(boards[at], 0, 0));
  const rim = document.createElement("span");
  rim.className = "embers-thrown-rim";
  double.append(rim, copy);
  const middle = { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  const [turn, size] = [(Math.atan2(b, a) * 180) / Math.PI, Math.hypot(a, b)];
  Object.assign(double.style, { left: `${middle.x - inside.left - held.offsetWidth / 2}px`, top: `${middle.y - inside.top - held.offsetHeight / 2}px`, width: `${held.offsetWidth}px`, height: `${held.offsetHeight}px`, transform: `rotate(${turn}deg) scale(${size})` });
  layer.append(double);
  taken = { double, middle, turn, keyed: held.querySelector("button")!.matches(":focus-visible") };
}
/** Nothing came of it. */
export function leaveIt() {
  taken?.double.remove();
  taken = null;
}

/** What's left of it: everything over a ragged line that goes up from its foot. */
function left(burnt: number, over: number, wild: number) {
  const line = Array.from({ length: 10 }, (_, at) => {
    const tooth = ((at * 7 + wild * 5) % 4) * 3.2 + (at % 2 ? 7 : 0);
    return `${(108 - at * 12.9).toFixed(1)}% ${(118 - burnt * 136 - tooth + over).toFixed(1)}%`;
  });
  return `polygon(-8% -8%, 108% -8%, ${line.join(", ")})`;
}

/** Off it goes. Without a card in the air it says so. */
export function throwTo(to: Spot, { long, slowly = false }: { /** Milliseconds until it does what it does. */ long: number; /** It's laid on the coal, and not thrown. */ slowly?: boolean }): boolean {
  if (!taken) return false;
  const { double, middle, turn, keyed } = taken;
  taken = null;
  const [x, y] = [to.x - middle.x, to.y - middle.y];
  const done = () => double.remove();
  const calm = prefersReducedMotion();
  const small = slowly ? 0.56 : 0.5;
  const there = `translate(${x}px, ${y}px) rotate(${calm || keyed ? 0 : turn + (x < 0 ? -9 : 9)}deg) scale(${small})`;
  if (calm) {
    const fades = double.animate([{ opacity: 1 }, { opacity: 0 }], { duration: long, fill: "forwards" });
    fades.onfinish = fades.oncancel = done;
    return true;
  }
  const flight = double.animate(
    // From the keys nothing travels, here as anywhere: it's there, and burns.
    keyed ? [{ transform: there }, { transform: there }]
      : slowly ? [{ transform: double.style.transform, easing: "cubic-bezier(.3,.7,.4,1)" }, { transform: `translate(${x}px, ${y - 34}px) rotate(0deg) scale(${small})`, offset: 0.36, easing: "ease-in" }, { transform: `translate(${x}px, ${y + 6}px) rotate(3deg) scale(${small})` }]
        : [{ transform: double.style.transform, easing: "cubic-bezier(.5,.1,.85,.6)" }, { transform: there }],
    { duration: long, fill: "forwards" },
  );
  flight.onfinish = flight.oncancel = done;
  const burns = slowly ? long * 0.72 : BURNS;
  const timing = { duration: burns, delay: long - burns, fill: "both" as const };
  const [rim, front] = double.children;
  const steps = slowly ? 9 : 4;
  const film = (over: number) => Array.from({ length: steps }, (_, at) => ({ clipPath: left(at / (steps - 1), over, at) }));
  front.animate(film(0), timing);
  rim.animate(film(slowly ? 7 : 12), timing);
  return true;
}

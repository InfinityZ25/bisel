/*
 * The light round whatever is being held in the mind: a line in eight pieces, so
 * that going from a small key to a large cartridge moves and stretches them and
 * lays nothing out again. It's over dialogs too, and it carries the lamp along.
 */
import { createPose, everyFrame, layAbove, moveLamp } from "@bisel/react";

import type { Box, Way } from "../../parts/pad/way.js";

/** Between what it's round and the line, and how thick the line is. */
const [GAP, LINE] = [4, 3];
const corners = ["border-top-left-radius", "border-top-right-radius", "border-bottom-right-radius", "border-bottom-left-radius"] as const;
const ways = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] } as const;

/** A colour by its hue and how much of it there is. */
export type Ink = { hue?: number; chroma?: number };
export type Ring = {
  /** Goes to it, and from then on stays with it wherever it goes. `own` is for a cartridge and what's about it: there it has the cartridge's colour, and anywhere else the machine's. */
  to: (element: HTMLElement, quick?: boolean, own?: boolean) => void;
  ink: (ink: Ink) => void;
  /** There's nothing that way: it gives, and comes back. */
  bump: (way: Way) => void;
  /** Pressed: it closes in for a moment. */
  press: () => void;
  show: (shown: boolean) => void;
  readonly shown: boolean;
  /** Where it last was, for whoever has to find the way from there. */
  readonly box: Box | null;
  stop: () => void;
};

/** `onLost` when what it's round is taken off the page. Safari's engine tells nobody that the focus went with it. */
export function makeRing(onLost: () => void): Ring {
  const root = document.createElement("div");
  root.className = "con-ring";
  const piece = (name: string) => {
    const made = document.createElement("i");
    made.dataset.part = name;
    root.append(made);
    return made.style;
  };
  const [top, right, bottom, left] = ["top", "right", "bottom", "left"].map(piece);
  const turns = ["0", "1", "2", "3"].map((name) => piece(name));
  let away: (() => void) | null = null;
  let [round, shown, target, until, box] = [16, false, null as HTMLElement | null, 0, null as Box | null];

  const pose = createPose({ x: 0, y: 0, width: 0, height: 0, offX: 0, offY: 0, in: 0 }, {
    precision: { x: 0.1, y: 0.1, width: 0.1, height: 0.1, offX: 0.1, offY: 0.1, in: 0.05 },
    draw: (now) => {
      const out = GAP + LINE - now.in;
      const [x, y, width, height] = [now.x + now.offX - out, now.y + now.offY - out, now.width + out * 2, now.height + out * 2];
      const r = Math.min(round, width / 2, height / 2);
      const [across, down] = [Math.max(0, width - r * 2), Math.max(0, height - r * 2)];
      // A pixel into the corners at each end, or there would be a hair of nothing between them.
      top.transform = `translate(${x + r - 1}px, ${y}px) scaleX(${(across + 2) / 100})`;
      bottom.transform = `translate(${x + r - 1}px, ${y + height - LINE}px) scaleX(${(across + 2) / 100})`;
      left.transform = `translate(${x}px, ${y + r - 1}px) scaleY(${(down + 2) / 100})`;
      right.transform = `translate(${x + width - LINE}px, ${y + r - 1}px) scaleY(${(down + 2) / 100})`;
      const small = r / round;
      [[x, y], [x + width - r, y], [x + width - r, y + height - r], [x, y + height - r]].forEach(([atX, atY], index) => (turns[index].transform = `translate(${atX}px, ${atY}px) scale(${small})`));
      if (shown) moveLamp({ x: x + width / 2, y: y + height * 0.42 });
    },
  });

  const measure = () => {
    if (!target?.isConnected) return null;
    const { x, y, width, height } = target.getBoundingClientRect();
    return width ? { x, y, width, height } : null;
  };
  /** Whatever it's round may still be on its way to its own place. It's looked at until it has been still for a while, and then no more. */
  let following = false;
  const follow = (milliseconds = 700) => {
    until = Math.max(until, performance.now() + milliseconds);
    if (following) return;
    following = true;
    everyFrame((_, now) => {
      if (shown && target && !target.isConnected) {
        onLost();
        return (following = false);
      }
      const next = shown ? measure() : null;
      if (next) {
        if (Math.abs(next.x - pose.goal("x")) + Math.abs(next.y - pose.goal("y")) + Math.abs(next.width - pose.goal("width")) + Math.abs(next.height - pose.goal("height")) > 0.4) {
          go(next, true);
          until = Math.max(until, now + 300);
        }
        box = next;
      }
      following = shown && now < until;
      return following;
    });
  };
  const go = (next: Box, quick: boolean) => pose.go(next, { response: quick ? 0.13 : 0.2, damping: quick ? 1 : 0.84 });

  const again = () => shown && follow(180);
  const listening = new AbortController();
  addEventListener("scroll", again, { capture: true, passive: true, signal: listening.signal });
  addEventListener("resize", again, { signal: listening.signal });

  const show = (next: boolean) => {
    if (shown === next) return;
    shown = next;
    if (next) {
      away ??= layAbove(root);
      root.dataset.shown = "";
      // It comes up where it's wanted, and doesn't fly there from where it was put out.
      const here = measure();
      if (here) pose.put((box = here));
      follow();
    } else {
      delete root.dataset.shown;
      moveLamp(null);
    }
  };
  return {
    to(element, quick = false, own = false) {
      root.toggleAttribute("data-own", own);
      const known = target;
      target = element;
      const next = measure();
      if (!next) return;
      const style = getComputedStyle(element);
      const corner = Math.max(...corners.map((name) => parseFloat(style.getPropertyValue(name)) || 0));
      round = Math.max(8, Math.min(corner, next.width / 2, next.height / 2) + GAP + LINE);
      root.style.setProperty("--r", `${round}px`);
      // Over whatever has been opened since.
      if (shown) away = layAbove(root);
      if (!known || !box) pose.put(next);
      else go(next, quick);
      box = next;
      follow();
    },
    ink({ hue = 241, chroma = 0.11 }) {
      root.style.setProperty("--own-hue", String(hue));
      root.style.setProperty("--own-chroma", String(chroma));
    },
    bump(way) {
      const [x, y] = ways[way];
      pose.go({ offX: 0, offY: 0 }, { response: 0.26, damping: 0.45, speed: { offX: x * 260, offY: y * 260 } });
    },
    press() {
      pose.go({ in: 0 }, { response: 0.24, damping: 0.6, speed: { in: 90 } });
      // What's pressed may be what moves: a sheet's own handle goes up with the sheet.
      follow();
    },
    show,
    get shown() {
      return shown;
    },
    get box() {
      return box;
    },
    stop() {
      listening.abort();
      pose.stop();
      target = null;
      show(false);
      away?.();
    },
  };
}

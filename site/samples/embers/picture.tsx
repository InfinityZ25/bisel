/* A print, hung in the page: cut once for its size, and again when the page changes its clothes. */
import { cn } from "@bisel/react";
import { useEffect, useRef } from "react";

import { getInks, onInks } from "./art/inks.js";
import { pictures } from "./art/pictures.js";
import { lay, printPicture } from "./art/print.js";
import { scenes, type SceneName } from "./art/scenes.js";
import { backs, sheets, trinkets } from "./art/trinkets.js";
import type { CardName } from "./rules/cards.js";
import type { CharmName } from "./rules/charms.js";

type Kind = keyof typeof sheets;
export type PictureOf = { kind: "card"; name: CardName } | { kind: "charm"; name: CharmName } | { kind: "scene"; name: SceneName } | { kind: "back"; name: "back" };

const pictureOf = (of: PictureOf) => (of.kind === "card" ? pictures[of.name] : of.kind === "charm" ? trinkets[of.name] : of.kind === "scene" ? scenes[of.name] : backs);
/** Everything that's been printed, by what it is and how large. */
const printed = new Map<string, OffscreenCanvas>();
/** The last one of each, for as long as another size of it takes. */
const like = new Map<string, OffscreenCanvas>();
let of = "";

/** Cutting takes a moment. Several at once take turns, so that nothing stands still for them. */
const waiting: (() => void)[] = [];
let due = 0;
function work() {
  due = 0;
  const until = performance.now() + 7;
  do waiting.shift()?.();
  while (waiting.length && performance.now() < until);
  if (waiting.length) due = requestAnimationFrame(work);
}

function print(board: HTMLCanvasElement, what: PictureOf) {
  const sheet = sheets[what.kind];
  // One that fills its frame is as wide as its height asks for.
  const width = Math.round(Math.max(board.clientWidth, (board.clientHeight * sheet[0]) / sheet[1]) * Math.min(2, devicePixelRatio || 1));
  if (!board.clientWidth) return;
  const inks = getInks();
  // Other inks, and all of it has to be cut again.
  if (inks.block + inks.glow + inks.paper !== of) {
    printed.clear();
    like.clear();
    of = inks.block + inks.glow + inks.paper;
  }
  const key = `${what.kind} ${what.name} ${width}`;
  const name = `${what.kind} ${what.name}`;
  const show = (done = printed.get(key)!) => {
    board.width = done.width;
    board.height = done.height;
    board.getContext("2d")!.drawImage(done, 0, 0);
  };
  if (printed.has(key)) return show();
  if (like.has(name)) show(like.get(name));
  waiting.push(() => {
    if (!printed.has(key)) {
      const done = new OffscreenCanvas(width, Math.round((width * sheet[1]) / sheet[0]));
      printPicture(done.getContext("2d")!, name, pictureOf(what), getInks(), width, sheet);
      printed.set(key, done);
      like.set(name, done);
    }
    if (board.isConnected) show();
  });
  due ||= requestAnimationFrame(work);
}

/** Cards that will be drawn before long are cut while nobody is doing anything, one at a time. */
export function cutAhead(names: Iterable<CardName>): () => void {
  const left = [...new Set(names)];
  const [ask, cancel] = "requestIdleCallback" in window ? [requestIdleCallback, cancelIdleCallback] : [(next: () => void) => setTimeout(next, 200), clearTimeout];
  let asked = 0;
  const next = () => {
    const name = left.shift();
    if (!name) return;
    lay(`card ${name}`, pictures[name].shapes, sheets.card);
    asked = Number(ask(next));
  };
  asked = Number(ask(next));
  return () => cancel(asked);
}

/** It says nothing by itself: whatever it's a picture of is written beside it. */
export function Picture({ className, ...what }: PictureOf & { className?: string }) {
  const board = useRef<HTMLCanvasElement>(null);
  const { kind, name } = what;
  useEffect(() => {
    const element = board.current!;
    let wide = "";
    const again = () => print(element, { kind, name } as PictureOf);
    const look = () => {
      const now = `${element.clientWidth} ${element.clientHeight}`;
      if (now === wide) return;
      wide = now;
      again();
    };
    // If it's been printed before, it's there from the first moment.
    look();
    const size = new ResizeObserver(look);
    size.observe(element);
    const quiet = onInks(again);
    return () => {
      size.disconnect();
      quiet();
    };
  }, [kind, name]);
  return <canvas ref={board} aria-hidden data-kind={kind satisfies Kind} data-name={name} className={cn("embers-picture", className)} />;
}

const leaves = new Map<CardName, string>();
/** Only the lines of a card's picture, where they are on the card: that's where its foil goes. */
export function leafOf(name: CardName): string {
  if (!leaves.has(name)) {
    const board = document.createElement("canvas");
    [board.width, board.height] = [360, 504];
    const print = new OffscreenCanvas(340, 255);
    const white = { block: "transparent", paper: "#fff", glow: "#fff", warm: "#fff" };
    printPicture(print.getContext("2d")!, `card ${name}`, pictures[name], white, 340, sheets.card);
    board.getContext("2d")!.drawImage(print, 10, 10);
    leaves.set(name, `url(${board.toDataURL()})`);
  }
  return leaves.get(name)!;
}

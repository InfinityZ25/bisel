/*
 * What's on the sheet, and how it turns into the next thing. A poster, one
 * moment of a film, its trailer, the film: between any two of them nothing is
 * cut. What was there lies over what comes, and goes.
 */
import type { FilmId } from "./films.js";
import { ease, TALL, WIDE, type Poster } from "./posters/press.js";
import { grain } from "./print.js";
import { hasReel, reels, type ReelId } from "./reels.js";
import { rostrum, ROSTRUM } from "./rostrum.js";
import { ACROSS, DOWN, type Scene } from "./scenes/kit.js";

/** What it's showing: what it came out of, a trailer, or the film. */
export type Mode = "poster" | "trailer" | "film";
/** Where each has got to, in seconds. `pinned` is the moment of the film it came out of, if that wasn't a poster. */
export type Reading = { mode: Mode; at: number; along: number; pinned: number | null };

/** What a trailer shows so far in, cut together from the film. */
export function cuttingOf(film: ReelId, along: number) {
  let left = along;
  for (const [from, long] of reels[film].trailer) {
    if (left < long) return { at: from + left, dark: Math.max(1 - ease(0, 0.3, left), ease(long - 0.3, long, left)) };
    left -= long;
  }
  return null;
}
export const trailerLong = (film: FilmId) => (hasReel(film) ? reels[film].trailer.reduce((sum, [, long]) => sum + long, 0) : ROSTRUM);

export function createPicture(canvas: HTMLCanvasElement, read: () => Reading) {
  const pen = canvas.getContext("2d", { alpha: false })!;
  let film: FilmId | null = null;
  let poster: Poster | null = null;
  let scene: Scene | null = null;
  let announced: ReturnType<typeof rostrum> | null = null;
  /** The poster with its ground out to the sides. */
  const opened = document.createElement("canvas");
  /** What was there before, how much of it is left, and in how many seconds it goes. */
  const before = document.createElement("canvas");
  let [left, pace] = [0, 1];

  const drawOpened = () => {
    opened.width = canvas.width;
    opened.height = canvas.height;
    const [on, scale] = [opened.getContext("2d")!, opened.height / TALL];
    on.setTransform(scale, 0, 0, scale, (opened.width - WIDE * scale) / 2, 0);
    poster!(on, 0);
    const wide = opened.width / scale;
    grain(on, (WIDE - wide) / 2, 0, wide, TALL, 2.4);
  };
  const drawPoster = () => {
    if (!poster) return;
    if (opened.width !== canvas.width || opened.height !== canvas.height) drawOpened();
    pen.drawImage(opened, 0, 0);
  };
  const drawScene = (at: number, dark = 0) => {
    pen.save();
    pen.scale(canvas.width / ACROSS, canvas.height / DOWN);
    scene!(pen, at);
    if (dark) {
      pen.fillStyle = `rgb(6 7 9 / ${dark})`;
      pen.fillRect(0, 0, ACROSS, DOWN);
    }
    pen.restore();
  };
  const draw = () => {
    if (!canvas.width || !film) return;
    if (left < 1) {
      const { mode, at, along, pinned } = read();
      if (mode === "trailer" && announced) announced(pen, along, canvas.width, canvas.height);
      else if (scene && (mode !== "poster" || pinned !== null)) {
        const cut = mode === "trailer" ? cuttingOf(film as ReelId, along) : { at: mode === "film" ? at : pinned!, dark: 0 };
        if (cut) drawScene(cut.at, cut.dark);
      } else drawPoster();
    }
    if (left <= 0) return;
    pen.globalAlpha = left;
    pen.drawImage(before, 0, 0, canvas.width, canvas.height);
    pen.globalAlpha = 1;
  };

  return {
    draw,
    /** Another film. `given` is what there is of it already. */
    thread(next: FilmId, given: Scene | null) {
      [film, scene, poster, announced, left] = [next, given, null, null, 0];
      opened.width = 0;
    },
    set poster(next: Poster) {
      poster = next;
      opened.width = 0;
      if (film && !hasReel(film)) announced = rostrum(film, next);
    },
    set scene(next: Scene) {
      scene = next;
    },
    /** What's there now goes, in so many seconds, and what it's reading comes. */
    turn(seconds: number) {
      if (!canvas.width) return;
      [before.width, before.height] = [canvas.width, canvas.height];
      before.getContext("2d")!.drawImage(canvas, 0, 0);
      [left, pace] = [1, seconds];
    },
    /** So much later. Whether there's still something of the old one to see. */
    pass(seconds: number) {
      left = Math.max(0, left - seconds / pace);
      return left > 0;
    },
    get turning() {
      return left > 0;
    },
  };
}

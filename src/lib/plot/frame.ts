/*
 * The one frame loop of every chart on the page. What moves goes first, then
 * what's drawn: so whatever a view does in a frame is on the screen in that
 * same frame, in all the charts that share it. It stops when nobody asks.
 */

import { since } from "../clock.js";

/** Seconds since the frame before, and the time now in milliseconds. Give back true to be asked again on the next one. */
export type Work = (elapsed: number, now: number) => boolean | void;

const moves = new Set<Work>();
const draws = new Set<Work>();
/** What's to be written on the page once all of it is drawn. */
const writes: (() => void)[] = [];
let drawing = false;
let frame = 0;
let last = 0;

function turn(works: Set<Work>, elapsed: number, now: number) {
  const due = [...works];
  works.clear();
  for (const work of due) {
    // One chart that fails doesn't stop the others.
    try {
      if (work(elapsed, now)) works.add(work);
    } catch (error) {
      reportError(error);
    }
  }
}

function tick(now: number) {
  // A long frame is a hitch. What moves goes on from where it was last seen.
  const elapsed = Math.min(since(last, now), 0.064);
  last = now;
  frame = 0;
  drawing = true;
  turn(moves, elapsed, now);
  turn(draws, elapsed, now);
  drawing = false;
  for (const write of writes.splice(0)) {
    try {
      write();
    } catch (error) {
      reportError(error);
    }
  }
  if (moves.size || draws.size) wake();
  else if (!frame) last = 0;
}
const wake = () => void (frame ||= requestAnimationFrame(tick));

const asker = (works: Set<Work>) => (work: Work) => {
  works.add(work);
  wake();
  return () => void works.delete(work);
};

/** Has something moved on the next frame, once however often it's asked. Gives back what takes it back. */
export const askMove = asker(moves);
/** Has something drawn on the next frame, after all that moves has moved. */
export const askDraw = asker(draws);
/**
 * Writes on the page when every chart has drawn, in the same frame. A canvas
 * that's told a font has the browser work out the styles of all that was
 * written since the last time: with six charts that write in between, six
 * times a frame. Outside a frame it's done at once.
 */
export const askWrite = (write: () => void) => void (drawing ? writes.push(write) : write());

import { blend, type Ink } from "./canvas.js";
import { SECONDS } from "./model/day.js";
import type { Market } from "./model/market.js";
import { instruments } from "./model/names.js";

/*
 * The whole market on one ribbon: a column for every minute of the day, and in
 * it all sixty of them, those that are up the most at the top. Where the two
 * colours meet is how the day's going; how strong they are is how far.
 */

export const MINUTES = SECONDS / 60;
const MANY = instruments.length;
/** A move this large has all the colour there is. */
const FAR = 0.03;

export type Ribbon = {
  readonly canvas: HTMLCanvasElement;
  /** How many minutes of it have been drawn. */
  readonly until: number;
  /** Adds the minutes that have gone since. Says whether there were any. */
  fill: (market: Market, ink: Ink) => boolean;
  /** How many were up and down at a minute. */
  count: (market: Market, minute: number) => [up: number, down: number];
  /** From the beginning again: the colours are others. */
  empty: () => void;
};

/** The colours from far down to far up, as 256 of them, on the surface it's on. */
function tones(ink: Ink): Uint8ClampedArray {
  const out = new Uint8ClampedArray(256 * 3);
  const [ground, up, down] = [ink.rgb("surface-3"), ink.rgb("up"), ink.rgb("down")];
  for (let at = 0; at < 256; at += 1) {
    const share = (at - 127.5) / 127.5;
    const much = Math.min(1, 0.07 + 0.93 * Math.abs(share) ** 0.72);
    out.set(blend(ground, share > 0 ? up : down, much * 0.94), at * 3);
  }
  return out;
}
const toneAt = (change: number) => Math.max(0, Math.min(255, Math.round(127.5 + (change / FAR) * 127.5)));

export function createRibbon(): Ribbon {
  const canvas = Object.assign(document.createElement("canvas"), { width: MINUTES, height: MANY });
  const context = canvas.getContext("2d")!;
  const column = context.createImageData(1, MANY);
  const changes = new Float64Array(MANY);
  let until = 0;
  let colours: Uint8ClampedArray | null = null;
  return {
    canvas,
    get until() { return until; },
    fill(market, ink) {
      const to = Math.floor(market.clock / 60);
      if (to <= until) return false;
      colours ??= tones(ink);
      for (; until < to; until += 1) {
        for (let at = 0; at < MANY; at += 1) changes[at] = market.change(at, (until + 1) * 60);
        changes.sort();
        for (let row = 0; row < MANY; row += 1) {
          const tone = toneAt(changes[MANY - 1 - row]) * 3;
          column.data.set([colours[tone], colours[tone + 1], colours[tone + 2], 255], row * 4);
        }
        context.putImageData(column, until, 0);
      }
      return true;
    },
    count(market, minute) {
      let [up, down] = [0, 0];
      for (let at = 0; at < MANY; at += 1) {
        const change = market.change(at, Math.max(60, minute * 60));
        if (change > 0.0002) up += 1;
        else if (change < -0.0002) down += 1;
      }
      return [up, down];
    },
    empty() {
      until = 0;
      colours = null;
      context.clearRect(0, 0, MINUTES, MANY);
    },
  };
}

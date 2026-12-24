/*
 * Somewhere on the page a picture comes out of, and goes back into: a poster, a
 * frame of the film, or the window. They have one thing in common. The whole
 * picture is there, two by one, and less of it is seen.
 */
import { TALL, WIDE } from "./posters/press.js";

export type Box = { left: number; top: number; width: number; height: number };
/** What isn't seen of a picture at each of its sides, as a share of it. */
export type Crop = { top: number; right: number; bottom: number; left: number };
export type Seat = {
  element: HTMLElement;
  /** Where all of the picture would be. */
  place: Box;
  crop: Crop;
  /** How round the corners of what's seen are, in pixels. */
  round: number;
  /** The second of the film that's in it, or null when it's a poster. */
  second: number | null;
};

export const WHOLE: Crop = { top: 0, right: 0, bottom: 0, left: 0 };
export const boxOf = (element: Element): Box => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
};

/** What a poster is of a picture as tall as it is: the middle of it. */
const ASIDE = (1 - WIDE / TALL / 2) / 2;

export function seatOf(element: HTMLElement): Seat {
  const box = boxOf(element);
  const round = parseFloat(getComputedStyle(element).borderTopLeftRadius) || 0;
  const { second } = element.dataset;
  const canvas = second === undefined ? null : element.querySelector<HTMLCanvasElement>("canvas[data-fit]");
  if (!canvas) return { element, place: { left: box.left + box.width / 2 - box.height, top: box.top, width: box.height * 2, height: box.height }, crop: { ...WHOLE, left: ASIDE, right: ASIDE }, round, second: null };
  // A still says how much of the picture it's showing, and from where.
  const [x, y, width] = canvas.dataset.fit!.split(" ").map(Number);
  const on = boxOf(canvas);
  const size = on.width / canvas.offsetWidth;
  const place = { left: on.left + x * size, top: on.top + y * size, width: width * size, height: (width * size) / 2 };
  const off = (much: number) => Math.min(0.9, Math.max(0, much));
  return {
    element, place, round, second: Number(second),
    crop: {
      left: off((box.left - place.left) / place.width), right: off((place.left + place.width - box.left - box.width) / place.width),
      top: off((box.top - place.top) / place.height), bottom: off((place.top + place.height - box.top - box.height) / place.height),
    },
  };
}

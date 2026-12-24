/* The films that are in the building, threaded: each at the sizes it's been asked for, once. */
import type { FilmId } from "./films.js";
import { hasReel, reels } from "./reels.js";
import { ACROSS, type Scene } from "./scenes/kit.js";

const made = new Map<string, Promise<Scene>>();
/** Those that are done, the largest last. */
const done = new Map<FilmId, [scale: number, scene: Scene][]>();

/** So many pixels to a unit for a picture this wide, in whole steps, so that the small ones share a reel. */
export const scaleFor = (width: number) => Math.min(4, Math.max(1, Math.ceil((width * Math.min(2, devicePixelRatio)) / ACROSS)));
/** The moving picture of a film, threaded for one size. */
export function threaded(film: FilmId, scale: number): Promise<Scene> | null {
  if (!hasReel(film)) return null;
  const key = `${film} ${scale}`;
  const coming = made.get(key) ?? reels[film].make().then((make) => make(scale));
  if (!made.has(key)) {
    made.set(key, coming);
    void coming.then((scene) => done.set(film, [...(done.get(film) ?? []), [scale, scene] as [number, Scene]].sort(([a], [b]) => a - b)));
  }
  return coming;
}
/** What there is of it already: at this size if it can be, or the nearest to it. */
export const threadedNow = (film: FilmId, scale: number): Scene | null => {
  const all = done.get(film);
  return all ? (all.find(([size]) => size >= scale) ?? all.at(-1)!)[1] : null;
};
/** Has a film nearer to hand, for somebody who's looking at its poster. */
export const fetchReel = (film: FilmId) => void (hasReel(film) && reels[film].make());

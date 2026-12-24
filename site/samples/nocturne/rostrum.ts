/*
 * What a film that's out on loan is announced with. All there is of it in the
 * building is its poster, so somebody has put that under the camera and moved
 * it about, the way it was done before there was money.
 */
import type { FilmId } from "./films.js";
import { ease, mix, type Pen, type Poster } from "./posters/press.js";

/** A place on the poster, and how near. At 1 the whole height of it is in the picture, at 3 just its width. */
type Look = [x: number, y: number, near: number];
type Shot = { from: Look; to: Look; long: number };

/** The two things on each worth a closer look. */
const details: Partial<Record<FilmId, [Look, Look]>> = {
  umbrellas: [[60, 120, 3.6], [139, 57, 5]], reverse: [[60, 60, 3.6], [140, 262, 3.6]], surveyor: [[70, 210, 3.4], [112, 98, 5]], landing: [[60, 90, 3.2], [104, 140, 4.4]],
  tall: [[70, 210, 3.2], [148, 58, 4.4]], snowed: [[90, 120, 3.4], [80, 226, 4.4]], garden: [[90, 200, 3.4], [132, 122, 4.8]], pistols: [[158, 160, 4.4], [52, 160, 4]],
  floors: [[60, 220, 3.4], [142, 80, 4]], menders: [[60, 120, 3.4], [140, 250, 4.2]], length: [[100, 220, 3.2], [104, 100, 4.4]], insured: [[70, 230, 3.2], [82, 110, 4]],
  address: [[100, 210, 3.2], [160, 50, 4.6]], birches: [[60, 200, 3.2], [150, 94, 5.2]], nil: [[100, 226, 3.6], [98, 74, 4.2]], volcano: [[60, 238, 4], [104, 90, 3.6]],
  spare: [[50, 200, 3.6], [100, 156, 4.8]], cat: [[100, 212, 3.8], [100, 134, 3.4]],
};

const shots = (film: FilmId): Shot[] => {
  const [first, second] = details[film] ?? [[70, 200, 3.4], [110, 100, 4.2]];
  const off = ([x, y, near]: Look, across: number, down: number, much: number): Look => [x + across, y + down, near * much];
  return [
    { from: off(first, -14, 5, 0.94), to: off(first, 12, -4, 1), long: 4.2 },
    { from: off(second, 9, 6, 0.86), to: off(second, -3, -1, 1.04), long: 4.4 },
    { from: [100, 150, 1.9], to: [100, 150, 1], long: 6.4 },
  ];
};
export const ROSTRUM = 15;

/** Draws the picture, `across` by `down` pixels, so many seconds in. */
export function rostrum(film: FilmId, poster: Poster) {
  const all = shots(film);
  return (pen: Pen, seconds: number, across: number, down: number) => {
    let left = seconds;
    const shot = all.find(({ long }) => (left < long ? true : ((left -= long), false))) ?? all[2];
    const at = ease(0, 1, Math.min(1, left / shot.long));
    const [x, y, near] = shot.from.map((value, index) => mix(value, shot.to[index], shot === all[2] ? at : left / shot.long));
    const size = (down / 300) * near;
    pen.save();
    pen.translate(across / 2 - x * size, down / 2 - y * size);
    pen.scale(size, size);
    poster(pen, seconds * 0.9);
    pen.restore();
    // From one to the next through the dark, and up out of it at the start.
    const dark = shot === all[2] ? 1 - ease(0, 0.35, left) : Math.max(1 - ease(0, 0.35, left), ease(shot.long - 0.3, shot.long, left));
    if (dark <= 0) return;
    pen.fillStyle = `rgb(6 7 9 / ${dark})`;
    pen.fillRect(0, 0, across, down);
  };
}

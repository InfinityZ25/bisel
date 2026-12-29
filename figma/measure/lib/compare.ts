/*
 * How far apart two pictures are, as an eye would say it. A letter that's a pixel
 * to the left isn't a difference, and a button in another blue is.
 */
import type { Picture } from "./png.ts";

export type Place = { /** In the same units as measure's boxes. */ box: [number, number, number, number]; /** How much of it, in hundredths of the way from black to white. 2 can just be seen. */ by: number };
export type Compared = { score: number; /** How many of a hundred pixels are seen to be different. */ different: number; sizes: [string, string]; /** Where the second had to be put to match. */ moved?: [number, number]; places: Place[]; picture: Picture };
export type How = { /** How far a pixel may have gone, in pixels of the picture. */ near?: number; /** What's behind something see-through. */ behind?: [number, number, number]; scale?: number; /** Leaves out these places. */ skip?: [number, number, number, number][]; trim?: boolean };

const LINEAR = Float32Array.from({ length: 256 }, (_, at) => (at / 255 <= 0.04045 ? at / 255 / 12.92 : ((at / 255 + 0.055) / 1.055) ** 2.4));
/** Every pixel as light, and two ways of colour, where the same step looks as big everywhere. */
function seen({ width, height, data }: Picture) {
  const found = new Float32Array(width * height * 3);
  const kept = new Map<number, [number, number, number]>();
  const pixels = new Uint32Array(data.buffer, data.byteOffset, width * height);
  for (let at = 0; at < pixels.length; at += 1) {
    let lab = kept.get(pixels[at]);
    if (!lab) {
      const [red, green, blue] = [LINEAR[data[at * 4]], LINEAR[data[at * 4 + 1]], LINEAR[data[at * 4 + 2]]];
      const [l, m, s] = [0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue, 0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue, 0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue].map(Math.cbrt);
      lab = [100 * (0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s), 100 * (1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s), 100 * (0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s)];
      if (kept.size < 200_000) kept.set(pixels[at], lab);
    }
    found.set(lab, at * 3);
  }
  return found;
}

const solid = (picture: Picture, [red, green, blue]: [number, number, number]): Picture => {
  const data = new Uint8Array(picture.data);
  for (let at = 0; at < data.length; at += 4) {
    const alpha = data[at + 3] / 255;
    if (alpha === 1) continue;
    data[at] = data[at] * alpha + red * (1 - alpha);
    data[at + 1] = data[at + 1] * alpha + green * (1 - alpha);
    data[at + 2] = data[at + 2] * alpha + blue * (1 - alpha);
    data[at + 3] = 255;
  }
  return { ...picture, data };
};
const cornerOf = ({ width, height, data }: Picture): [number, number, number] | null => {
  for (const at of [0, width - 1, (height - 1) * width, height * width - 1]) if (data[at * 4 + 3] === 255) return [data[at * 4], data[at * 4 + 1], data[at * 4 + 2]];
  return null;
};
/** Another size, each pixel the mean of what falls in it. */
function sized(picture: Picture, width: number, height: number): Picture {
  const data = new Uint8Array(width * height * 4);
  const [across, down] = [picture.width / width, picture.height / height];
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const total = [0, 0, 0, 0];
    let weight = 0;
    const [left, right, top, bottom] = across >= 1 ? [x * across, (x + 1) * across, y * down, (y + 1) * down] : [(x + 0.5) * across - 0.5, (x + 0.5) * across + 0.5, (y + 0.5) * down - 0.5, (y + 0.5) * down + 0.5];
    for (let row = Math.floor(top); row < bottom; row += 1) for (let column = Math.floor(left); column < right; column += 1) {
      const share = (Math.min(right, column + 1) - Math.max(left, column)) * (Math.min(bottom, row + 1) - Math.max(top, row));
      if (share <= 0) continue;
      const at = (Math.min(picture.height - 1, Math.max(0, row)) * picture.width + Math.min(picture.width - 1, Math.max(0, column))) * 4;
      for (let part = 0; part < 4; part += 1) total[part] += picture.data[at + part] * share;
      weight += share;
    }
    data.set(total.map((each) => each / weight), (y * width + x) * 4);
  }
  return { width, height, data };
}
/** Put somewhere on a page of another size, in that page's colour. */
function laid(picture: Picture, width: number, height: number, left: number, top: number, [red, green, blue]: [number, number, number]): Picture {
  const data = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const [column, row] = [x - left, y - top];
    const to = (y * width + x) * 4;
    if (column >= 0 && row >= 0 && column < picture.width && row < picture.height) data.set(picture.data.subarray((row * picture.width + column) * 4, (row * picture.width + column) * 4 + 4), to);
    else data.set([red, green, blue, 255], to);
  }
  return { width, height, data };
}
/** Without the empty page round what's drawn. */
function trimmed(picture: Picture, ground: [number, number, number]): Picture {
  let [left, top, right, bottom] = [picture.width, picture.height, 0, 0];
  for (let y = 0; y < picture.height; y += 1) for (let x = 0; x < picture.width; x += 1) {
    const at = (y * picture.width + x) * 4;
    if (Math.abs(picture.data[at] - ground[0]) + Math.abs(picture.data[at + 1] - ground[1]) + Math.abs(picture.data[at + 2] - ground[2]) < 12) continue;
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
  }
  return right > left ? laid(picture, right - left, bottom - top, -left, -top, ground) : picture;
}
/** Where one has to be put for the two to match best: a rough look at a small picture of each, then a close one. */
function matched(one: Picture, other: Picture): [number, number] {
  const range = 12;
  const grey = ({ data }: Picture, at: number) => data[at * 4] + 2 * data[at * 4 + 1] + data[at * 4 + 2];
  const apart = (left: number, top: number, step: number) => {
    let [total, count] = [0, 0];
    for (let y = Math.max(0, top); y < Math.min(one.height, other.height + top); y += step) for (let x = Math.max(0, left); x < Math.min(one.width, other.width + left); x += step) {
      total += Math.abs(grey(one, y * one.width + x) - grey(other, (y - top) * other.width + x - left));
      count += 1;
    }
    return count ? total / count : Infinity;
  };
  const middle = [Math.round((one.width - other.width) / 2), Math.round((one.height - other.height) / 2)];
  let best: [number, number, number] = [0, 0, apart(0, 0, 3)];
  const attempt = (left: number, top: number, step: number) => { const found = apart(left, top, step); if (found < best[2] - 1e-9) best = [left, top, found]; };
  for (const [x, y] of [[0, 0], middle]) for (let top = -range; top <= range; top += 2) for (let left = -range; left <= range; left += 2) attempt(x + left, y + top, 3);
  const [x, y] = best;
  best = [x, y, apart(x, y, 1)];
  for (let top = -2; top <= 2; top += 1) for (let left = -2; left <= 2; left += 1) attempt(x + left, y + top, 1);
  return [best[0], best[1]];
}

export function compare(first: Picture, second: Picture, { near = 2, behind, scale = 2, skip = [], trim = false }: How = {}): Compared {
  const ground = behind ?? cornerOf(first) ?? cornerOf(second) ?? [255, 255, 255];
  const sizes: [string, string] = [`${first.width}×${first.height}`, `${second.width}×${second.height}`];
  let [one, other] = [solid(first, ground), solid(second, ground)];
  if (trim) [one, other] = [trimmed(one, ground), trimmed(other, cornerOf(other) ?? ground)];
  // At 3x against 2x, both are looked at as the smaller one is.
  const ratio = other.width / one.width;
  if (Math.abs(ratio - 1) > 0.12 && Math.abs(ratio / (other.height / one.height) - 1) < 0.06) {
    if (ratio > 1) other = sized(other, one.width, one.height);
    else one = sized(one, other.width, other.height);
  }
  let moved: [number, number] | undefined;
  if (one.width !== other.width || one.height !== other.height) {
    moved = matched(one, other);
    const [width, height] = [Math.max(one.width, other.width + moved[0]), Math.max(one.height, other.height + moved[1])];
    const [left, top] = [Math.max(0, -moved[0]), Math.max(0, -moved[1])];
    other = laid(other, width + left, height + top, moved[0] + left, moved[1] + top, ground);
    one = laid(one, width + left, height + top, left, top, ground);
  }
  const { width, height } = one;
  const [a, b] = [seen(one), seen(other)];
  const page = seen({ width: 1, height: 1, data: Uint8Array.from([...ground, 255]) });
  const apart = (from: Float32Array, at: number, to: Float32Array, next: number) => Math.hypot(from[at] - to[next], from[at + 1] - to[next + 1], from[at + 2] - to[next + 2]);
  const by = new Float32Array(width * height);
  const skipped = (x: number, y: number) => skip.some(([left, top, wide, tall]) => x >= left * scale && y >= top * scale && x < (left + wide) * scale && y < (top + tall) * scale);
  let [drawn, total, count, looked] = [0, 0, 0, 0];
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const at = y * width + x;
    if (skip.length && skipped(x, y)) continue;
    looked += 1;
    if (apart(a, at * 3, page, 0) > 1.5 || apart(b, at * 3, page, 0) > 1.5) drawn += 1;
    if (apart(a, at * 3, b, at * 3) < 0.4) continue;
    // Each looks for itself in the other, near where it is.
    let [there, back] = [Infinity, Infinity];
    for (let row = Math.max(0, y - near); row <= Math.min(height - 1, y + near); row += 1) for (let column = Math.max(0, x - near); column <= Math.min(width - 1, x + near); column += 1) {
      const next = (row * width + column) * 3;
      there = Math.min(there, apart(a, at * 3, b, next));
      back = Math.min(back, apart(b, at * 3, a, next));
    }
    by[at] = Math.max(there, back);
    if (by[at] > 2) count += 1;
    total += Math.min(1, by[at] / 25);
  }

  // What's different and near each other is one place.
  const cell = 12;
  const [columns, rows] = [Math.ceil(width / cell), Math.ceil(height / cell)];
  const cells = new Float32Array(columns * rows);
  for (let at = 0; at < by.length; at += 1) if (by[at] > 2) cells[Math.floor(Math.floor(at / width) / cell) * columns + Math.floor((at % width) / cell)] += by[at];
  const gone = new Uint8Array(columns * rows);
  const places: (Place & { weight: number })[] = [];
  for (let start = 0; start < cells.length; start += 1) {
    if (gone[start] || cells[start] < 12) continue;
    const queue = [start];
    gone[start] = 1;
    let [left, top, right, bottom, weight, most] = [columns, rows, 0, 0, 0, 0];
    for (const at of queue) {
      const [x, y] = [at % columns, Math.floor(at / columns)];
      [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x + 1), Math.max(bottom, y + 1)];
      weight += cells[at];
      for (let row = y * cell; row < Math.min(height, (y + 1) * cell); row += 1) for (let column = x * cell; column < Math.min(width, (x + 1) * cell); column += 1) most = Math.max(most, by[row * width + column]);
      for (const [across, down] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const [column, row] = [x + across, y + down];
        const next = row * columns + column;
        if (column < 0 || row < 0 || column >= columns || row >= rows || gone[next] || cells[next] < 12) continue;
        gone[next] = 1;
        queue.push(next);
      }
    }
    places.push({ box: [left * cell, top * cell, (right - left) * cell, (bottom - top) * cell].map((each) => Math.round((each / scale) * 10) / 10) as Place["box"], by: Math.round(most * 10) / 10, weight });
  }
  places.sort((one, other) => other.weight - one.weight);

  const across = width < height * 1.7;
  const gap = 12;
  const shown: Picture = { width: across ? width * 3 + gap * 2 : width, height: across ? height : height * 3 + gap * 2, data: new Uint8Array(0) };
  shown.data = new Uint8Array(shown.width * shown.height * 4).fill(128);
  for (let at = 3; at < shown.data.length; at += 4) shown.data[at] = 255;
  const put = (index: number, x: number, y: number, colour: ArrayLike<number>) => {
    const to = ((across ? y : y + index * (height + gap)) * shown.width + (across ? x + index * (width + gap) : x)) * 4;
    for (let part = 0; part < 3; part += 1) shown.data[to + part] = colour[part];
  };
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const at = y * width + x;
    put(0, x, y, one.data.subarray(at * 4, at * 4 + 3));
    put(1, x, y, other.data.subarray(at * 4, at * 4 + 3));
    // The first one gone pale, and on it what's different, redder the more it is.
    const pale = 235 + (a[at * 3] - 100) * 0.35;
    const much = by[at] > 2 ? 0.35 + 0.65 * Math.min(1, by[at] / 20) : 0;
    put(2, x, y, skip.length && skipped(x, y) ? [200, 205, 215] : [pale * (1 - much) + 214 * much, pale * (1 - much) + 32 * much, pale * (1 - much) + 40 * much]);
  }
  return { score: Math.round(Math.max(0, 100 * (1 - total / Math.max(1, drawn))) * 10) / 10, different: Math.round((count / Math.max(1, looked)) * 1000) / 10, sizes, ...(moved && (moved[0] || moved[1]) && { moved }), places: places.slice(0, 8).map(({ box, by }) => ({ box, by })), picture: shown };
}

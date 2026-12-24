/*
 * Everything here is drawn the way a block of lino is: it starts black, and
 * light is what's cut out of it. So nothing has a colour or a shade of its own.
 * A picture is a few plain shapes, each puffed up like a cushion; lines are laid
 * over them once, following their form; and then each line is cut as wide as the
 * light on it is strong. Move the light and the same lines are cut again.
 */
export type Shape = {
  /** Its outline, as svg writes it. */
  path: string;
  /** How far from its edge it goes on rising: small is a coin, large is a loaf. */
  puff: number;
  /** Which way its lines go, in degrees: 0 lies flat, 90 stands up. */
  grain?: number;
  /** How much they follow its form: 0 is straight across, and past 1 they go round it. */
  bulge?: number;
  /** Lines out of a point instead: fur from a nose, rays from a sun. */
  from?: readonly [x: number, y: number];
  /** How far apart they are. */
  gap?: number;
  /** How long they get before the gouge is lifted. */
  long?: number;
  /** How much light it takes: 1 is snow, 0.4 a coat in the dark. */
  takes?: number;
  /** Its reflection as well. */
  both?: boolean;
  /** Which ink its lines are, if it isn't the paper's. */
  ink?: number;
};

/** A place on a line, five numbers each: where, and which way the surface faces there. */
export type Line = { /** x, y, nx, ny, nz, over and over. */ points: Float32Array; takes: number; gap: number; seed: number; ink: number };
export type Engraving = { lines: Line[]; width: number; height: number; /** How much of the thing covers each cell, from 0 to 1 and soft at its edges, for its shadow. */ cover: Float32Array; across: number; down: number; cell: number };

const { ceil, cos, floor, hypot, max, min, round, sin, sqrt, PI } = Math;
export const uneven = (number: number) => {
  const wild = sin(number * 127.1 + 311.7) * 43758.5453;
  return wild - floor(wild);
};

/** How far every cell of a shape is from its edge, in cells. Two sweeps, each taking what its neighbours know. */
function depths(inside: Uint8Array, across: number, down: number) {
  const far = new Float32Array(across * down);
  const near = (at: number, other: number, step: number) => {
    if (far[other] + step < far[at]) far[at] = far[other] + step;
  };
  for (let at = 0; at < far.length; at++) far[at] = inside[at] ? 1e4 : 0;
  for (let y = 1; y < down - 1; y++) for (let x = 1; x < across - 1; x++) {
    const at = y * across + x;
    if (!far[at]) continue;
    near(at, at - 1, 1), near(at, at - across, 1), near(at, at - across - 1, 1.414), near(at, at - across + 1, 1.414);
  }
  for (let y = down - 2; y > 0; y--) for (let x = across - 2; x > 0; x--) {
    const at = y * across + x;
    if (!far[at]) continue;
    near(at, at + 1, 1), near(at, at + across, 1), near(at, at + across + 1, 1.414), near(at, at + across - 1, 1.414);
  }
  return far;
}
/** Smooths a field, first along and then down. */
function soften(field: Float32Array, across: number, down: number, reach: number) {
  const other = new Float32Array(field.length);
  const sweep = (from: Float32Array, to: Float32Array, step: number, lines: number, next: number, count: number) => {
    for (let line = 0; line < lines; line++) {
      const start = line * next;
      let sum = 0;
      for (let at = -reach; at <= reach; at++) sum += from[start + min(count - 1, max(0, at)) * step];
      for (let at = 0; at < count; at++) {
        to[start + at * step] = sum / (reach * 2 + 1);
        sum += from[start + min(count - 1, at + reach + 1) * step] - from[start + max(0, at - reach) * step];
      }
    }
  };
  sweep(field, other, 1, down, across, across);
  sweep(other, field, across, across, 1, down);
  return field;
}

/** Lays the lines on a set of shapes, from the one furthest back to the nearest. */
export function engrave(shapes: Shape[], width: number, height: number, cell = 2): Engraving {
  const [across, down] = [ceil(width / cell), ceil(height / cell)];
  const board = new OffscreenCanvas(across, down);
  const pen = board.getContext("2d", { willReadFrequently: true })!;
  const masks = shapes.map(({ path, both }) => {
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.clearRect(0, 0, across, down);
    pen.setTransform(1 / cell, 0, 0, 1 / cell, 0, 0);
    pen.fill(new Path2D(path));
    if (both) {
      pen.setTransform(-1 / cell, 0, 0, 1 / cell, across, 0);
      pen.fill(new Path2D(path));
    }
    const { data } = pen.getImageData(0, 0, across, down);
    const inside = new Uint8Array(across * down);
    for (let at = 0; at < inside.length; at++) inside[at] = data[at * 4 + 3] > 110 ? 1 : 0;
    return inside;
  });
  const top = new Int16Array(across * down).fill(-1);
  // Whatever is in front has a little of the block left round it, or it would run into what's behind.
  const moat = max(1, round(2.4 / cell));
  masks.forEach((mask, index) => {
    if (index) for (let y = 0; y < down; y++) for (let x = 0; x < across; x++) {
      if (!mask[y * across + x] || (mask[y * across + x + 1] && mask[y * across + x - 1] && mask[(y + 1) * across + x] && mask[(y - 1) * across + x])) continue;
      for (let b = max(0, y - moat); b <= min(down - 1, y + moat); b++) for (let c = max(0, x - moat); c <= min(across - 1, x + moat); c++) top[b * across + c] = -1;
    }
    mask.forEach((on, at) => on && (top[at] = index));
  });
  const cover = new Float32Array(across * down);
  for (const mask of masks) mask.forEach((on, at) => on && (cover[at] = 1));
  soften(cover, across, down, 1);

  const lines: Line[] = [];
  shapes.forEach(({ puff, grain = 0, bulge = 0.6, from, gap = 6, long = 90, takes = 1, ink = 0 }, index) => {
    const inside = masks[index];
    const rise = depths(inside, across, down);
    const round_ = puff / cell;
    for (let at = 0; at < rise.length; at++) {
      const part = min(1, rise[at] / round_);
      rise[at] = round_ * sqrt(1 - (1 - part) ** 2);
    }
    soften(rise, across, down, 2);
    soften(rise, across, down, max(1, round(round_ / 14)));
    const slope = (x: number, y: number): [number, number] => {
      const at = min(down - 2, max(1, floor(y / cell))) * across + min(across - 2, max(1, floor(x / cell)));
      return [(rise[at + 1] - rise[at - 1]) / 2, (rise[at + across] - rise[at - across]) / 2];
    };
    const mine = (x: number, y: number) => {
      const [left, high] = [floor(x / cell), floor(y / cell)];
      return left > 0 && high > 0 && left < across - 1 && high < down - 1 && top[high * across + left] === index;
    };
    const [leanX, leanY] = [cos(((grain + 90) * PI) / 180), sin(((grain + 90) * PI) / 180)];
    // Along the edge of a slice through the thing, tilted towards whoever looks.
    const way = (x: number, y: number): [number, number] => {
      const [dx, dy] = slope(x, y);
      let [ax, ay] = from ? [-(y - from[1]), x - from[0]] : [leanX, leanY];
      const size = hypot(ax, ay) || 1;
      ax = ax / size + dx * bulge;
      ay = ay / size + dy * bulge;
      const long_ = hypot(ax, ay) || 1;
      return [ay / long_, -ax / long_];
    };
    // Where there's a line already, so that they keep apart.
    const tight = max(1, gap * 0.5);
    const [wide, high] = [ceil(width / tight), ceil(height / tight)];
    const taken = new Uint8Array(wide * high);
    const place = (x: number, y: number) => min(high - 1, max(0, floor(y / tight))) * wide + min(wide - 1, max(0, floor(x / tight)));
    const crowded = (x: number, y: number) => {
      const [column, row] = [floor(x / tight), floor(y / tight)];
      for (let b = max(0, row - 1); b <= min(high - 1, row + 1); b++) for (let a = max(0, column - 1); a <= min(wide - 1, column + 1); a++) if (taken[b * wide + a]) return true;
      return false;
    };
    const step = 3;
    let seed = index * 991 + 7;
    for (let y = gap * 0.6; y < height; y += gap * 0.5)
      for (let x = gap * 0.6 + ((round(y / gap) % 2) * gap) / 4; x < width; x += gap * 0.5) {
        const [startX, startY] = [x + (uneven(++seed) - 0.5) * gap * 0.5, y + (uneven(seed * 1.7) - 0.5) * gap * 0.5];
        if (!mine(startX, startY) || crowded(startX, startY)) continue;
        const reach = long * (0.6 + uneven(seed * 2.3) * 0.7);
        const run = (sign: 1 | -1) => {
          const points: number[] = [];
          let [atX, atY] = [startX, startY];
          let [oldX, oldY] = way(atX, atY).map((value) => value * sign);
          for (let gone = 0; gone < reach / 2; gone += step) {
            let [goX, goY] = way(atX, atY);
            if (goX * oldX + goY * oldY < 0) [goX, goY] = [-goX, -goY];
            atX += goX * step;
            atY += goY * step;
            // It gives way to a line that's there, once it's clear of its own beginning.
            if (!mine(atX, atY) || (gone > step && crowded(atX, atY))) break;
            points.push(atX, atY);
            [oldX, oldY] = [goX, goY];
          }
          return points;
        };
        const back = run(-1);
        const on = run(1);
        const all: number[] = [];
        for (let at = back.length - 2; at >= 0; at -= 2) all.push(back[at], back[at + 1]);
        all.push(startX, startY, ...on);
        for (let at = 0; at < all.length; at += 2) taken[place(all[at], all[at + 1])] = 1;
        if (all.length < 6) continue;
        const points = new Float32Array((all.length / 2) * 5);
        for (let at = 0; at < all.length / 2; at++) {
          const [px, py] = [all[at * 2], all[at * 2 + 1]];
          const [dx, dy] = slope(px, py);
          const size = hypot(dx, dy, 0.75);
          points.set([px, py, -dx / size, -dy / size, 0.75 / size], at * 5);
        }
        lines.push({ points, takes, gap, seed, ink });
      }
  });
  return { lines, width, height, cover, across, down, cell };
}

export type Light = {
  x: number;
  y: number;
  /** How far in front of the thing it stands. */
  z: number;
  /** How strong, and how far it reaches before it's half that. */
  power: number;
  reach: number;
};

/** Cuts the lines of an engraving into a path, as wide as `much` says the light is at each place. */
export function cutLine(path: Path2D, { points, gap, seed }: Line, much: (x: number, y: number, nx: number, ny: number, nz: number) => number) {
  const count = points.length / 5;
  const widths = new Float32Array(count);
  let any = 0;
  for (let at = 0; at < count; at++) {
    const o = at * 5;
    // In thin, and out quicker than it went in.
    const part = at / (count - 1);
    const taper = min(1, part * 4.5, (1 - part) * 7 + 0.05);
    const wide = min(0.92, much(points[o], points[o + 1], points[o + 2], points[o + 3], points[o + 4]) * (0.86 + uneven(seed + at * 0.37) * 0.28)) * gap * taper;
    widths[at] = wide < 0.42 ? 0 : wide;
    any = max(any, widths[at]);
  }
  if (!any) return;
  let start = 0;
  while (start < count) {
    while (start < count && !widths[start]) start++;
    let end = start;
    while (end < count && widths[end]) end++;
    if (end - start > 1) edge(path, points, widths, max(0, start - 1), min(count - 1, end));
    start = end + 1;
  }
}
/** There and back along both sides of a stretch of line. */
function edge(path: Path2D, points: Float32Array, widths: Float32Array, from: number, to: number) {
  const side = (at: number, sign: 1 | -1): [number, number] => {
    const [before, after] = [max(from, at - 1) * 5, min(to, at + 1) * 5];
    const [dx, dy] = [points[after] - points[before], points[after + 1] - points[before + 1]];
    const long = hypot(dx, dy) || 1;
    const half = (at === from || at === to ? 0 : widths[at]) * 0.5 * sign;
    return [points[at * 5] - (dy / long) * half, points[at * 5 + 1] + (dx / long) * half];
  };
  path.moveTo(points[from * 5], points[from * 5 + 1]);
  for (let at = from + 1; at <= to; at++) path.lineTo(...side(at, 1));
  for (let at = to - 1; at > from; at--) path.lineTo(...side(at, -1));
  path.closePath();
}

/** What a place takes from a light: straight on it's all of it, and it falls off with how far it has come. */
export function litBy({ x: lightX, y: lightY, z, power, reach }: Light) {
  const inverse = 1 / (reach * reach);
  return (x: number, y: number, nx: number, ny: number, nz: number) => {
    const [dx, dy] = [lightX - x, lightY - y];
    const far = dx * dx + dy * dy;
    const long = sqrt(far + z * z);
    return (max(0, (dx * nx + dy * ny + z * nz) / long) * power) / (1 + far * inverse);
  };
}

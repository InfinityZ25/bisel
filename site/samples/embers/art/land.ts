/*
 * The way through the winter, seen from above by night: snow, pines, and the
 * tracks between one place and the next. The only light on it is the coal, so
 * what can be seen of what's to come depends on how it burns.
 */
import { prefersReducedMotion } from "@bisel/react";

import { flame, limb, oval, type Point } from "./cut.js";
import { cutLine, engrave, litBy, uneven, type Engraving, type Line, type Shape } from "./engrave.js";
import type { Inks } from "./inks.js";
import { pine } from "./pictures.js";

const { cos, hypot, max, min, PI, round, sin } = Math;

export type Track = { from: Point; to: Point; /** Gone already, open now, or only on the map. */ kind: "gone" | "open" | "far" };
export type Land = {
  width: number;
  height: number;
  seed: number;
  /** Every place on it, for the trees to keep clear of. */
  spots: Point[];
  tracks: Track[];
};

/** Lines that lie the way the snow has drifted. */
function drifts(width: number, height: number, seed: number): Line[] {
  const lines: Line[] = [];
  let at = seed % 997;
  const gap = 11;
  for (let y = gap * 0.5; y < height + gap; y += gap) {
    for (let x = -uneven(at * 1.7) * 90; x < width; ) {
      at++;
      const long = 50 + uneven(at) * 120;
      const points: number[] = [];
      const steps = max(4, round(long / 12));
      for (let part = 0; part <= steps; part++) {
        const px = x + (long * part) / steps;
        points.push(px, y + sin(px / 74 + seed) * 7 + sin(px / 31 + y / 43) * 3.4, 0, 0, 1);
      }
      lines.push({ points: new Float32Array(points), takes: 0.55 + uneven(at * 2.9) * 0.45, gap, seed: at, ink: 0 });
      x += long + 8 + uneven(at * 1.3) * 34;
    }
  }
  return lines;
}

const away = (x: number, y: number, [ax, ay]: Point, [bx, by]: Point) => {
  const [dx, dy] = [bx - ax, by - ay];
  const part = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
  return hypot(x - ax - dx * part, y - ay - dy * part);
};
/** Along a track it bends a little, the same way each time. */
export function along({ from: [ax, ay], to: [bx, by] }: Pick<Track, "from" | "to">, part: number): Point {
  const bend = (uneven(ax * 0.37 + by * 0.11) - 0.5) * 34 * sin(part * PI);
  const long = hypot(bx - ax, by - ay) || 1;
  return [ax + (bx - ax) * part - ((by - ay) / long) * bend, ay + (by - ay) * part + ((bx - ax) / long) * bend];
}

/** Somebody's footprints along it, one side and then the other. */
export function steps(track: Pick<Track, "from" | "to">, faint = false): string {
  const { from, to } = track;
  const many = max(3, round(hypot(to[0] - from[0], to[1] - from[1]) / 12));
  const turn = Math.atan2(to[1] - from[1], to[0] - from[0]);
  let path = "";
  for (let step = 1; step < many; step++) {
    const [x, y] = along(track, step / many);
    const side = (step % 2 ? 1 : -1) * 2.8;
    path += oval(x - sin(turn) * side, y + cos(turn) * side, faint ? 2.4 : 3.6, faint ? 1.3 : 1.9, (turn * 180) / PI);
  }
  return path;
}

type Tree = { path: Path2D; made: Engraving; x: number; y: number };

export function makeLand(board: HTMLCanvasElement, inks: () => Inks) {
  const pen = board.getContext("2d")!;
  let land: Land | null = null;
  let lines: Line[] = [];
  let trees: Tree[] = [];
  let dots = 1;
  let frame = 0;
  let stands = { x: 0, y: 0, strength: 1 };

  const plant = ({ width, height, seed, spots, tracks }: Land) => {
    trees = [];
    // Three kinds, used over and over: nobody counts branches.
    const kinds = [62, 48, 36].map((high) => {
      const shape: Shape = { path: pine(24, high + 2, high), puff: 9, grain: 84, bulge: 0.7, gap: 5, long: 18, takes: 1.1 };
      return { path: new Path2D(shape.path), made: engrave([shape], 48, high + 6, 1) };
    });
    const many = round((width * height) / 9000);
    for (let at = 0; at < many * 5 && trees.length < many; at++) {
      const [x, y] = [uneven(seed + at * 1.37) * width, uneven(seed * 1.9 + at * 2.11) * (height + 30)];
      if (spots.some(([a, b]) => hypot(x - a, (y - 24 - b) * 0.8) < 50) || tracks.some(({ from, to }) => away(x, y - 10, from, to) < 30)) continue;
      // In woods, not in rows.
      if (sin(x / 87 + seed) + sin(y / 61 + x / 190) < -0.15) continue;
      trees.push({ ...kinds[at % 3], x: x - 24, y: y - [62, 48, 36][at % 3] });
    }
    trees.sort((a, b) => a.y + a.made.height - (b.y + b.made.height));
  };

  const draw = (gone = 0) => {
    if (!land) return;
    const { width, height, tracks } = land;
    const colours = inks();
    const { x, y, strength } = stands;
    const reach = 90 + strength * 190;
    pen.setTransform(dots, 0, 0, dots, 0, 0);
    pen.fillStyle = colours.ground;
    pen.fillRect(0, 0, width, height);
    const glow = pen.createRadialGradient(x, y, 0, x, y, reach * 1.8);
    glow.addColorStop(0, colours.glowNear);
    glow.addColorStop(0.45, colours.glowMid);
    glow.addColorStop(1, colours.glowFar);
    pen.fillStyle = glow;
    pen.fillRect(0, 0, width, height);

    const near = litBy({ x, y, z: 60, power: 0.62 + strength * 0.5, reach });
    const [warm, mid, cold] = [new Path2D(), new Path2D(), new Path2D()];
    for (const line of lines) {
      const far = hypot(line.points[0] - x, line.points[1] - y);
      const path = far < reach * 0.9 ? warm : far < reach * 1.9 ? mid : cold;
      if (path === cold) cutLine(cold, line, () => 0.1 * line.takes + 0.02);
      else cutLine(path, line, (px, py) => max(0.09, near(px, py, 0, 0, 1) * 0.75) * line.takes);
    }
    pen.fillStyle = colours.cold;
    pen.globalAlpha = 0.6;
    pen.fill(cold);
    pen.globalAlpha = 1;
    pen.fillStyle = colours.room[4];
    pen.fill(mid);
    pen.fillStyle = colours.room[1];
    pen.fill(warm);

    for (const { path, made, x: left, y: top } of trees) {
      pen.save();
      pen.translate(left, top);
      pen.fillStyle = colours.block;
      pen.fill(path);
      const [light, dim] = [new Path2D(), new Path2D()];
      const lamp = litBy({ x: x - left, y: y - top, z: 70, power: 0.8 + strength * 0.5, reach });
      for (const line of made.lines) cutLine(hypot(x - left, y - top) < reach * 1.5 ? light : dim, line, (px, py, nx, ny, nz) => max(0.13, lamp(px, py, nx, ny, nz) * 0.95));
      pen.fillStyle = colours.moon;
      pen.fill(dim);
      pen.fillStyle = colours.far;
      pen.fill(light);
      pen.restore();
    }

    for (const track of tracks) {
      const path = new Path2D(steps(track, track.kind === "far"));
      pen.lineWidth = 3;
      pen.strokeStyle = colours.block;
      pen.stroke(path);
      pen.fillStyle = track.kind === "gone" ? colours.glow : track.kind === "open" ? colours.paper : colours.moon;
      pen.fill(path);
    }

    // And the coal, carried.
    const [cx, cy] = [x, y];
    const beat = sin(gone * 26) * 2;
    for (const [part, colour] of [[1.35, colours.block], [1, colours.glow], [0.66, colours.block], [0.5, colours.glow], [0.26, colours.paper]] as const) {
      pen.fillStyle = colour;
      pen.fill(new Path2D(flame(cx, cy + 9, 11 * part, (16 + strength * 18) * part, beat * part)));
    }
    pen.fillStyle = colours.block;
    pen.fill(new Path2D(limb([[cx - 12, cy + 9], [cx, cy + 13], [cx + 12, cy + 9]], 5, 5)));
  };

  return {
    /** Lays it all out. It takes a moment, so it's only done when something has changed. */
    lay(next: Land) {
      const same = land && land.width === next.width && land.height === next.height && land.seed === next.seed;
      land = next;
      dots = min(2, devicePixelRatio || 1);
      board.width = round(next.width * dots);
      board.height = round(next.height * dots);
      if (same) return;
      lines = drifts(next.width, next.height, next.seed);
      plant(next);
    },
    stand([x, y]: Point, strength: number) {
      stands = { x, y, strength };
      draw();
    },
    repaint: () => draw(),
    /** Carries the coal along a track, and calls when it's there. */
    walk(track: Pick<Track, "from" | "to">, done: () => void) {
      cancelAnimationFrame(frame);
      if (prefersReducedMotion() || document.hidden) return done();
      const start = performance.now();
      const long = 520 + min(420, hypot(track.to[0] - track.from[0], track.to[1] - track.from[1]) * 2.4);
      let shown = -1;
      const go = (now: number) => {
        const part = min(1, (now - start) / long);
        const picture = Math.floor((now - start) / 42);
        if (picture !== shown || part === 1) {
          shown = picture;
          const eased = part < 0.5 ? 2 * part * part : 1 - (2 - 2 * part) ** 2 / 2;
          const [x, y] = along(track, eased);
          stands = { ...stands, x, y: y - Math.abs(sin(part * PI * 5)) * 3 };
          draw((now - start) / 1000);
        }
        if (part === 1) return done();
        frame = requestAnimationFrame(go);
      };
      frame = requestAnimationFrame(go);
    },
    stop: () => cancelAnimationFrame(frame),
  };
}

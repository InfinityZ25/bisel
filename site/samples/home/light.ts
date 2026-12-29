/*
 * The light in the flat. Every lamp, blind and the sun is a spring heading for
 * where the family wants it. Whenever any of them moves, the whole flat's light
 * is painted once for that frame, on one small canvas that multiplies the
 * drawing under it. How far each lamp reaches, round corners and through
 * doors, is worked out once.
 */
import { createSpring, type LiveSpring } from "@bisel/react";

import { HEIGHT, WIDTH, ends, inward, lamps, openings, rooms, windows, type LampId, type Rect, type RoomId } from "./flat.js";
import { between, lampColour, rgb, skyAt, type Sky } from "./sky.js";

/** What everything should be. Levels and blinds from 0 to 100, a blind at 100 is all the way down. */
export type Aim = { lamps: Record<LampId, { level: number; warmth: number }>; blinds: Record<RoomId, number>; minute: number };
export type Now = { level: (lamp: LampId) => number; warmth: (lamp: LampId) => number; blind: (room: RoomId) => number; /** The blind as it's drawn, which a hand can pull a little past its ends. */ cloth: (room: RoomId) => number; minute: number; sky: Sky };
/** What a hand can hold: the sun, or the blinds of a room. */
export type Held = "minute" | `${RoomId} blind`;
export type Light = {
  /** Sends everything there. At once, or with a spring that takes about so many seconds. */
  aim: (to: Aim, response: number | null) => void;
  /** In someone's hand it's exactly where the hand is, and whatever else happens leaves it there. */
  hold: (what: Held, at: number) => void;
  /** Let go, it carries on from there at the speed it had. */
  letGo: (what: Held, to: number, velocity: number) => void;
  /** Called once a frame while anything moves, and once at the start. */
  watch: (draw: (now: Now) => void) => () => void;
};

export function createLight(first: Aim): Light {
  const watchers = new Set<(now: Now) => void>();
  const springs = new Map<string, LiveSpring>();
  const held = new Set<string>();
  let frame = 0;
  const now: Now = {
    level: (lamp) => springs.get(`${lamp} level`)!.value,
    warmth: (lamp) => springs.get(`${lamp} warmth`)!.value,
    blind: (room) => between(springs.get(`${room} blind`)!.value, 0, 100),
    cloth: (room) => springs.get(`${room} blind`)!.value,
    get minute() { return springs.get("minute")!.value; },
    get sky() { return skyAt(springs.get("minute")!.value); },
  };
  const paint = () => {
    frame = 0;
    for (const watcher of watchers) watcher(now);
  };
  const ask = () => {
    if (typeof requestAnimationFrame !== "undefined") frame ||= requestAnimationFrame(paint);
  };
  const goals = (aim: Aim): [string, number, number][] => [
    ...lamps.flatMap(({ id }): [string, number, number][] => [[`${id} level`, aim.lamps[id].level, 0.05], [`${id} warmth`, aim.lamps[id].warmth, 2]]),
    ...rooms.map(({ id }): [string, number, number] => [`${id} blind`, aim.blinds[id], 0.05]),
    ["minute", aim.minute, 0.2],
  ];
  for (const [name, at, precision] of goals(first)) springs.set(name, createSpring(at, ask, precision));
  return {
    aim(to, response) {
      for (const [name, target] of goals(to)) {
        const spring = springs.get(name)!;
        if (spring.target === target || held.has(name)) continue;
        if (response === null) spring.jump(target);
        else spring.to(target, { response });
      }
    },
    hold(what, at) {
      held.add(what);
      springs.get(what)!.jump(at);
    },
    letGo(what, to, velocity) {
      held.delete(what);
      springs.get(what)!.to(to, { response: 0.4, velocity });
    },
    watch(draw) {
      watchers.add(draw);
      draw(now);
      return () => void watchers.delete(draw);
    },
  };
}

/* ---- How far a lamp is seen ---- */

type Line = { upright: boolean; at: number; from: number; to: number };
const indoors: Rect[] = [...rooms.filter((room) => room.id !== "balcony").flatMap((room) => room.floor), ...openings];

/** The edges of the floor that are walls: those no other floor lies against. */
function wallLines(floors: Rect[]): Line[] {
  const lines: Line[] = [];
  for (const [x, y, width, height] of floors) {
    // Each edge, and whether what lies against it would end there or begin there.
    for (const [upright, ending, at, from, to] of [[true, true, x, y, y + height], [true, false, x + width, y, y + height], [false, true, y, x, x + width], [false, false, y + height, x, x + width]] as const) {
      let left: [number, number][] = [[from, to]];
      for (const other of floors) {
        const [start, end, low, high] = upright ? [other[0], other[0] + other[2], other[1], other[1] + other[3]] : [other[1], other[1] + other[3], other[0], other[0] + other[2]];
        if ((ending ? end : start) !== at) continue;
        left = left.flatMap(([a, b]): [number, number][] => (high <= a || low >= b ? [[a, b]] : [[a, Math.max(a, low)], [Math.min(b, high), b]]).filter(([a, b]) => b - a > 0.01) as [number, number][]);
      }
      lines.push(...left.map(([a, b]) => ({ upright, at, from: a, to: b })));
    }
  }
  return lines;
}

/** Everything a point can see, as a shape around it. */
function seenFrom(x: number, y: number, lines: Line[]): Path2D {
  const angles: number[] = Array.from({ length: 48 }, (_, index) => (index / 24) * Math.PI - Math.PI);
  for (const line of lines) for (const along of [line.from, line.to]) {
    const angle = line.upright ? Math.atan2(along - y, line.at - x) : Math.atan2(line.at - y, along - x);
    angles.push(angle - 0.0004, angle, angle + 0.0004);
  }
  angles.sort((a, b) => a - b);
  const path = new Path2D();
  angles.forEach((angle, index) => {
    const [dx, dy] = [Math.cos(angle), Math.sin(angle)];
    let reach = 2000;
    for (const line of lines) {
      const far = line.upright ? (line.at - x) / dx : (line.at - y) / dy;
      const along = line.upright ? y + far * dy : x + far * dx;
      if (far > 0.01 && far < reach && along >= line.from - 0.01 && along <= line.to + 0.01) reach = far;
    }
    if (index) path.lineTo(x + dx * reach, y + dy * reach);
    else path.moveTo(x + dx * reach, y + dy * reach);
  });
  path.closePath();
  return path;
}

/** How bright a lamp is this far from it, from 1 to 0 at its reach. */
const falls = (away: number, reach: number) => (away >= reach ? 0 : (1 - (away / reach) ** 2) ** 2 / (1 + (away / (reach * 0.3)) ** 2));
const strength = (level: number, day: number) => (level / 100) ** 1.3 * (1 - 0.5 * day);

type Pool = { x: number; y: number; size: number; shape: HTMLCanvasElement; tinted: HTMLCanvasElement; warmth: number };
const canvas = (width: number, height = width) => Object.assign(document.createElement("canvas"), { width: Math.ceil(width), height: Math.ceil(height) });

let seen: Map<LampId, { points: number[][]; shapes: (Path2D | null)[] }> | null = null;
/** Worked out the first time a flat is painted, and the same for all of them. */
function whatLampsSee() {
  if (seen) return seen;
  const lines = wallLines(indoors);
  seen = new Map(lamps.map(({ id, at: [x, y], strip, room }) => {
    const points = strip
      ? Array.from({ length: 9 }, (_, index) => { const along = index / 4 - 1; return [x + strip[0] * (room === "balcony" ? along + 1 : along), y + strip[1] * along]; })
      : [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9], [6, 6], [-6, -6]].map(([dx, dy]) => [x + dx, y + dy]);
    return [id, { points, shapes: points.map(([px, py]) => (room === "balcony" ? null : seenFrom(px, py, lines))) }];
  }));
  return seen;
}

/** The light of each lamp at its brightest. A lamp has a size, so the edges of what comes through a door are soft. */
function makePools(scale: number): Map<LampId, Pool> {
  return new Map(lamps.map(({ id, at: [x, y], reach, strip }) => {
    const { points, shapes } = whatLampsSee().get(id)!;
    const size = reach + Math.max(...points.map(([px, py]) => Math.max(Math.abs(px - x), Math.abs(py - y))));
    const shape = canvas(size * 2 * scale);
    const pen = shape.getContext("2d")!;
    pen.setTransform(scale, 0, 0, scale, (size - x) * scale, (size - y) * scale);
    pen.globalCompositeOperation = "lighter";
    points.forEach(([px, py], index) => {
      pen.save();
      if (shapes[index]) pen.clip(shapes[index]);
      const light = pen.createRadialGradient(px, py, 0, px, py, reach);
      for (let stop = 0; stop <= 16; stop += 1) light.addColorStop(stop / 16, `rgb(255 255 255 / ${(falls((stop / 16) * reach, reach) * (strip ? 2.4 : 1.15) / points.length).toFixed(4)})`);
      pen.fillStyle = light;
      pen.fillRect(px - reach, py - reach, reach * 2, reach * 2);
      pen.restore();
    });
    return [id, { x: x - size, y: y - size, size: size * 2, shape, tinted: canvas(size * 2 * scale), warmth: 0 }];
  }));
}

const rects = (list: readonly Rect[]) => {
  const path = new Path2D();
  for (const [x, y, width, height] of list) path.rect(x, y, width, height);
  return path;
};

/** Paints the flat's light. What it returns draws one frame. */
export function lightPainter(target: HTMLCanvasElement, scale: number): (now: Now) => void {
  target.width = Math.round(WIDTH * scale);
  target.height = Math.round(HEIGHT * scale);
  const pen = target.getContext("2d")!;
  const pools = makePools(scale);
  const floors = new Map(rooms.map((room) => [room.id, rects(room.floor)]));
  const house = rects([[0, 110, WIDTH, HEIGHT - 110]]);
  const balcony = rects([[34, 0, 342, 118]]);

  const sunIn = (now: Now, sky: Sky) => {
    const [dx, dy] = sky.way;
    for (const pane of windows) {
      const into = dx * inward[pane.side][0] + dy * inward[pane.side][1];
      if (into < 0.04) continue;
      const head = pane.sill + (pane.head - pane.sill) * (1 - now.blind(pane.room) / 100);
      if (head - pane.sill < 1) continue;
      const [a, b] = ends(pane);
      const long = pane.to - pane.from;
      const count = long > 180 ? 3 : 2;
      pen.save();
      pen.clip(floors.get(pane.room)!);
      pen.fillStyle = rgb(sky.sunColour, sky.sun * 0.62 * Math.min(1, into * 1.6));
      pen.beginPath();
      for (let index = 0; index < count; index += 1) {
        const [from, to] = [index / count + (index ? 5 / long : 0), (index + 1) / count - (index < count - 1 ? 5 / long : 0)];
        const bars = pane.sill > 20 ? [[pane.sill, Math.min(head, 150)], [157, head]] : [[pane.sill, head]];
        for (const [low, high] of bars) {
          if (high - low < 1) continue;
          const [near, far] = [Math.min(1400, low * sky.throws), Math.min(1400, high * sky.throws)];
          const at = (along: number, deep: number) => [a[0] + (b[0] - a[0]) * along + dx * deep, a[1] + (b[1] - a[1]) * along + dy * deep] as const;
          pen.moveTo(...at(from, near));
          pen.lineTo(...at(to, near));
          pen.lineTo(...at(to, far));
          pen.lineTo(...at(from, far));
          pen.closePath();
        }
      }
      pen.fill();
      pen.restore();
    }
  };
  const skyIn = (now: Now, sky: Sky) => {
    for (const pane of windows) {
      const open = 0.05 + 0.95 * (1 - now.blind(pane.room) / 100);
      const [a, b] = ends(pane);
      const [nx, ny] = inward[pane.side];
      const [wide, deep] = [(pane.to - pane.from) * 0.85 + 70, pane.sill < 20 ? 420 : 330];
      pen.save();
      pen.clip(floors.get(pane.room)!);
      pen.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
      pen.scale(nx ? deep : wide, ny ? deep : wide);
      const glow = pen.createRadialGradient(0, 0, 0, 0, 0, 1);
      for (let stop = 0; stop <= 6; stop += 1) glow.addColorStop(stop / 6, rgb(sky.skyColour, 0.5 * (0.1 + 0.9 * sky.day) * open * (1 - stop / 6) ** 1.5));
      pen.fillStyle = glow;
      pen.fillRect(-1, -1, 2, 2);
      pen.restore();
    }
  };

  return (now) => {
    const sky = now.sky;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.globalCompositeOperation = "source-over";
    pen.globalAlpha = 1;
    pen.clearRect(0, 0, target.width, target.height);
    pen.setTransform(scale, 0, 0, scale, 0, 0);
    pen.fillStyle = rgb(sky.outdoors);
    pen.fill(balcony);
    pen.fillStyle = rgb(sky.indoors);
    pen.fill(house);
    pen.globalCompositeOperation = "lighter";
    skyIn(now, sky);
    if (sky.sun > 0) sunIn(now, sky);
    // What the living room throws on the balcony through its glass door.
    const inside = Math.max(strength(now.level("ceiling"), sky.day), strength(now.level("reading"), sky.day) * 0.4) * (1 - now.blind("living") / 100);
    if (inside > 0.01) {
      const spill = pen.createLinearGradient(0, 112, 0, 0);
      spill.addColorStop(0, rgb(lampColour(now.warmth("ceiling")), inside * 0.6));
      spill.addColorStop(1, rgb(lampColour(now.warmth("ceiling")), 0));
      pen.save();
      pen.clip(balcony);
      pen.fillStyle = spill;
      pen.beginPath();
      pen.moveTo(108, 112);
      pen.lineTo(300, 112);
      pen.lineTo(352, 0);
      pen.lineTo(56, 0);
      pen.fill();
      pen.restore();
    }
    for (const { id, room } of lamps) {
      const level = now.level(id);
      if (level < 0.2) continue;
      const pool = pools.get(id)!;
      const warmth = now.warmth(id);
      if (Math.abs(pool.warmth - warmth) > 1) {
        const tint = pool.tinted.getContext("2d")!;
        tint.globalCompositeOperation = "copy";
        tint.fillStyle = rgb(lampColour(warmth));
        tint.fillRect(0, 0, pool.tinted.width, pool.tinted.height);
        tint.globalCompositeOperation = "destination-in";
        tint.drawImage(pool.shape, 0, 0);
        pool.warmth = warmth;
      }
      pen.save();
      if (room === "balcony") pen.clip(balcony);
      else pen.clip(house);
      pen.globalAlpha = strength(level, sky.day);
      pen.drawImage(pool.tinted, pool.x, pool.y, pool.size, pool.size);
      pen.restore();
    }
  };
}

/** Roughly how light it is at a place, from 0 to 1: enough to choose the colour of a word written there. */
export function brightnessAt(x: number, y: number, room: RoomId, now: Now): number {
  const { day, indoors: dim, outdoors } = now.sky;
  let light = (room === "balcony" ? outdoors[1] : dim[1]) / 255;
  for (const pane of windows) {
    if (pane.room !== room) continue;
    const [a, b] = ends(pane);
    const away = Math.hypot((a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - y);
    light += 0.45 * day * (1 - now.blind(room) / 100) * between(1 - away / 330, 0, 1);
  }
  for (const lamp of lamps) {
    if (lamp.room !== room) continue;
    const near = lamp.strip ? between(Math.abs(x - lamp.at[0]) - Math.abs(lamp.strip[0]), 0, 2000) : x - lamp.at[0];
    light += strength(now.level(lamp.id), day) * falls(Math.hypot(near, y - lamp.at[1]), lamp.reach);
  }
  return Math.min(1, light);
}

/*
 * What the road lies in: how high the ground is anywhere, and what stands on it.
 * It's a slab with round corners, as a model of a place is. All of it comes from
 * the road and a few numbers, so it's the same every time and nothing is fetched.
 */
import { placeAt, VERGE, type Road, type RoadId } from "./road.js";

/** From its middle to its side, and how round its corners are. */
export const [REACH, CORNER] = [292, 92];
/** How high the sea is, where there is one. */
export const SEA = 0;

export type Kind = "tree" | "cypress" | "pine" | "house" | "tall" | "pylon" | "lamp" | "turbine" | "blades" | "left" | "right" | "stand" | "fan" | "post" | "boat" | "light" | "gantry" | "rock";
/** Where it stands, which way it looks, how large it is, a shade of its own from 0 to 1, how it turns and how it hops. */
export type Thing = { kind: Kind; x: number; y: number; z: number; turn: number; size: number; tint: number; spin?: number; hop?: number };
export type Land = { high: (x: number, z: number) => number; things: Thing[]; sea: boolean; /** Where the lamps give light: the light itself, and the ground under it. */ lamps: { x: number; y: number; z: number; ground: number }[]; /** The lighthouse, if it has one. */ light: { x: number; y: number; z: number } | null };

const { abs, cos, floor, hypot, max, min, sin, sqrt, PI } = Math;
const smooth = (from: number, to: number, value: number) => {
  const t = min(1, max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, share: number) => a + (b - a) * share;
const spot = (x: number, z: number) => {
  const wild = sin(x * 127.1 + z * 311.7) * 43758.5453;
  return wild - floor(wild);
};
/** Something that rises and falls without a plan, from 0 to 1. */
export function swell(x: number, z: number) {
  const [ix, iz] = [floor(x), floor(z)];
  const [fx, fz] = [smooth(0, 1, x - ix), smooth(0, 1, z - iz)];
  return mix(mix(spot(ix, iz), spot(ix + 1, iz), fx), mix(spot(ix, iz + 1), spot(ix + 1, iz + 1), fx), fz);
}
const hills = (x: number, z: number, wide: number) => swell(x / wide + 7, z / wide + 3) * 0.65 + swell((x / wide) * 2.1 + 31, (z / wide) * 2.1) * 0.35;

/** Where the sea begins at the harbour: past the quay, and round the point with the light on it. */
const shore = (x: number) => 141 + 36 * smooth(-90, -170, x) - 22 * smooth(196, 270, x);
/** How each place would lie if there had never been a road. `beside` is about as high as the road is round there. */
const own: Record<RoadId, (x: number, z: number, beside: number) => number> = {
  lantern: (x, z, beside) => beside * 0.6 + hills(x, z, 120) * 15 - 4 + 12 * smooth(210, 300, hypot(x, z)),
  harbour: (x, z, beside) => mix(beside * 0.8 + hills(x, z, 110) * 16 - 3, -9, smooth(-4, 22, max(z - shore(x), (-250 - x) * smooth(60, 100, z)))),
  pass: (x, z, beside) => beside + (hills(x, z, 90) - 0.4) * 26 + 14 * smooth(200, 290, hypot(x + 30, z + 60)),
};

/** How far in from its side a slab with round corners still has a place. Below 0 it's off it. */
export const inside = (x: number, z: number) => {
  const [dx, dz] = [abs(x) - REACH + CORNER, abs(z) - REACH + CORNER];
  return CORNER - (dx > 0 && dz > 0 ? hypot(dx, dz) : max(dx, dz));
};

/** How high the ground is, and how far the road is from there. */
function survey(road: Road) {
  const { count, x: rx, y: ry, z: rz, ahead, across, bank, half } = road;
  return (x: number, z: number) => {
    let [near, least, sum, all] = [0, Infinity, 0, 0];
    for (let index = 0; index < count; index += 3) {
      const [dx, dz] = [x - rx[index], z - rz[index]];
      const off = dx * dx + dz * dz;
      if (off < least) [near, least] = [index, off];
      const much = 1 / (off + 30);
      const pulls = much * much * much;
      sum += ry[index] * pulls;
      all += pulls;
    }
    for (const index of [near - 1, near + 1]) {
      const each = (index + count) % count;
      const off = (x - rx[each]) ** 2 + (z - rz[each]) ** 2;
      if (off < least) [near, least] = [each, off];
    }
    const far = sqrt(least);
    const side = -(x - rx[near]) * across[near] + (z - rz[near]) * ahead[near];
    // Under the road it's kept out of sight, and its edges come down to it.
    const under = ry[near] + bank[near] * min(half + 1, max(-half - 1, side)) - 0.62;
    const beside = sum / all;
    const by = mix(under, beside - 0.4, smooth(half + 6.5, half + 16, far));
    return { far, high: mix(by, own[road.id](x, z, beside), smooth(half + 8, half + 62, far)) };
  };
}

const lands = new Map<RoadId, Land>();
export function landOf(road: Road): Land {
  const kept = lands.get(road.id);
  if (kept) return kept;
  const look = survey(road);
  const things: Thing[] = [];
  const lamps: Land["lamps"] = [];
  let seed = road.id.length * 7919 + road.name.length;
  const chance = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
  const { half, id, long, step, count, bend } = road;
  const sea = id === "harbour";
  const edge = half + VERGE;

  /** Beside the road, looking along it or across it. */
  const beside = (kind: Kind, at: number, side: number, turn = 0, more: Partial<Thing> = {}) => {
    const { x, y, z, heading } = placeAt(road, at, side);
    things.push({ kind, x, y, z, turn: heading + turn, size: 1, tint: chance(), ...more });
    return things[things.length - 1];
  };
  // What holds the rail up, with something on it that shines back.
  for (let at = 0; at < long - 4; at += 8) for (const side of [-1, 1]) beside("post", at, side * (edge + 0.12), side < 0 ? PI / 2 : -PI / 2);
  // Boards round the outside of what's tight, turned to whoever is coming.
  let last = -99;
  for (let index = 0; index < count; index++) {
    const much = abs(bend[index]);
    if (much < 0.021 || much < abs(bend[(index + count - 1) % count]) || much < abs(bend[(index + 1) % count]) || (index - last) * step < 40) continue;
    last = index;
    const way = bend[index] > 0 ? 1 : -1;
    for (const on of [-14, -5, 4, 13]) beside(way > 0 ? "right" : "left", index * step + on, -way * (edge + 1.3), PI - way * 0.5, { size: 1.15 });
  }
  const light = (at: number, side: number) => {
    const { x, y, z, turn } = beside("lamp", at, side, side < 0 ? PI / 2 : -PI / 2);
    const out = 2.3;
    lamps.push({ x: x + cos(turn) * out, y: y + 7.35, z: z + sin(turn) * out, ground: placeAt(road, at, side - Math.sign(side) * out).y });
  };
  if (id === "lantern") for (let at = 24, side = -1; at < long - 10; at += 33, side = -side) light(at, side * (edge + 0.7));
  if (id === "harbour") for (let at = -150; at < 330; at += 30) if (abs(at) > 8) light(at, edge + 0.7);
  if (id === "pass") for (const at of [-70, -40, 40, 75]) light(at, -(edge + 0.7));

  // Where it starts: something to drive under, and people to do it for.
  beside("gantry", 0, 0);
  const crowd = id === "harbour" ? 1 : -1;
  const seats = id === "harbour" ? [-46, -28, -10, 8] : [-52, -34, -16, 2, 20];
  for (const at of seats) {
    const { x, y, z, turn } = beside("stand", at, crowd * (edge + 7.5), crowd < 0 ? PI / 2 : -PI / 2);
    for (let row = 0; row < 4; row++) for (let seat = 0; seat < 9; seat++) {
      if (chance() < 0.24) continue;
      const [back, along] = [2.3 - row * 1.35, (seat - 4) * 1.62 + (chance() - 0.5) * 0.5];
      things.push({ kind: "fan", x: x + cos(turn) * back - sin(turn) * along, y: y + 0.55 + row * 0.72, z: z + sin(turn) * back + cos(turn) * along, turn: turn + (chance() - 0.5) * 0.5, size: 0.86 + chance() * 0.3, tint: chance(), hop: 0.4 + chance() });
    }
  }
  // A few more where it's worth standing about.
  for (let index = 0, before = -99; index < count; index++) {
    if (abs(bend[index]) < 0.03 || index - before < 60) continue;
    before = index;
    for (let each = 0; each < 7; each++) beside("fan", index * step - 26 - chance() * 16, Math.sign(-bend[index]) * (edge + 1.2 + chance() * 2.2), bend[index] > 0 ? PI / 2 : -PI / 2, { size: 0.86 + chance() * 0.3, hop: 0.4 + chance() });
  }

  const taken: [x: number, z: number, room: number][] = things.filter(({ kind }) => kind === "stand" || kind === "lamp").map(({ x, z, kind }) => [x, z, kind === "stand" ? 13 : 2]);
  /** Puts one down if there's room for it: off the road, on the land and out of the water. */
  const put = (kind: Kind, x: number, z: number, room: number, more: Partial<Thing> = {}, clear = edge + 2) => {
    if (inside(x, z) < room + 3 || taken.some(([tx, tz, other]) => hypot(tx - x, tz - z) < room + other)) return false;
    const { far, high } = look(x, z);
    if (far < clear + room || (sea && high < SEA + 1.2)) return false;
    things.push({ kind, x, y: high - 0.15, z, turn: chance() * PI * 2, size: 1, tint: chance(), ...more });
    taken.push([x, z, room]);
    return true;
  };
  const anywhere = () => (chance() * 2 - 1) * REACH;
  /** Houses that look at the road, in a row along part of it. */
  const street = (from: number, to: number, side: number, tall: number) => {
    for (let at = from; at < to; at += 15 + chance() * 7) {
      const { x, z, heading } = placeAt(road, at, side * (edge + 10 + chance() * 5));
      put(chance() < tall ? "tall" : "house", x, z, 6.5, { turn: heading + (side < 0 ? PI / 2 : -PI / 2), size: 0.94 + chance() * 0.18 });
    }
  };
  if (id === "lantern") {
    for (const [from, to] of [[40, 210], [470, 600], [800, 1010]]) { street(from, to, 1, 0.45); street(from + 6, to, -1, 0.3); }
    for (let x = -260; x < 280; x += 92) put("pylon", x, -58 + x * 0.22, 5);
  }
  if (id === "harbour") {
    street(-130, -56, -1, 0.7); street(6, 210, -1, 0.75); street(520, 690, 1, 0.2);
    for (let each = 0; each < 26; each++) {
      const [x, z] = [anywhere(), 170 + chance() * 110];
      if (z > shore(x) + 24 && inside(x, z) > 10) things.push({ kind: "boat", x, y: SEA, z, turn: chance() * 6.3, size: 0.9 + chance() * 0.8, tint: chance(), hop: 0.1 });
    }
  }
  if (id === "pass") for (const [x, z] of [[236, 6], [128, -206], [-52, -96], [-248, 196], [98, 142], [-34, 14]]) {
    const { high } = look(x, z);
    const [turn, tint] = [2.5, chance()];
    things.push({ kind: "turbine", x, y: high - 0.3, z, turn, size: 1, tint }, { kind: "blades", x, y: high - 0.3, z, turn, size: 1, tint, spin: 0.8 + tint * 0.5 });
    taken.push([x, z, 6]);
  }
  const point = sea ? { x: -266, z: 142 } : null;
  if (point) {
    things.push({ kind: "light", ...point, y: max(1.4, look(point.x, point.z).high) - 0.4, turn: 0, size: 1, tint: 0.5 });
    taken.push([point.x, point.z, 9]);
  }
  // Woods where the ground says so, and a tree on its own everywhere else.
  const [woods, kinds] = { lantern: [300, ["tree", "tree", "cypress"]], harbour: [250, ["cypress", "cypress", "tree"]], pass: [520, ["pine", "pine", "pine", "tree"]] }[id] as [number, Kind[]];
  for (let each = 0, tries = 0; each < woods && tries < 4000; tries++) {
    const [x, z] = [anywhere(), anywhere()];
    if (chance() > smooth(0.42, 0.68, swell(x / 58 + 90, z / 58 + 17)) + 0.07) continue;
    if (put(kinds[floor(chance() * kinds.length)], x, z, 2.1, { size: 0.75 + chance() * 0.6 })) each++;
  }
  for (let each = 0; each < 40; each++) put("rock", anywhere(), anywhere(), 1.5, { size: 0.6 + chance() * 1.5 });

  const land: Land = { high: (x, z) => look(x, z).high, things, sea, lamps, light: point && { ...point, y: things.find(({ kind }) => kind === "light")!.y + 21.6 } };
  lands.set(id, land);
  return land;
}

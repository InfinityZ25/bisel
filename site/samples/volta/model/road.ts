/*
 * A road, laid from its legs: a point every five metres with where it is, how
 * it bends and climbs, and how fast it can be taken. The view through the
 * glass, the map and the car that drives itself all read the same one, so a
 * bend on the map is a bend in the road.
 */
import { ownWall, routeOf, type Charger, type Leg, type Route, type Side, type Socket, type Way } from "./routes.js";

/** Metres from one point to the next. */
export const STEP = 5;
/** Metres across a lane. */
export const LANE = 3.5;
const G = 9.81;

export type Junction = { at: number; way: Way; onto: string; board: string };
export type Post = { at: number; kind: "limit"; limit: number } | { at: number; kind: "board"; way: Way; text: string } | { at: number; kind: "charger" } | { at: number; kind: "bend"; way: 1 | -1 };
export type Road = {
  route: Route;
  /** In metres, and in points. */
  long: number;
  count: number;
  /** East, north and up, in metres, and which way it goes, in radians. */
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  heading: Float32Array;
  /** How sharply it bends, in 1/m: to the right is more than 0. */
  bend: Float32Array;
  /** Metres up for each metre along. */
  slope: Float32Array;
  /** Lanes on our side. It takes a while to go from one to two. */
  lanes: Float32Array;
  /** How fast it's nice to take it, and how fast it can be, in m/s. */
  pace: Float32Array;
  grip: Float32Array;
  legs: { from: number; to: number; leg: Leg }[];
  junctions: Junction[];
  posts: Post[];
  charger: Charger & { metres: number };
  tunnels: [from: number, to: number][];
  bridges: number[];
};

/** The same figures every time, from a seed. */
export function dice(seed: number) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (Math.imul(state ^ (state >>> 15), state | 1) + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 7), state | 61);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 14), mixed | 61);
    return ((mixed ^ (mixed >>> 12)) >>> 0) / 4294967296;
  };
}

const turns: Record<Way, { angle: number; radius: number }> = {
  left: { angle: -82, radius: 19 },
  right: { angle: 82, radius: 19 },
  "bear left": { angle: -34, radius: 70 },
  "bear right": { angle: 34, radius: 70 },
};
/** In m/s², sideways: what nobody notices, and what the tyres can do. */
const EASY = 2.1;
const MOST = 6.2;

/** Going backwards from every slow place, how fast it can be earlier on and still get down to it. */
function brakeInto(speeds: Float32Array, by: number) {
  for (let index = speeds.length - 2; index >= 0; index--) speeds[index] = Math.min(speeds[index], Math.sqrt(speeds[index + 1] ** 2 + 2 * by * STEP));
}

export function layRoad(route: Route): Road {
  const random = dice(route.seed);
  const long = Math.round(route.legs.reduce((sum, leg) => sum + leg.long * 1000, 0) / STEP) * STEP;
  const count = long / STEP + 1;
  const make = () => new Float32Array(count);
  const [x, y, z, heading, bend, slope, lanes, pace, grip] = [make(), make(), make(), make(), make(), make(), make(), make(), make()];
  const legs: Road["legs"] = [];
  const junctions: Junction[] = [];
  const posts: Post[] = [];
  const tunnels: Road["tunnels"] = [];
  const bridges: number[] = [];

  let from = 0;
  for (const [index, leg] of route.legs.entries()) {
    const to = Math.min(long, from + leg.long * 1000);
    const [first, last] = [Math.round(from / STEP), Math.round(to / STEP)];
    legs.push({ from, to, leg });
    posts.push({ at: from + (index ? 45 : 60), kind: "limit", limit: leg.limit });
    const speed = leg.limit / 3.6;

    // Bends, each the length of a breath, with a straight between some of them. None in the last stretch before a junction.
    const sharpest = (EASY / speed ** 2) * 1.5 * leg.winds;
    for (let at = first + 16; at < last - 40; ) {
      const points = Math.round((130 + random() * 320) / STEP);
      const way = random() < 0.5 ? -1 : 1;
      const much = way * sharpest * (0.35 + 0.65 * random());
      const end = Math.min(at + points, last - 40);
      for (let point = at; point < end; point++) bend[point] += much * Math.sin((Math.PI * (point - at)) / (end - at)) ** 2;
      if (Math.abs(much) > sharpest * 0.82 && end - at > 24) posts.push({ at: at * STEP, kind: "bend", way });
      at = end + (random() < 0.45 ? 2 : Math.round((40 + random() * 260) / STEP));
    }
    // Hills: three waves that don't agree, and flat at both ends.
    const steepest = 0.012 + 0.062 * leg.climbs;
    const waves = [620, 270, 1450].map((each) => ({ each: each * (0.8 + random() * 0.5), from: random() * Math.PI * 2 }));
    for (let point = first; point <= last; point++) {
      const ends = Math.min(1, (point - first) / 40, (last - point) / 40);
      slope[point] = ends * steepest * (0.45 * Math.sin((point * STEP * Math.PI * 2) / waves[0].each + waves[0].from) + 0.3 * Math.sin((point * STEP * Math.PI * 2) / waves[1].each + waves[1].from) + 0.4 * Math.sin((point * STEP * Math.PI * 2) / waves[2].each + waves[2].from));
      lanes[point] = leg.lanes;
      pace[point] = grip[point] = speed;
    }
    if (leg.tunnel) tunnels.push([from + leg.tunnel[0] * 1000, from + leg.tunnel[1] * 1000]);
    for (const each of leg.bridges ?? []) bridges.push(from + each * 1000);

    const next = route.legs[index + 1];
    if (leg.then && next) {
      const { angle, radius } = turns[leg.then];
      const arc = Math.max(4, Math.round((Math.abs(angle) * Math.PI * radius) / 180 / STEP));
      // Twice the arc, coming on gently and going off gently, turns as much as the arc would.
      for (let point = 0; point < arc * 2; point++) bend[last - arc + point] = (Math.sign(angle) / radius) * Math.sin((Math.PI * (point + 0.5)) / (arc * 2)) ** 2 * ((Math.abs(angle) * Math.PI) / 180 / ((arc * STEP) / radius));
      junctions.push({ at: to, way: leg.then, onto: next.road, board: leg.board ?? next.road });
      posts.push({ at: to - 150, kind: "board", way: leg.then, text: leg.board ?? next.road });
    }
    from = to;
  }

  for (let point = 1; point < count; point++) {
    heading[point] = heading[point - 1] + bend[point - 1] * STEP;
    x[point] = x[point - 1] + Math.sin(heading[point - 1]) * STEP;
    y[point] = y[point - 1] + Math.cos(heading[point - 1]) * STEP;
    z[point] = z[point - 1] + slope[point - 1] * STEP;
  }
  // A lane comes and goes over a hundred metres.
  const wide = lanes.slice();
  for (let point = 0; point < count; point++) {
    let sum = 0;
    for (let near = -10; near <= 10; near++) sum += wide[Math.min(count - 1, Math.max(0, point + near))];
    lanes[point] = sum / 21;
  }
  for (let point = 0; point < count; point++) {
    const sharp = Math.max(1e-5, Math.abs(bend[point]));
    pace[point] = Math.min(pace[point], Math.sqrt(EASY / sharp));
    grip[point] = Math.min(70, Math.sqrt(MOST / sharp));
  }
  brakeInto(pace, 1.15);
  brakeInto(grip, 4.5);

  const metres = Math.round((legs[route.charger.leg].from + route.charger.at * 1000) / STEP) * STEP;
  posts.push({ at: metres - 320, kind: "charger" }, { at: metres - 40, kind: "charger" });
  posts.sort((one, other) => one.at - other.at);
  return { route, long, count, x, y, z, heading, bend, slope, lanes, pace, grip, legs, junctions, posts, charger: { ...route.charger, metres }, tunnels, bridges };
}

const laid = new Map<string, Road>();
/** The road of a route, laid the first time it's asked for. */
export function roadOf(id: string): Road {
  const route = routeOf(id);
  let road = laid.get(route.id);
  if (!road) laid.set(route.id, (road = layRoad(route)));
  return road;
}

/** What one of its figures is somewhere between two points. */
export function along(values: Float32Array, metres: number): number {
  const at = Math.min(values.length - 1, Math.max(0, metres / STEP));
  const low = Math.floor(at);
  const high = Math.min(values.length - 1, low + 1);
  return values[low] + (values[high] - values[low]) * (at - low);
}
export const legAt = (road: Road, metres: number) => road.legs.find(({ to }) => metres < to) ?? road.legs[road.legs.length - 1];
/** The next time it leaves one road for another, or null when there's only the end to come. */
export const nextJunction = (road: Road, metres: number) => road.junctions.find(({ at }) => at > metres - 8) ?? null;
export const sideAt = (road: Road, metres: number): Side => legAt(road, metres).leg.side;
/** A charger has a lane of its own beside the road: so many metres in to it, and so many out again. */
export const BAY = { in: 130, out: 96 };
/** Across the road, where a car stands in there. */
export const baySide = (road: Road) => LANE * Math.round(along(road.lanes, road.charger.metres)) + 4.6;
const ease = (share: number) => { const at = Math.min(1, Math.max(0, share)); return at * at * (3 - 2 * at); };
/** How far over that lane has gone at some place along the road, from 0 to 1. */
export function bayAt(road: Road, at: number): number {
  const past = at - road.charger.metres;
  return past < 12 ? ease((past + BAY.in) / 74) : ease((BAY.out - past) / 74);
}
/** Somewhere it can be plugged in: the charger on the way, your own wall, or where you were going. */
export function socketAt(road: Road, at: number): Socket | null {
  if (Math.abs(road.charger.metres - at) < 6) return road.charger;
  return at < 6 ? ownWall : at > road.long - 6 ? road.route.there : null;
}
/** How heavy a slope feels, in m/s². */
export const pullOf = (slope: number) => G * slope;

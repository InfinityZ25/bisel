/* From where it's looked at. An eye is a few numbers, so there's always one halfway between two of them. */
import { lens, times, type Matrix } from "../../volta/body/matrix.js";
import { turned } from "./road.js";

export type Eye = {
  x: number;
  y: number;
  z: number;
  /** What it looks at. */
  tx: number;
  ty: number;
  tz: number;
  /** How narrow it sees: more is nearer, as with any lens. */
  focal: number;
  /** How far its head is tilted, and where in the picture its middle is, from -1 to 1. */
  roll: number;
  sx: number;
  sy: number;
};
const { abs, cos, sin, hypot, max, min, tan, PI } = Math;

/**
 * A share of the way from one to the other, as something that flies would go: as
 * much nearer in every second as in the one before, and round it on the shorter
 * side.
 */
export function flying(one: Eye, other: Eye, share: number): Eye {
  if (share <= 0) return one;
  if (share >= 1) return other;
  const [a, b] = [one, other].map(({ x, y, z, tx, ty, tz }) => {
    const [dx, dy, dz] = [x - tx, y - ty, z - tz];
    const far = hypot(dx, dy, dz);
    return { far, round: Math.atan2(dz, dx), up: Math.asin(dy / far) };
  });
  const mix = (from: number, to: number, much = share) => from + (to - from) * much;
  const far = a.far * (b.far / a.far) ** share;
  // What it looks at moves as much as it has come nearer.
  const much = abs(a.far - b.far) < 1 ? share : (a.far - far) / (a.far - b.far);
  const [round, up] = [a.round + turned(b.round - a.round) * share, mix(a.up, b.up)];
  const [tx, ty, tz] = [mix(one.tx, other.tx, much), mix(one.ty, other.ty, much), mix(one.tz, other.tz, much)];
  return { tx, ty, tz, x: tx + cos(up) * cos(round) * far, y: ty + sin(up) * far, z: tz + cos(up) * sin(round) * far, focal: mix(one.focal, other.focal), roll: mix(one.roll, other.roll), sx: mix(one.sx, other.sx), sy: mix(one.sy, other.sy) };
}

export type Sight = { view: Matrix; eye: [number, number, number]; /** Which way the middle of the picture is, and how much further each way its sides are. */ forward: number[]; right: number[]; up: number[] };

/** What a card needs to know of it. */
export function see({ x, y, z, tx, ty, tz, focal, roll, sx, sy }: Eye, aspect: number, near: number, far: number): Sight {
  const unit = (v: number[]) => v.map((each) => each / (hypot(...v) || 1));
  const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const f = unit([tx - x, ty - y, tz - z]);
  const level = unit(cross(f, [0, 1, 0]));
  const above = cross(level, f);
  const [c, s] = [cos(roll), sin(roll)];
  const r = level.map((each, axis) => each * c + above[axis] * s);
  const u = above.map((each, axis) => each * c - level[axis] * s);
  const dot = (v: number[]) => -(v[0] * x + v[1] * y + v[2] * z);
  const turned = new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, dot(r), dot(u), -dot(f), 1]);
  const glass = lens(focal, aspect, near, far);
  glass[8] = -sx;
  glass[9] = -sy;
  const [wide, high] = [aspect / focal, 1 / focal];
  return { view: times(glass, turned), eye: [x, y, z], forward: f.map((each, axis) => each - r[axis] * sx * wide - u[axis] * sy * high), right: r.map((each) => each * wide), up: u.map((each) => each * high) };
}
export const focalOf = (degrees: number) => 1 / tan((degrees * PI) / 360);

/** From the side and above, so far round and so high up, and as near as it can be with all of these places in that part of the picture, but no nearer than the least and, whether they fit or not, no further than the most. */
export function overlook(places: readonly (readonly [number, number, number])[], round: number, up: number, focal: number, aspect: number, box: { left: number; right: number; top: number; bottom: number }, least = 10, most = Infinity): Eye {
  const middle = [0, 1, 2].map((axis) => (max(...places.map((each) => each[axis])) + min(...places.map((each) => each[axis]))) / 2);
  const out = [cos(up) * cos(round), sin(up), cos(up) * sin(round)];
  const [r, u] = [[sin(round), 0, -cos(round)], [-sin(up) * cos(round), cos(up), -sin(up) * sin(round)]];
  const seen = places.map((each) => {
    const off = each.map((value, axis) => value - middle[axis]);
    const to = (way: number[]) => off[0] * way[0] + off[1] * way[1] + off[2] * way[2];
    return [to(r), to(u), to(out)];
  });
  const [wide, high] = [(box.right - box.left) / 2, (box.top - box.bottom) / 2];
  let [low, far] = [10, 20000];
  const spread = (distance: number) => {
    const [xs, ys] = [seen.map(([a, , c]) => (a * focal) / aspect / (distance - c)), seen.map(([, b, c]) => (b * focal) / (distance - c))];
    return { left: min(...xs), right: max(...xs), bottom: min(...ys), top: max(...ys) };
  };
  low = max(...seen.map(([, , c]) => c)) + least;
  for (let turn = 0; turn < 40; turn++) {
    const half = (low + far) / 2;
    const { left, right, top, bottom } = spread(half);
    if (right - left > wide * 2 || top - bottom > high * 2) low = half;
    else far = half;
  }
  far = min(far, most);
  const { left, right, top, bottom } = spread(far);
  return { x: middle[0] + out[0] * far, y: middle[1] + out[1] * far, z: middle[2] + out[2] * far, tx: middle[0], ty: middle[1], tz: middle[2], focal, roll: 0, sx: (box.left + box.right) / 2 - (left + right) / 2, sy: (box.top + box.bottom) / 2 - (top + bottom) / 2 };
}

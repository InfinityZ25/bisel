/*
 * The end of a week, in iron: an anvil, the chain that comes down over it, and a
 * hammer. Shapes, and where each of them is so many milliseconds after the day
 * was closed. Metal.ts draws them, with the same light as the bar.
 */
import type { Mesh } from "./cast.js";
import type { Turn } from "./metal.js";
import { project, type Camera, type Point, type Stage } from "./pose.js";

/** What a smith has made, and not a foundry; and what's held by hand. */
const WROUGHT = 5, WOOD = 6;
const { sin, cos, abs, min, max, PI, hypot, sign } = Math;
const smooth = (from: number, to: number, value: number) => {
  const share = min(1, max(0, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
};

/** Rings, each joined to the next. A large face says more about which way a corner faces than a small one, so flat things stay flat and only their edges are round. */
function loft(rings: Point[][], stuff: number): Mesh {
  const around = rings[0].length;
  const sums = rings.map((ring) => ring.map(() => [0, 0, 0]));
  let outward = 0;
  for (let row = 0; row + 1 < rings.length; row++) {
    const pair = [...rings[row], ...rings[row + 1]];
    const middle = [0, 1, 2].map((axis) => pair.reduce((sum, at) => sum + at[axis], 0) / pair.length);
    for (let step = 0; step < around; step++) {
      const next = (step + 1) % around;
      const [a, b, c, d] = [rings[row][step], rings[row][next], rings[row + 1][next], rings[row + 1][step]];
      const [u, v] = [[0, 1, 2].map((axis) => c[axis] - a[axis]), [0, 1, 2].map((axis) => d[axis] - b[axis])];
      const faces = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      outward += faces.reduce((sum, each, axis) => sum + each * ((a[axis] + c[axis]) / 2 - middle[axis]), 0);
      for (const at of [sums[row][step], sums[row][next], sums[row + 1][next], sums[row + 1][step]]) faces.forEach((each, axis) => (at[axis] += each));
    }
  }
  const corners: number[] = [];
  const order: number[] = [];
  rings.forEach((ring, row) => ring.forEach((at, step) => {
    const faces = sums[row][step];
    const long = (hypot(...faces) || 1) * sign(outward);
    corners.push(...at, faces[0] / long, faces[1] / long, faces[2] / long, stuff);
    if (row + 1 === rings.length) return;
    const [here, next] = [row * around + step, row * around + ((step + 1) % around)];
    const quad = [here, here + around, next, here + around, next + around, next];
    // Seen from outside they go round the same way everywhere, so that the insides needn't be drawn.
    order.push(...(outward > 0 ? quad.reverse() : quad));
  }));
  return { corners: new Float32Array(corners), order: new Uint16Array(order) };
}
const point = (at: Point, many: number): Point[] => Array.from({ length: many }, () => at);

/** Flat, so high up, from here to there, with its corners off. */
function slab(y: number, from: number, to: number, deep: number, round: number): Point[] {
  const [middle, long] = [(from + to) / 2, (to - from) / 2];
  return Array.from({ length: 24 }, (_, step): Point => {
    const angle = ((step % 6) / 5 + Math.floor(step / 6)) * (PI / 2);
    const [right, near] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][Math.floor(step / 6)];
    return [middle + right * (long - round) + round * cos(angle), y, near * (deep - round) + round * sin(angle)];
  });
}
const FACE = { from: -0.1, to: 0.235, deep: 0.058 };
const body = () => {
  const { from, to, deep } = FACE;
  const rings: [y: number, from: number, to: number, deep: number, round: number][] = [
    [0, from + 0.006, to - 0.006, deep - 0.006, 0.004], [-0.0018, from + 0.0018, to - 0.0018, deep - 0.0018, 0.005], [-0.006, from, to, deep, 0.006],
    [-0.048, from, to, deep, 0.006], [-0.054, from + 0.003, to - 0.006, deep - 0.003, 0.008], [-0.068, from + 0.012, 0.185, deep - 0.01, 0.014], [-0.09, from + 0.024, 0.125, 0.043, 0.02],
    [-0.125, -0.066, 0.092, 0.037, 0.024], [-0.17, -0.066, 0.092, 0.037, 0.024], [-0.205, -0.085, 0.115, 0.05, 0.022], [-0.23, -0.13, 0.165, 0.074, 0.016], [-0.24, -0.142, 0.18, 0.08, 0.012], [-0.3, -0.142, 0.18, 0.08, 0.012],
  ];
  return loft([point([0.07, 0, 0], 24), ...rings.map((ring) => slab(...ring))], WROUGHT);
};
/** The step beside the face, where things are cut, and the horn, where they're bent. */
const horn = () => loft([...Array.from({ length: 19 }, (_, row) => {
  const share = row / 18;
  const [wide, high] = [0.005 + 0.049 * (1 - share ** 2.1), 0.005 + 0.034 * (1 - share ** 1.7)];
  const top = -0.013 + 0.026 * share ** 2;
  return Array.from({ length: 24 }, (_, step): Point => {
    const angle = (step / 24) * 2 * PI;
    // Flatter on top, where it's worked on.
    const up = sin(angle);
    return [-0.07 - 0.285 * share, top - high + high * (up > 0 ? up ** (0.6 + 0.4 * share) : up), wide * cos(angle)];
  });
}), point([-0.3575, 0.008, 0], 24)], WROUGHT);

/** Of a link: how long and how wide it is on the outside, and half of what the rod is through. */
const LINK = { long: 0.15, wide: 0.1, rod: 0.0118 };
/** From one to the next, pulled straight. */
const PITCH = LINK.long - 4 * LINK.rod;
/** A rod, bent round. Open, its ends stand apart like a mouth, and they're thinner there: that's what's hammered into one. */
const link = (open: boolean) => {
  const { rod } = LINK;
  const bend = LINK.wide / 2 - rod;
  const half = LINK.long / 2 - rod - bend;
  const all = 4 * half + 2 * PI * bend;
  const place = (gone: number): [number, number] => {
    // From the far end round: a bend, a straight, a bend, a straight.
    let left = (gone + all) % all;
    if (left < (PI / 2) * bend) return [half + bend * cos(left / bend), bend * sin(left / bend)];
    left -= (PI / 2) * bend;
    if (left < 2 * half) return [half - left, bend];
    left -= 2 * half;
    if (left < PI * bend) return [-half - bend * sin(left / bend), bend * cos(left / bend)];
    left -= PI * bend;
    if (left < 2 * half) return [-half + left, -bend];
    left -= 2 * half;
    return [half + bend * sin(left / bend), -bend * cos(left / bend)];
  };
  const steps = 60;
  const gap = open ? 0.012 : 0;
  const at = (gone: number): [number, number] => {
    const [x, z] = place(gone);
    if (!open) return [x, z];
    const far = 1 - smooth(0, bend * 2.1, min(gone, all - gone));
    return [x + 0.013 * far, z + 0.021 * far * (gone < all / 2 ? 1 : -1)];
  };
  const rings = Array.from({ length: steps + 1 }, (_, step) => {
    const gone = gap + ((all - 2 * gap) * step) / steps;
    const [x, z] = at(gone);
    const [before, after] = [at(max(0, gone - 0.001)), at(min(all - 1e-6, gone + 0.001))];
    const long = hypot(after[0] - before[0], after[1] - before[1]) || 1;
    const [alongX, alongZ] = [(after[0] - before[0]) / long, (after[1] - before[1]) / long];
    const end = min(gone, all - gone);
    // Shut, it's a little thicker where it was struck.
    const thick = rod * (open ? 0.55 + 0.45 * smooth(gap, 0.034, end) : 1 + 0.14 * (1 - smooth(0.004, 0.022, end)));
    return Array.from({ length: 12 }, (_, turn): Point => {
      const angle = (turn / 12) * 2 * PI;
      return [x + alongZ * thick * cos(angle), thick * sin(angle), z - alongX * thick * cos(angle)];
    });
  });
  if (!open) return loft(rings, WROUGHT);
  const middle = (ring: Point[]) => point([0, 1, 2].map((axis) => ring.reduce((sum, each) => sum + each[axis], 0) / ring.length) as unknown as Point, 12);
  return loft([middle(rings[0]), ...rings, middle(rings[steps])], WROUGHT);
};

/** It stands on its face, and its handle goes off to the right, to whoever's holding it. */
const REACH = 0.52;
const HELD = 0.058;
const head = () => {
  const rings: [y: number, wide: number, deep: number, round: number][] = [
    [0, 0.0165, 0.0165, 0.006], [0.0015, 0.0195, 0.0195, 0.007], [0.005, 0.021, 0.021, 0.007], [0.028, 0.021, 0.021, 0.007], [0.036, 0.0185, 0.0185, 0.007], [0.042, 0.024, 0.0235, 0.005], [0.074, 0.024, 0.0235, 0.005], [0.08, 0.02, 0.021, 0.005], [0.108, 0.0085, 0.021, 0.004], [0.112, 0.006, 0.019, 0.004],
  ];
  return loft([point([0, 0, 0], 24), ...rings.map(([y, wide, deep, round]) => slab(y, -wide, wide, deep, round)), point([0, 0.1125, 0], 24)], WROUGHT);
};
const handle = () => loft([0.02, 0.05, 0.12, 0.25, 0.4, REACH + 0.06].map((x, index) => Array.from({ length: 12 }, (_, step): Point => {
  const angle = (step / 12) * 2 * PI;
  const thick = [1, 0.95, 0.84, 1, 1.12, 1][index];
  return [x, HELD + 0.0145 * thick * sin(angle), 0.0095 * thick * cos(angle)];
})), WOOD);

/* ---- Where each of them is ---- */

/** Milliseconds after the day was closed. The chain has come down, and then it's struck. */
export const STRUCK = 640;
/** The hammer is out of the picture, and nothing moves any more. */
export const GONE = 1500;
/** From white to iron, once it's shut. */
export const COLD = 10_000;
/** What isn't shut stays in the fire. */
const WAITS = 0.6;
export function heatOfLink(since: number, last: Last): number {
  if (last === "shut") return 0;
  const waits = WAITS * smooth(-200, 500, since);
  if (last === "open" || since < STRUCK) return last === "open" ? waits : 0.74 * smooth(-200, 300, since);
  const gone = (since - STRUCK) / COLD;
  // Struck, it's white for a moment where it was only yellow.
  return gone >= 1 ? 0 : 0.95 * Math.exp(-gone * 2.3) * (1 - gone ** 3);
}
/** This week's link: it needs another session, it's being shut now, or that was long ago. */
export type Last = "open" | "now" | "shut";
export type Laid = { mesh: Mesh; at: Point; turn: Turn; heat?: number; /** Of what lies on it: where, and half as long and wide as what throws a shadow there. */ under?: readonly [x: number, z: number, half: number, bend: number]; shown?: number; /** It goes into the dark at its foot. */ stands?: boolean };

// Along an anvil is across the picture, so all of it is turned a quarter: its near side faces where one stands to look at the bar.
const place = ([x, y, z]: Point): Point => [z, y, -x];
/** Tipped up by so much at its near end, and rolled about itself. */
function turned(tip: number, roll = 0): Turn {
  const [c, s, u, v] = [cos(tip), sin(tip), cos(roll), sin(roll)];
  const columns: Point[] = [[c, -s, 0], [s * u, c * u, v], [-s * v, -c * v, u]];
  return columns.flatMap((column) => [...place(column)]);
}
/** From in front, a bit from above. */
export function smithCamera({ width, height }: Stage): Camera {
  const [round, high, away] = [0.3, 0.42, 2.3];
  const target = place([0.028, 0.02, 0]);
  const from: Point = [cos(round) * cos(high), sin(high), -sin(round) * cos(high)];
  const ahead: Point = [-from[0], -from[1], -from[2]];
  const right: Point = [-sin(round), 0, -cos(round)];
  const up: Point = [right[1] * ahead[2] - right[2] * ahead[1], right[2] * ahead[0] - right[0] * ahead[2], right[0] * ahead[1] - right[1] * ahead[0]];
  return { eye: [target[0] + from[0] * away, target[1] + from[1] * away, target[2] + from[2] * away], right, up, ahead, zoom: min(height / 0.3, width / 0.56) * away, middle: { x: width / 2, y: height * 0.5 }, away };
}

/** So many weeks of it, seen from the side: iron, a thin one where a week off was spent, and this one, in the fire for as long as it's open. */
export function chain(weeks: readonly ("kept" | "let-off" | "broken" | "now")[], { width, height }: Stage): { laid: Laid[]; lamp: { at: Point; heat: number }; view: Camera } {
  shapes ??= made();
  const [away, high] = [2.3, 0.2];
  // The near end of it is the last week, a bit in from the edge so that its light has room.
  const pixels = Math.min(height / 0.155, width / (weeks.length * PITCH + 0.1));
  const middle = (weeks.length - 1) / 2;
  const view: Camera = { eye: [cos(high) * away, sin(high) * away, 0], right: [0, 0, -1], up: [-sin(high), cos(high), 0], ahead: [-cos(high), -sin(high), 0], zoom: pixels * away, middle: { x: (middle * PITCH + LINK.long / 2 + 0.004) * pixels, y: height / 2 }, away };
  const at = (index: number) => place([(index - middle) * PITCH, 0, 0]);
  const last = weeks.length - 1;
  const heat = weeks[last] === "now" ? WAITS : 0;
  const { shut, open } = shapes;
  return {
    laid: weeks.flatMap((week, index) => (week === "broken" ? [] : [{ mesh: week === "now" ? open : shut, at: at(index), turn: turned(0, index % 2 ? 0.42 : 0.42 + PI / 2), heat: index === last ? heat : 0, shown: week === "let-off" ? 0.3 : undefined }])),
    lamp: { at: at(last), heat },
    view,
  };
}

let shapes: Record<"body" | "horn" | "open" | "shut" | "head" | "handle", Mesh> | null = null;
const made = () => ({ body: body(), horn: horn(), open: link(true), shut: link(false), head: head(), handle: handle() });
/** Everything there is to see, so long after the day was closed. */
export function smithy(since: number, last: Last, camera: Camera): { laid: Laid[]; lamp: { at: Point; heat: number } } {
  shapes ??= made();
  const heat = heatOfLink(since, last);
  // It comes down like a chain does: fast, and then it's there, with a little give.
  const fall = min(1, max(0, since / 400));
  const above = last === "shut" ? 0 : 0.3 * (1 - fall * fall) + (since > 400 ? 0.012 * Math.exp((400 - since) / 70) * abs(sin((since - 400) / 38)) : 0);
  const shut = last === "shut" || (last === "now" && since >= STRUCK);
  const tip = shut ? 0.1 : 0.13;
  const [x, half] = [0.045, LINK.long / 2];
  const low = LINK.rod + sin(tip) * (half - LINK.rod) + above;
  const under = [x, 0, half - LINK.wide / 2, LINK.wide / 2 - LINK.rod] as const;
  const laid: Laid[] = [
    { mesh: shapes.body, at: place([0, 0, 0]), turn: turned(0), under: above < 0.05 ? under : undefined, stands: true },
    { mesh: shapes.horn, at: place([0, 0, 0]), turn: turned(0), stands: true },
    { mesh: shut ? shapes.shut : shapes.open, at: place([x, low, 0]), turn: turned(tip), heat },
  ];
  // Up and to the left from there, each one across the last, until it's out of the picture.
  let [at, lean, up] = [x, tip, low];
  for (let index = 1; index < 16; index++) {
    const next = min(0.86, lean + 0.2 / (1 + index * 0.35));
    at -= (PITCH / 2) * (cos(lean) + cos(next));
    up += (PITCH / 2) * (sin(lean) + sin(next));
    lean = next;
    const seen = project(camera, place([at, up, 0]));
    const shown = smooth(-34, 26, seen.y) * smooth(-camera.zoom / 11, 0, seen.x);
    if (shown <= 0) break;
    laid.push({ mesh: shapes.shut, at: place([at, up, 0]), turn: turned(lean, index % 2 ? PI / 2 : 0), shown: shown < 1 ? shown : undefined });
  }
  if (last === "now" && since < GONE) {
    // Up, down as fast as it can, off it again by itself, and away.
    const swing = since < STRUCK - 150 ? 0.62 + 0.4 * smooth(60, STRUCK - 150, since) : since < STRUCK ? 1.02 * (1 - ((since - STRUCK + 150) / 150) ** 2.2) : 0.24 * sin(min(PI, ((since - STRUCK) / 230) * PI)) + 1.1 * smooth(STRUCK + 230, GONE, since);
    const off = smooth(STRUCK + 260, GONE, since) + (1 - smooth(-60, 330, since));
    const grip: Point = [x + 0.052 + REACH + off * 0.2, LINK.rod * 2 + HELD + off * 0.36 + swing * 0.05, 0];
    const turn = turned(swing);
    const from: Point = [grip[0] - REACH * cos(swing) - HELD * sin(swing), grip[1] + REACH * sin(swing) - HELD * cos(swing), 0];
    laid.push({ mesh: shapes.head, at: place(from), turn }, { mesh: shapes.handle, at: place(from), turn });
  }
  return { laid, lamp: { at: place([x + 0.02, low, 0]), heat } };
}

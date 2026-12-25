/*
 * A ball on a plate on six legs. The plate can only tilt, and tilting it is how
 * the ball is steered. One unit is a centimetre: it's a metre and a half across.
 */
import { rad, type Point } from "../gl/matrix.js";

export const Z = { foot: 11, joints: 94, plate: 107 } as const;
export const PLATE = { r: 74, lip: 70, deep: 3, thick: 5, under: 63 } as const;
export const BALL = 7;
/** As far out as the ball can be before it touches the lip. */
export const EDGE = PLATE.lip - Math.sqrt(BALL ** 2 - (BALL - PLATE.deep) ** 2);
const FEET = { r: 90, half: 9 };
const HEADS = { r: 56, half: 11 };
/** Which way the first pair of legs stands. */
export const FROM = 10;

/** Where the legs stand and where they hold the plate: pairs, each pair splayed to its neighbours. */
const six = (r: number, half: (i: number) => number, z: number) => [0, 1, 2, 3, 4, 5].map((i): Point => {
  const at = rad(FROM + Math.floor(i / 2) * 120 + half(i));
  return [Math.cos(at) * r, Math.sin(at) * r, z];
});
export const feet = six(FEET.r, (i) => (i % 2 ? FEET.half : -FEET.half), Z.foot);
export const heads = six(HEADS.r, (i) => (i % 2 ? 60 - HEADS.half : HEADS.half - 60), Z.joints - Z.plate);

export type Stance = { x: Point; y: Point; n: Point };
/** How the plate stands for a slope each way: the shortest turn that takes straight up to where it faces. */
export function stand(sx: number, sy: number): Stance {
  const length = Math.hypot(sx, sy, 1);
  const n: Point = [-sx / length, -sy / length, 1 / length];
  const c = 1 / (1 + n[2]);
  return { x: [1 - n[0] * n[0] * c, -n[0] * n[1] * c, -n[0]], y: [-n[0] * n[1] * c, 1 - n[1] * n[1] * c, -n[1]], n };
}
/** From the plate to the room. It turns about the middle of its floor. */
export const onPlate = ({ x, y, n }: Stance, u: number, v: number, h = 0): Point => [x[0] * u + y[0] * v + n[0] * h, x[1] * u + y[1] * v + n[1] * h, x[2] * u + y[2] * v + n[2] * h + Z.plate];

/** Where each leg has to reach, and so how long it has to be. */
export const legs = (stance: Stance) => heads.map((head, i) => {
  const top = onPlate(stance, ...head);
  const foot = feet[i];
  return { foot, top, length: Math.hypot(top[0] - foot[0], top[1] - foot[1], top[2] - foot[2]) };
});
export const HOME = legs(stand(0, 0))[0].length;
/** What one leg can do: a rod can't go further in than its barrel, nor out of it. */
export const REACH = { least: 70, most: 118 };

const G = 981;
/** A ball that rolls without slipping gets five sevenths of what a sliding one would. */
const ROLL = (5 / 7) * G;
export const STEEPEST = 14;
const WISH = { spring: 13, brake: 6.2 };
/** How quick the legs are: quick, not instant. */
const LEGS = 17;

export type Rolling = ReturnType<typeof atRest>;
export const atRest = () => ({
  ball: { u: 0, v: 0, du: 0, dv: 0 },
  /** Its slope each way, and how fast that's changing. */
  tilt: { x: 0, y: 0, dx: 0, dy: 0 },
  /** How the ball has turned, as three directions of its own. */
  spin: [[1, 0, 0], [0, 1, 0], [0, 0, 1]] as [number, number, number][],
  /** How hard it last met the lip, until somebody has heard it. */
  bump: 0,
});

/** One short step: the machine asks for a slope, the legs follow, the ball rolls. */
export function step(state: Rolling, goal: readonly [number, number], dt: number, steepest = STEEPEST) {
  const { ball, tilt } = state;
  // What the ball should do to get there and stop there. A slope one way pushes it the other.
  let sx = -(WISH.spring * (goal[0] - ball.u) - WISH.brake * ball.du) / ROLL;
  let sy = -(WISH.spring * (goal[1] - ball.v) - WISH.brake * ball.dv) / ROLL;
  const [steep, most] = [Math.hypot(sx, sy), Math.tan(rad(steepest))];
  if (steep > most) [sx, sy] = [(sx * most) / steep, (sy * most) / steep];
  tilt.dx += (LEGS * LEGS * (sx - tilt.x) - 2 * LEGS * tilt.dx) * dt;
  tilt.dy += (LEGS * LEGS * (sy - tilt.y) - 2 * LEGS * tilt.dy) * dt;
  tilt.x += tilt.dx * dt;
  tilt.y += tilt.dy * dt;
  ball.du += (-ROLL * tilt.x - 0.12 * ball.du) * dt;
  ball.dv += (-ROLL * tilt.y - 0.12 * ball.dv) * dt;
  const [du, dv] = [ball.du * dt, ball.dv * dt];
  ball.u += du;
  ball.v += dv;
  const out = Math.hypot(ball.u, ball.v);
  if (out > EDGE) {
    const [nx, ny] = [ball.u / out, ball.v / out];
    const speed = ball.du * nx + ball.dv * ny;
    [ball.u, ball.v] = [nx * EDGE, ny * EDGE];
    if (speed > 0) {
      ball.du -= nx * speed * 1.45;
      ball.dv -= ny * speed * 1.45;
      state.bump = Math.max(state.bump, speed);
    }
  }
  roll(state.spin, du, dv);
}
/** Turns the ball about the line across its way, by as much as it rolled. */
function roll(axes: [number, number, number][], du: number, dv: number) {
  const far = Math.hypot(du, dv);
  if (far < 1e-7) return;
  const [kx, ky, c, s] = [-dv / far, du / far, Math.cos(far / BALL), Math.sin(far / BALL)];
  for (const p of axes) {
    const along = (kx * p[0] + ky * p[1]) * (1 - c);
    const [x, y, z] = [p[0] * c + ky * p[2] * s + kx * along, p[1] * c - kx * p[2] * s + ky * along, p[2] * c + (kx * p[1] - ky * p[0]) * s];
    const length = Math.hypot(x, y, z);
    [p[0], p[1], p[2]] = [x / length, y / length, z / length];
  }
}
export const settled = ({ ball, tilt }: Rolling, goal: readonly [number, number]) => Math.hypot(goal[0] - ball.u, goal[1] - ball.v) < 0.03 && Math.hypot(ball.du, ball.dv) < 0.05 && Math.hypot(tilt.x, tilt.y) < 1e-4;

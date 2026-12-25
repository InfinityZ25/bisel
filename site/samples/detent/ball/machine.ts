/* The plate, to be pointed at: the ball goes there, or round a path of its own. */
import { along, move, pose, times, type Matrix, type Point } from "../gl/matrix.js";
import type { Spot } from "../gl/shape.js";
import type { Hand, Machine } from "../machine.js";
import { BOX, TRAIL, buildBall, ends, reach } from "./build.js";
import { BALL, EDGE, HOME, PLATE, STEEPEST, Z, atRest, legs, settled, stand, step } from "./plate.js";

const STEP = 1 / 480;
const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** How far behind one another the places of its trail are, in centimetres. */
const APART = 1.5;
export type Path = "hand" | "circle" | "eight";
export type BallKnobs = { path: Path; steepest: number };

export function makeBall(calls: { onPath: (path: Path) => void; onBump: (speed: number) => void }): Machine & { set: (knobs: Partial<BallKnobs>) => void; knock: () => void } {
  const { moving, things } = buildBall();
  const state = atRest();
  const goal: [number, number] = [0, 0];
  const knobs: BallKnobs = { path: "eight", steepest: STEEPEST };
  let clock = 0;
  let owed = 0;
  let knocked = false;
  let turn = 0.7;
  let trail: Spot[] = [];
  let all = legs(stand(0, 0));
  let held = false;

  const put = () => {
    const stance = stand(state.tilt.x, state.tilt.y);
    const plate = pose(stance.x, stance.y, stance.n, [0, 0, Z.plate]);
    all = legs(stance);
    all.forEach(({ foot, top, length }, i) => {
      const { lower, upper, slide } = moving.legs[i];
      const up = along(foot, top, length);
      const head: Matrix = [...up.slice(0, 12), ...top, 1];
      for (const thing of lower) thing.place = up;
      for (const thing of upper) thing.place = head;
      const angle = Math.atan2(foot[1], foot[0]);
      const r = BOX.slide + within((length - HOME) * 0.5, -5.4, 5.4);
      slide.place = move(Math.cos(angle) * r, Math.sin(angle) * r);
    });
    for (const thing of moving.plate) thing.place = plate;
    moving.aim.place = times(plate, move(goal[0], goal[1]));
    moving.aim.away = knobs.path !== "hand";
    const { u, v } = state.ball;
    const turned = times(plate, pose(...(state.spin as unknown as [Point, Point, Point]), [u, v, BALL]));
    for (const thing of moving.ball) thing.place = turned;
    moving.trail.write(trail.length > 1 ? trail : [[u, v], [u, v]]);
  };
  put();
  const aim = (u: number, v: number) => {
    const by = Math.min(1, (EDGE - 5) / Math.max(1e-6, Math.hypot(u, v)));
    [goal[0], goal[1]] = [u * by, v * by];
  };
  const spot = (hand: Hand) => hand(Z.plate);
  const over = (hand: Hand, reach = 1) => Math.hypot(...spot(hand)) < PLATE.r * reach;
  const mine = () => {
    if (knobs.path === "hand") return;
    knobs.path = "hand";
    calls.onPath("hand");
  };
  const steep = () => (Math.atan(Math.hypot(state.tilt.x, state.tilt.y)) * 180) / Math.PI;
  const off = () => Math.hypot(goal[0] - state.ball.u, goal[1] - state.ball.v);

  return {
    things,
    reach,
    ends: () => ends,
    middle: () => [0, 0, 50],
    view: { around: 48, above: 30 },
    set(next) {
      if (next.path === "hand" && knobs.path !== "hand") aim(state.ball.u, state.ball.v);
      if (next.path && next.path !== "hand" && knobs.path !== next.path) clock = 0;
      Object.assign(knobs, next);
    },
    knock() {
      turn += 2.4;
      state.ball.du += Math.cos(turn) * 200;
      state.ball.dv += Math.sin(turn) * 200;
      knocked = true;
    },
    renews: () => [moving.trail],
    tick(seconds, calm) {
      const walks = knobs.path !== "hand";
      if (walks) {
        clock += seconds;
        const [t, eases] = [clock * 1.15, Math.min(1, clock / 1.5)];
        [goal[0], goal[1]] = knobs.path === "eight" ? [46 * Math.sin(t), 30 * Math.sin(2 * t)] : [44 * Math.cos(t * 1.15) * eases, 44 * Math.sin(t * 1.15) * eases];
      }
      if (calm && !walks && !knocked) {
        Object.assign(state.ball, { u: goal[0], v: goal[1], du: 0, dv: 0 });
        Object.assign(state.tilt, { x: 0, y: 0, dx: 0, dy: 0 });
        trail = [];
        put();
        return false;
      }
      // It thinks 480 times a second, whatever the screen does.
      for (owed += seconds; owed >= STEP; owed -= STEP) step(state, goal, STEP, knobs.steepest);
      if (state.bump > 30) calls.onBump(state.bump);
      state.bump = 0;
      const { u, v } = state.ball;
      const [first] = trail;
      if (!first) trail = [[u, v]];
      else if (Math.hypot(u - first[0], v - first[1]) > APART) trail = [[u, v], ...trail.slice(0, TRAIL - 1)];
      const quiet = !walks && settled(state, goal);
      if (Math.hypot(state.ball.du, state.ball.dv) < 6 && trail.length > 1) trail = trail.slice(0, Math.max(1, trail.length - 2));
      if (quiet) knocked = false;
      put();
      return !quiet || trail.length > 1;
    },
    over: (hand) => over(hand),
    hover(hand) {
      if (knobs.path !== "hand" || held || !over(hand)) return false;
      aim(...spot(hand));
      return true;
    },
    take(hand, touch) {
      if (!over(hand, touch ? 1.1 : 1)) return false;
      held = true;
      mine();
      aim(...spot(hand));
      return true;
    },
    drag: (hand) => aim(...spot(hand)),
    drop() {
      held = false;
    },
    key(key, far, around) {
      const by = far ? 24 : 10;
      const go = { ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowDown: [0, 1], ArrowUp: [0, -1] }[key];
      if (!go && key !== "Home") return false;
      if (knobs.path !== "hand") aim(state.ball.u, state.ball.v);
      mine();
      if (!go) aim(0, 0);
      else {
        // The arrows go the way the page does, and not the way the plate's own directions run.
        const [s, c] = [Math.sin(around), Math.cos(around)];
        aim(goal[0] + (go[0] * s + go[1] * c) * by, goal[1] + (go[1] * s - go[0] * c) * by);
      }
      return true;
    },
    read: () => {
      const lengths = all.map(({ length }) => length);
      return { tilt: `${steep().toFixed(1)}°`, off: `${off().toFixed(0)} cm`, legs: `${Math.min(...lengths).toFixed(0)}–${Math.max(...lengths).toFixed(0)}` };
    },
    say(around) {
      if (knobs.path !== "hand") return knobs.path === "circle" ? "The ball goes round in a circle" : "The ball goes round in an eight";
      const far = Math.round(Math.hypot(...goal));
      if (!far) return "The ball goes to the middle";
      const [x, y] = [goal[0] * Math.sin(around) - goal[1] * Math.cos(around), goal[0] * Math.cos(around) + goal[1] * Math.sin(around)];
      return `The ball goes ${far} centimetres ${Math.abs(x) > Math.abs(y) ? (x > 0 ? "right of" : "left of") : y > 0 ? "this side of" : "beyond"} the middle`;
    },
  };
}

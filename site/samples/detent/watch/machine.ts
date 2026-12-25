/* The watch, to be stopped, turned by hand, slowed down and wound. */
import { rad, spin } from "../gl/matrix.js";
import type { Hand, Machine } from "../machine.js";
import { AT, GEARED, HOME, MESH, RIM, Z, buildWatch, coil, ends, reach } from "./build.js";
import { BEATS, SLOWED, start, step } from "./run.js";

const STEP = 1 / 480;
const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export type WatchKnobs = { /** How many times slower than a real one it goes. */ slowed: number; /** How far it's wound, from 0 to 1. */ wound: number; held: boolean };
export function makeWatch(calls: { onTick: () => void; onHeld: (held: boolean) => void }): Machine & { set: (knobs: Partial<WatchKnobs>) => void } {
  const { moving, things } = buildWatch();
  const state = start();
  const knobs: WatchKnobs = { slowed: SLOWED, wound: 1, held: false };
  /** Where a hand wants the balance. */
  let hand: number | null = null;
  let grip: { last: number } | null = null;
  let owed = 0;
  let heard = state.ticks;

  const put = () => {
    const [wheel, slow] = [-rad(state.wheel), rad(state.wheel) / GEARED];
    for (const thing of moving.wheel) thing.place = spin(Math.PI + wheel, ...AT.wheel);
    for (const thing of moving.pinion) thing.place = spin(MESH.pinion + wheel, ...AT.wheel);
    for (const thing of moving.drive) thing.place = spin(MESH.drive + slow, ...AT.drive);
    for (const thing of moving.hand) thing.place = spin(HOME + slow, ...AT.drive);
    for (const thing of moving.fork) thing.place = spin(Math.PI + rad(state.beta), ...AT.fork);
    for (const thing of moving.balance) thing.place = spin(rad(state.phi), ...AT.balance);
    moving.spring[0].way.bend = coil(state.phi);
  };
  put();
  const angleOf = (at: Hand) => {
    const [x, y] = at(Z.rim[1]);
    return (Math.atan2(y - AT.balance[1], x - AT.balance[0]) * 180) / Math.PI;
  };
  const over = (at: Hand, reach = 1.12) => {
    const [x, y] = at(Z.rim[1]);
    return Math.hypot(x - AT.balance[0], y - AT.balance[1]) < RIM.out * reach;
  };
  const letGo = () => {
    hand = null;
    state.speed = 0;
  };
  const turnTo = (to: number) => {
    hand = within(to, -300, 300);
  };

  return {
    things,
    reach,
    ends: () => ends,
    middle: () => [18, 3, 26],
    view: { around: 40, above: 33 },
    set(next) {
      const { held } = knobs;
      Object.assign(knobs, next);
      state.wound = knobs.wound;
      if (knobs.held === held || grip) return;
      if (knobs.held) hand = state.phi;
      else letGo();
    },
    tick(seconds, calm) {
      if (calm && hand === null) hand = state.phi;
      // Sped up it takes longer steps to keep up, but none that a tooth could be missed in.
      owed += seconds * Math.max(1, SLOWED / knobs.slowed) * (hand === null ? Math.min(1, SLOWED / knobs.slowed) : 1);
      for (; owed >= STEP; owed -= STEP) {
        // A hand is quick, but it has to pass every place on the way.
        const most = calm ? 6 : 2.4;
        step(state, STEP, hand === null ? null : state.phi + within((hand - state.phi) * 0.2, -most, most));
      }
      if (state.ticks !== heard) {
        heard = state.ticks;
        calls.onTick();
      }
      put();
      return hand === null || Math.abs(hand - state.phi) > 0.01 || state.held < 0;
    },
    over: (at) => over(at),
    take(at, touch) {
      if (!over(at, touch ? 1.2 : 1.12)) return false;
      grip = { last: angleOf(at) };
      hand = state.phi;
      return true;
    },
    drag(at) {
      if (!grip) return;
      const next = angleOf(at);
      const by = ((next - grip.last + 540) % 360) - 180;
      grip.last = next;
      turnTo((hand ?? state.phi) + by);
    },
    drop() {
      grip = null;
      if (!knobs.held) letGo();
    },
    key(key, far) {
      const by = far ? 30 : 5;
      const go = { ArrowRight: by, ArrowUp: by, ArrowLeft: -by, ArrowDown: -by }[key];
      if (!go && key !== "Home") return false;
      if (!knobs.held) {
        knobs.held = true;
        calls.onHeld(true);
      }
      turnTo(key === "Home" ? 0 : (hand ?? state.phi) + go!);
      return true;
    },
    read: () => ({
      ticks: String(state.ticks),
      time: `${(state.ticks / BEATS).toFixed(1)} s`,
      swing: hand === null ? `${state.top.toFixed(0)}°` : `${state.phi < 0 ? "−" : ""}${Math.abs(state.phi).toFixed(0)}°`,
      phase: { locked: "Held by a stone", unlocking: "Being let go", impulse: "Giving a push", drop: "Falling to the next stone" }[state.phase],
    }),
    say: () => (hand === null ? `Swinging ${state.top.toFixed(0)} degrees each way` : `Held at ${Math.round(state.phi)} degrees`),
  };
}

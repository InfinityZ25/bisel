/* How the watch goes. Nothing here says where a part should be: the spring pulls, the shapes are in each other's way, and the rest follows. */
import { TURN, rad } from "../gl/matrix.js";
import { table } from "./table.js";
import { FORK, PIN, PITCH, STEPS, SWING, type Table } from "./works.js";

/** Ticks in a second of the watch's own time: it swings three times. */
export const BEATS = 6;
/** Its own seconds are this many times shorter than the ones it's worked out in, where a swing takes six. */
export const SLOWED = 18;
const PACE = TURN / 6;
const DRAG = 0.04;
/** How hard the wheel pushes, fully wound: as much as keeps the balance at about 150 degrees. */
const PUSH = 335;
const SNAP = 6000;

export type Going = {
  /** Where the balance is, in degrees from rest, and how fast it goes. */
  phi: number;
  speed: number;
  /** How far the escape wheel has gone, in degrees. */
  wheel: number;
  spin: number;
  ticks: number;
  /** Where the fork is, and which stone holds the wheel: -1 is neither. */
  beta: number;
  held: number;
  /** How far this swing has gone, and how far the last one went. */
  far: number;
  top: number;
  /** How much of the mainspring's pull is left, from 0 to 1. */
  wound: number;
  phase: "locked" | "unlocking" | "impulse" | "drop";
};

/** Where the fork is for a place of the balance: carried by the pin while that's in it, and against its stop otherwise. */
export function forkAt(phi: number) {
  if (Math.abs(phi) >= 26) return -Math.sign(phi) * SWING;
  const beta = (-Math.atan2(PIN * Math.sin(rad(phi)), FORK - PIN * Math.cos(rad(phi))) * 180) / Math.PI;
  return Math.max(-SWING, Math.min(SWING, beta));
}

const read = (list: Table[number], beta: number) => {
  const at = Math.max(0, Math.min(STEPS, ((beta + SWING) / (2 * SWING)) * STEPS));
  const i = Math.min(STEPS - 1, Math.floor(at));
  const [a, b] = [list[i], list[i + 1]];
  if (!a || !b) return at - i < 0.5 ? a : b;
  return [a[0] + (b[0] - a[0]) * (at - i), a[1] + (b[1] - a[1]) * (at - i)];
};

/** How far the wheel can go with the fork where it is, and which stone stops it. */
export function stopOf(beta: number, wheel: number) {
  let stop = { at: Infinity, stone: -1 };
  for (const stone of [0, 1]) {
    const range = read(table[stone], beta);
    if (!range) continue;
    const [from, to] = range;
    let turn = Math.floor((wheel - from) / PITCH);
    // Inside the range it's pushed back to where it touches; past it, the next tooth is what counts.
    if (wheel - (from + turn * PITCH) > (to - from) * 0.6) turn++;
    const at = from + turn * PITCH;
    if (at < stop.at) stop = { at, stone };
  }
  return stop;
}

/** Drawn back and about to be let go, with a tooth at rest on the second stone. */
export const start = (): Going => ({ phi: 150, speed: 0, wheel: 12.37, spin: 0, ticks: 1, beta: -SWING, held: 1, far: 150, top: 150, wound: 1, phase: "locked" });

/** One short step of the whole thing. With `hand`, somebody has hold of the balance and it goes there. */
export function step(state: Going, dt: number, hand: number | null = null) {
  const before = state.phi;
  if (hand !== null) {
    state.speed = (hand - state.phi) / dt;
    state.phi = hand;
  } else {
    // The hairspring pulls it home, and the air and the pivots hold it back a little.
    let pull = -PACE * PACE * state.phi - 2 * DRAG * PACE * state.speed;
    if (Math.abs(state.phi) < 26 && state.held >= 0) {
      // What the wheel gives: as far as it gets on for each degree the balance does.
      const h = 0.2;
      const a = stopOf(forkAt(state.phi - h), state.wheel);
      const b = stopOf(forkAt(state.phi + h), state.wheel);
      if (a.stone === state.held && b.stone === state.held && Math.abs(b.at - a.at) < 3) pull += (PUSH * state.wound * (b.at - a.at)) / (2 * h);
    }
    state.speed += pull * dt;
    state.phi += state.speed * dt;
  }
  if (Math.sign(before) !== Math.sign(state.phi)) state.far = 0;
  state.far = Math.max(state.far, Math.abs(state.phi));
  if (Math.abs(state.phi) < state.far - 0.01) state.top = state.far;
  const beta = forkAt(state.phi);
  state.beta = beta;
  const was = state.wheel;
  const stop = stopOf(beta, was);
  state.spin = Math.min(420, state.spin + SNAP * dt);
  let next = was + state.spin * dt;
  if (next >= stop.at) {
    next = stop.at;
    state.spin = Math.max(0, (next - was) / dt);
    state.held = stop.stone;
  } else state.held = -1;
  state.wheel = next;
  // Every half tooth is a tick, counted once the next tooth has landed.
  state.ticks = Math.floor((next + 0.7) / (PITCH / 2));
  const locked = Math.abs(beta) >= SWING - 1.95;
  state.phase = state.held < 0 ? "drop" : Math.abs(beta) >= SWING - 1e-6 ? "locked" : locked ? "unlocking" : "impulse";
}

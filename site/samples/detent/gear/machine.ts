/* The gear, to be turned by hand or by a motor, and taken apart. */
import { spin, type Matrix } from "../gl/matrix.js";
import type { Reach, Thing } from "../gl/view.js";
import type { Hand, Machine } from "../machine.js";
import { APART, HALF, R, Z, buildGear, endsOf } from "./build.js";
import { GEAR, HOME, meshing, outputOf } from "./teeth.js";

const TURN = Math.PI * 2;
const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
/** Turns of the crank a second, when the motor has it. */
const MOTOR = 0.22;
/** So far round, and it says so: a twelfth of a turn. */
const NOTCH = TURN / 12;
/** The top comes off first and goes back last, or it would have to pass through what's under it. */
const parts = ["cup", "bearing", "cam"] as const;
const starts = { cam: 0, bearing: 0.14, cup: 0.28 };

export type GearKnobs = { motor: boolean; /** Each part's way off, from 0 to 1. */ apart: number };
export function makeGear(calls: { onNotch: () => void; onHand: () => void }): Machine & { set: (knobs: Partial<GearKnobs>) => void } {
  const { moving, things } = buildGear();
  const reach: Reach = { x: 0, y: 0, r: HALF * 1.36, low: -17, high: Z.knob };
  const knobs: GearKnobs = { motor: false, apart: 0 };
  /** Where the crank is, where it should be, and what turns it when nobody does. */
  const crank = { at: 0, speed: 0, to: 0 };
  let pace = 0;
  let apart = 0;
  let grip: { last: number } | null = null;
  let heard = 0;
  let ends = endsOf(Z.knob);

  const lift = (name: keyof typeof APART) => {
    const share = within((apart - starts[name]) / 0.72, 0, 1);
    return APART[name] * share * share * (3 - 2 * share);
  };
  const raised = (angle: number, z: number): Matrix => spin(angle, 0, 0, z);
  const put = () => {
    const [cup, bearing, cam] = parts.map(lift);
    const [input, output] = [crank.at, outputOf(crank.at)];
    // With no cam in it the metal springs back: the bearing and the cup are round again.
    const eased = within((cam - bearing - 3) / 8, 0, 1);
    const much = GEAR.push * (1 - eased * eased * (3 - 2 * eased));
    const wave = HOME + input;
    const on = (list: Thing[], place: Matrix) => list.forEach((thing) => {
      thing.place = place;
      if (thing.way) [thing.way.bend[0], thing.way.bend[1]] = [much, wave];
    });
    on(moving.foot, raised(HOME + output, 0));
    on(moving.cup, raised(HOME + output, cup));
    on(moving.bearing, raised(0, bearing));
    // Balls go round at a little under half the speed of what turns them, as in any bearing that stands still outside.
    on(moving.balls, raised(0, bearing + Z.bearing[1] - 1.4));
    moving.balls[0].way.more![0] = HOME + (input * (R.balls - R.ball)) / (2 * R.balls);
    on(moving.cam, raised(HOME + input, cam));
    if (reach.high !== Z.knob + cam) {
      reach.high = Z.knob + cam;
      ends = endsOf(reach.high);
    }
    return much;
  };
  let much = put();
  const angleOf = (hand: Hand) => {
    const [x, y] = hand(Z.knob - 6);
    return Math.atan2(y, x);
  };
  const over = (hand: Hand, touch = false) => {
    if (apart > 0.02) return false;
    const angle = HOME + crank.at;
    const [x, y] = hand(Z.knob - 7);
    if (Math.hypot(x - Math.cos(angle) * R.arm, y - Math.sin(angle) * R.arm) < (touch ? 26 : 12)) return true;
    return Math.hypot(...hand(Z.ring)) < R.ring;
  };
  /** Somebody has it now, wherever the motor had got to. */
  const taken = () => {
    if (!knobs.motor && !pace) return;
    knobs.motor = false;
    pace = 0;
    crank.to = crank.at;
    calls.onHand();
  };
  const turns = () => crank.at / TURN;
  const back = () => (-outputOf(crank.at) * 360) / TURN;

  return {
    things,
    reach,
    ends: () => ends,
    middle: () => [0, 0, 24 + (reach.high - Z.knob) * 0.42],
    view: { around: 40, above: 36 },
    set(next) {
      if (next.motor === false && knobs.motor) crank.to = crank.at;
      Object.assign(knobs, next);
      if (next.apart) crank.to = crank.at;
    },
    tick(seconds, calm) {
      const wanted = knobs.motor && knobs.apart < 0.01 && apart < 0.01 ? MOTOR * TURN : 0;
      pace = calm && !wanted ? 0 : pace + (wanted - pace) * (1 - Math.exp(-seconds / 0.35));
      if (Math.abs(pace) < 0.004 && !wanted) pace = 0;
      if (pace) {
        crank.at += pace * seconds;
        [crank.to, crank.speed] = [crank.at, 0];
      } else if (calm) [crank.at, crank.speed] = [crank.to, 0];
      else for (let i = 0; i < 4; i++) {
        crank.speed += ((crank.to - crank.at) * 900 - crank.speed * 58) * (seconds / 4);
        crank.at += (crank.speed * seconds) / 4;
      }
      const still = !pace && Math.abs(crank.to - crank.at) < 1e-4 && Math.abs(crank.speed) < 1e-3;
      if (still) [crank.at, crank.speed] = [crank.to, 0];
      const far = knobs.apart - apart;
      apart = calm || Math.abs(far) < 6e-4 ? knobs.apart : apart + far * (1 - Math.exp(-seconds / 0.2));
      if (!knobs.motor && !pace && Math.abs(crank.at - heard) > NOTCH) {
        heard = Math.round(crank.at / NOTCH) * NOTCH;
        calls.onNotch();
      } else if (pace) heard = crank.at;
      much = put();
      return !still || wanted > 0 || apart !== knobs.apart;
    },
    over: (hand) => over(hand),
    take(hand, touch) {
      if (!over(hand, touch)) return false;
      taken();
      grip = { last: angleOf(hand) };
      return true;
    },
    drag(hand) {
      if (!grip) return;
      const next = angleOf(hand);
      crank.to += ((next - grip.last + Math.PI * 3) % TURN) - Math.PI;
      grip.last = next;
    },
    drop() {
      grip = null;
    },
    key(key, far) {
      const by = far ? TURN : TURN / 12;
      const go = { ArrowRight: by, ArrowUp: by, ArrowLeft: -by, ArrowDown: -by }[key];
      if (!go && key !== "Home") return false;
      if (knobs.apart > 0) return true;
      taken();
      crank.to = go ? crank.to + go : 0;
      return true;
    },
    read: () => ({ turns: Math.abs(turns()).toFixed(2), back: `${Math.abs(back()).toFixed(1)}°`, mesh: `${meshing(much)} of ${GEAR.cup}` }),
    say: () => (knobs.apart > 0.5 ? "Taken apart: the cam on top, then the bearing, then the cup, over the ring" : `Crank at ${(crank.to / TURN).toFixed(2)} turns, the hand ${Math.abs((outputOf(crank.to) * 360) / TURN).toFixed(1)} degrees the other way`),
  };
}

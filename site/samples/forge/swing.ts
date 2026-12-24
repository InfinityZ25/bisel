/*
 * How the iron moves: plates that are held, thrown, slid home and pulled off,
 * and a bar that gives when something hits it. It knows metres and seconds and
 * nothing of a page, so it can be played through in a test.
 */
import { SLEEVE, plateOf } from "./iron.js";
import type { Cast, Turn } from "./metal.js";
import type { Point } from "./pose.js";

const { abs, cos, exp, hypot, max, min, sin, PI } = Math;

/** A thing on a spring that's knocked and comes to rest at 0. */
class Give {
  value = 0;
  speed = 0;
  step(time: number, response: number, damping: number) {
    const stiff = ((2 * PI) / response) ** 2;
    const rub = (4 * PI * damping) / response;
    this.speed += (-stiff * this.value - rub * this.speed) * time;
    this.value += this.speed * time;
  }
  still(small: number) {
    if (abs(this.value) > small || abs(this.speed) > small * 30) return false;
    this.value = this.speed = 0;
    return true;
  }
}

type Way =
  /** Where it belongs, or sliding there. */
  | { is: "on" }
  /** In a hand, which has it at a place. */
  | { is: "held" }
  /** Through the air to the end of the bar. */
  | { is: "thrown"; time: number; long: number; from: Point; speed: Point; face: number }
  /** Nobody caught it. */
  | { is: "gone"; time: number };
export type Piece = {
  id: number;
  kg: number;
  /** The middle of it. */
  at: Point;
  /** From facing whoever looks at it, 0, to standing square on the bar, 1. */
  square: number;
  roll: number;
  spin: number;
  speed: Point;
  way: Way;
  shown: number;
  /** How far it is from its place on the bar, and how fast that's closing. */
  out: number;
  slides: number;
  landed: boolean;
  /** Seconds until it sets off, and since it was picked up. */
  wait: number;
  age: number;
  /** When it came out of the fire, in milliseconds, if it did. It takes that with it wherever it goes. */
  lit: number | null;
};

const mix = (from: number, to: number, share: number) => from + (to - from) * share;
const blend = (a: Point, b: Point, share: number): Point => [mix(a[0], b[0], share), mix(a[1], b[1], share), mix(a[2], b[2], share)];
/** Somewhere just off the end of the bar, in line with it. */
const MOUTH: Point = [SLEEVE + 0.1, 0, 0];
/** How far its middle is from the collar when so many others are inside it. */
export const placeOn = (inside: readonly number[], kg: number) => inside.reduce((sum, each) => sum + plateOf(each).thick + 0.0008, 0) + plateOf(kg).thick / 2;
/** No plate hangs quite straight. */
const hangs = (id: number) => (((id * 0.618) % 1) - 0.5) * 0.44;

/** Its three axes, for something that faces a way and is turned about it. */
export function facing(way: Point, roll: number): Turn {
  const long = hypot(...way) || 1;
  const [x, y, z] = [way[0] / long, way[1] / long, way[2] / long];
  // Upright, as far as something that leans can be.
  const flat = hypot(x, z) || 1;
  const up: Point = [(-y * x) / flat, flat, (-y * z) / flat];
  const side: Point = [y * up[2] - z * up[1], z * up[0] - x * up[2], x * up[1] - y * up[0]];
  const [s, c] = [sin(roll), cos(roll)];
  return [x, y, z, ...[0, 1, 2].map((axis) => up[axis] * c + side[axis] * s), ...[0, 1, 2].map((axis) => side[axis] * c - up[axis] * s)];
}

export type Swing = ReturnType<typeof makeSwing>;
export type Heard = {
  /** A plate has met what's inside it: how heavy, how hard from 0 to 1. */
  onLand?: (kg: number, hard: number) => void;
  /** One has left the bar. */
  onOff?: (kg: number) => void;
  /** What's really on it now, as far as anyone can see. */
  onWeight?: (stack: number[]) => void;
};

export function makeSwing({ onLand, onOff, onWeight }: Heard = {}) {
  let count = 0;
  let pieces: Piece[] = [];
  /** Which way whoever's looking is. */
  let eye: Point = [0.8, 0.15, -0.6];
  const lift = new Give();
  const lean = new Give();
  let raise = 0;

  const loaded = () => pieces.filter((piece) => piece.way.is === "on" || piece.way.is === "thrown");
  const mass = () => loaded().reduce((sum, { kg }) => sum + kg, 10);
  const home = (piece: Piece) => {
    const all = loaded();
    return placeOn(all.slice(0, all.indexOf(piece)).map(({ kg }) => kg), piece.kg);
  };
  const tell = () => onWeight?.(loaded().filter((piece) => piece.landed).map(({ kg }) => kg));
  const add = (kg: number, piece: Partial<Piece> = {}): Piece => {
    const id = ++count;
    const made: Piece = { id, kg, at: [0, 0, 0], square: 1, roll: hangs(id), spin: 0, speed: [0, 0, 0], way: { is: "on" }, shown: 1, out: 0, slides: 0, landed: true, wait: 0, age: 0, lit: null, ...piece };
    pieces.push(made);
    return made;
  };

  const throwIt = (piece: Piece, hard = 0.5) => {
    const { at, speed, square } = piece;
    const far = hypot(at[0] - MOUTH[0], at[1] - MOUTH[1], at[2] - MOUTH[2]);
    // Thrown harder, it's there sooner. Never so soon that nobody sees it go.
    piece.way = { is: "thrown", time: 0, long: max(0.13, min(0.34, far / (1.1 + 3.2 * hard))), from: at, speed, face: square };
    piece.landed = false;
    piece.spin = (hard + 0.3) * 3 * (piece.id % 2 ? 1 : -1);
    piece.slides = 1.4 + 2.6 * hard;
  };

  return {
    get pieces() { return pieces; },
    look(from: Point) { eye = from; },
    /** Something's in the air, or in a hand. */
    get up() { return pieces.some(({ way, wait }) => way.is !== "on" && wait <= 0); },
    /** How far out the plates come, from the collar. */
    get outer() { return loaded().reduce((sum, { kg }) => sum + plateOf(kg).thick + 0.0008, 0); },
    /** What's on the bar or on its way there. */
    stack: () => loaded().map(({ kg }) => kg),

    /**
     * Makes the bar what it should be. From the outside in come off the ones
     * that shouldn't be there, and then the others go on, one after another.
     */
    match(stack: readonly number[], { instant = false, from }: { instant?: boolean; /** Where a new one comes from. */ from?: (kg: number) => Point } = {}) {
      const now = loaded();
      if (instant) {
        if (now.length === stack.length && now.every(({ kg, landed }, index) => landed && kg === stack[index])) return;
        // The ones that stay keep the way they hang.
        const kept: Piece[] = [];
        stack.forEach((kg, index) => {
          const same = now[index]?.kg === kg ? now[index] : null;
          kept.push(same ? { ...same, way: { is: "on" }, out: 0, slides: 0, square: 1, landed: true, wait: 0, shown: 1 } : add(kg));
        });
        pieces = [...kept, ...pieces.filter(({ way }) => way.is === "held")];
        return tell();
      }
      // One taken from among the others leaves a gap, and they close up.
      const keep = new Set<Piece>();
      let at = 0;
      for (const piece of now) if (at < stack.length && piece.kg === stack[at]) {
        keep.add(piece);
        at++;
      }
      let wait = 0;
      for (const piece of [...now].reverse()) {
        if (keep.has(piece)) continue;
        const x = home(piece) + piece.out;
        piece.at = [x, 0, 0];
        piece.wait = wait;
        piece.way = { is: "gone", time: 0 };
        piece.speed = [1.9, 0.1, 0];
        piece.landed = false;
        wait += 0.09;
      }
      for (const kg of stack.slice(at)) {
        const piece = add(kg, { at: from?.(kg) ?? [0.3, -0.5, -0.3], square: 0, landed: false, wait, shown: 0 });
        piece.speed = [0, 1.4, 0];
        throwIt(piece, 0.45);
        wait += 0.13;
      }
      tell();
    },

    /** Picks one up, from the rack. */
    pick(kg: number, at: Point): Piece {
      return add(kg, { at, square: 0, way: { is: "held" }, landed: false, roll: 0 });
    },
    /** Takes hold of the outermost one on the bar. */
    grab(): Piece | null {
      const piece = loaded().at(-1);
      return piece?.landed ? piece : null;
    },
    /** Along the bar, with a hand on it. */
    pull(piece: Piece, out: number) {
      const before = piece.out;
      piece.out = out;
      piece.slides = 0;
      // Iron doesn't slide without a word: the bar feels it.
      lean.speed += (out - before) * -0.25;
    },
    /** It has come off the end, into the hand. */
    free(piece: Piece) {
      piece.at = [home(piece) + piece.out, 0, 0];
      piece.way = { is: "held" };
      piece.landed = false;
      piece.out = 0;
      onOff?.(piece.kg);
      tell();
    },
    carry(piece: Piece, at: Point, time: number) {
      piece.age += time;
      if (time > 0) piece.speed = blend(piece.speed, [(at[0] - piece.at[0]) / time, (at[1] - piece.at[1]) / time, (at[2] - piece.at[2]) / time], 0.4);
      piece.at = at;
      // Near the bar it turns to go on.
      const near = max(0, min(1, 1.15 - hypot(at[1], at[2], max(0, abs(at[0] - 0.4) - 0.1)) / 0.42));
      piece.square = mix(piece.square, near * 0.85, 0.25);
      piece.roll = mix(piece.roll, max(-0.5, min(0.5, piece.speed[2] * -0.16)), 0.2);
    },
    /** Lets go of it towards the bar. */
    toss(piece: Piece, hard: number) {
      throwIt(piece, hard);
    },
    /** Lets go of it, and that's all. */
    drop(piece: Piece) {
      piece.way = { is: "gone", time: 0 };
      piece.speed = [piece.speed[0] * 0.4, min(0.4, piece.speed[1] * 0.4), piece.speed[2] * 0.4];
    },
    /** All that's on it goes into the fire, at a moment. */
    light(at: number | null) {
      for (const piece of pieces) piece.lit = at;
    },
    /** It jumps in its hooks: time's up. */
    jump() {
      lift.speed += 0.5;
      lean.speed -= 0.1;
    },
    /** Up, and down again. */
    rep() {
      raise = min(1.5, raise + 1);
      lift.speed += 0.62;
    },

    /** Goes on by so many seconds. Says whether there's anything still moving. */
    step(time: number): boolean {
      let busy = false;
      const heavy = min(1, mass() / 140);
      for (let left = min(time, 0.1); left > 0; left -= 1 / 240) {
        const part = min(left, 1 / 240);
        lift.step(part, 0.2 + 0.1 * heavy, raise > 0 ? 0.62 : 0.3);
        lean.step(part, 0.17 + 0.08 * heavy, 0.24);
        raise = max(0, raise - part * 2.2);
        for (const piece of pieces) {
          if (piece.wait > 0) {
            piece.wait -= part;
            busy = true;
            continue;
          }
          const { way } = piece;
          if (way.is === "thrown") {
            busy = true;
            piece.shown = min(1, piece.shown + part * 9);
            way.time += part;
            const share = min(1, way.time / way.long);
            // It leaves the way it was going and arrives along the bar.
            const [a, b] = [way.from.map((each, axis) => each + (way.speed[axis] * way.long) / 3), [MOUTH[0] + 0.12, 0.02, 0]];
            const u = 1 - share;
            piece.at = [0, 1, 2].map((axis) => u ** 3 * way.from[axis] + 3 * u * u * share * a[axis] + 3 * u * share * share * b[axis] + share ** 3 * MOUTH[axis]) as unknown as Point;
            piece.square = way.face + (1 - way.face) * share * share * (3 - 2 * share);
            piece.roll += piece.spin * part;
            if (share === 1) {
              piece.way = { is: "on" };
              piece.out = MOUTH[0] - home(piece);
              piece.slides = -piece.slides;
              piece.square = 1;
            }
          } else if (way.is === "on") {
            const rest = hangs(piece.id);
            piece.spin += (-60 * (piece.roll - rest) - 6 * piece.spin) * part;
            piece.roll += piece.spin * part;
            if (abs(piece.roll - rest) > 0.004 || abs(piece.spin) > 0.05) busy = true;
            if (!piece.landed) {
              busy = true;
              piece.slides -= 14 * part;
              piece.out += piece.slides * part;
              if (piece.out <= 0) {
                const hard = min(1, abs(piece.slides) / 5.5);
                piece.out = 0;
                piece.landed = true;
                piece.spin += (piece.id % 2 ? 1 : -1) * hard * 1.6;
                const blow = (piece.kg / 25) ** 0.7 * (0.45 + 0.55 * hard);
                lift.speed -= blow * 0.5;
                lean.speed += blow * 0.34;
                piece.slides = 0;
                onLand?.(piece.kg, hard);
                tell();
              }
            } else if (piece.out && piece.slides) {
              busy = true;
              piece.slides -= 14 * part;
              piece.out = max(0, piece.out + piece.slides * part);
              if (!piece.out) {
                onLand?.(piece.kg, 0.25);
                piece.slides = 0;
              }
            }
          } else if (way.is === "gone") {
            busy = true;
            const before = way.time;
            way.time += part;
            if (!before && piece.at[0] < SLEEVE) onOff?.(piece.kg);
            const over = piece.at[0] > SLEEVE - 0.03 || piece.square < 1;
            piece.speed = [piece.speed[0] * exp(-part * (over ? 1.5 : 0)), piece.speed[1] - (over ? 9.8 : 0) * part, piece.speed[2]];
            piece.at = [piece.at[0] + piece.speed[0] * part, over ? piece.at[1] + piece.speed[1] * part : 0, piece.at[2] + piece.speed[2] * part];
            if (over) {
              piece.square = max(0.5, piece.square - part * 1.2);
              piece.roll += part * 1.4;
            }
            piece.shown = piece.at[1] < -0.36 ? max(0, piece.shown - part * 9) : piece.shown;
          }
        }
        pieces = pieces.filter((piece) => piece.way.is !== "gone" || piece.shown > 0);
      }
      if (!lift.still(0.0002)) busy = true;
      if (!lean.still(0.0002)) busy = true;
      return busy;
    },
    /** Let go of on the bar, it goes home by itself. */
    let(piece: Piece) {
      piece.slides = -0.4;
    },

    get lift() { return lift.value; },
    get lean() { return lean.value; },
    /** Everything as it is now, for whoever draws it: the nearest first. */
    casts(heatOf: (piece: Piece, place: number) => number): Cast[] {
      const on = loaded().filter((piece) => piece.way.is === "on" && piece.wait <= 0);
      const [s, c] = [sin(lean.value), cos(lean.value)];
      const near: Cast[] = [];
      const far: Cast[] = [];
      on.forEach((piece, index) => {
        const x = home(piece) + piece.out;
        const next = on[index + 1];
        const gap = next ? max(0.006, home(next) + next.out - x - plateOf(piece.kg).thick / 2 - plateOf(next.kg).thick * 0.3) : 0;
        const over = [next && gap < 0.12 ? plateOf(next.kg).radius : 0, gap, max(0, SLEEVE - x)] as const;
        const heat = heatOf(piece, index);
        near.push({ kg: piece.kg, id: piece.id, at: [x * c, lift.value + x * s, 0], turn: facing([c, s, 0], piece.roll), heat, over });
        far.push({ kg: piece.kg, id: piece.id + 7, at: [(-1.25 - x) * c, lift.value + (-1.25 - x) * s, 0], turn: facing([-c, -s, 0], -piece.roll), heat, over });
      });
      for (const piece of pieces)
        if (piece.way.is !== "on" && piece.wait <= 0) near.push({ kg: piece.kg, id: piece.id, at: piece.at, turn: facing(blend(eye, [1, 0, 0], piece.square), piece.roll), heat: heatOf(piece, 0), shown: piece.shown });
      return [...near.reverse(), ...far];
    },
  };
}

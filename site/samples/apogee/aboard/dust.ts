import { EACH } from "./stage.js";
import { mix, soon, type Vec } from "./maths.js";

/* Gas, dust, spray and sparks. Each goes its own way for a second or so, and there are never more than there's room for. */

const [LIGHT, GAS, GRAIN, RING] = [0, 1, 2, 3];
type Speck = { at: Vec; go: Vec; kind: number; age: number; lasts: number; size: number; grows: number; tone: Vec; much: number; falls: number; slows: number; turn: number };
const MOST = 420;
const by = (much: number) => (Math.random() * 2 - 1) * much;

export function createDust() {
  let specks: Speck[] = [];
  let share = 1;
  /** What it's dust of, and how fast it comes down again. */
  let [soil, pull]: [Vec, number] = [[0.225, 0.216, 0.204], 1.62];
  const dusty = (much: number): Vec => [soil[0] * much, soil[1] * much, soil[2] * much];
  const numbers = new Float32Array(MOST * EACH);
  const add = (speck: Partial<Speck> & { at: Vec; go: Vec }) => {
    if (specks.length < MOST && Math.random() < share) specks.push({ kind: GAS, age: 0, lasts: 0.8, size: 0.1, grows: 1, tone: [0.9, 0.95, 1], much: 0.3, falls: 0, slows: 9, turn: Math.random() * 6.28, ...speck });
  };
  return {
    /** How many of them there may be, from none to all. */
    allow: (much: number) => void (share = much),
    on: (what: Vec, falls: number) => void ([soil, pull] = [what, falls]),
    /** Out of the pack on your back, the other way from where you're going. */
    puff([x, y, z]: Vec, [dx, dy]: readonly [number, number]) {
      add({ at: [x + by(0.05), y + by(0.05), z], go: [-dx * 3.2 + by(0.35), -dy * 3.2 + by(0.35), by(0.3)], lasts: 0.55, size: 0.05, grows: 0.75, much: 0.34, slows: 1.2 });
    },
    /** Up from under your boots, and straight down again: there's no air to hold it. */
    kick([x, y, z]: Vec, many: number, hard: number) {
      for (let each = 0; each < many; each += 1) add({ at: [x + by(0.15), y + 0.02, z + by(0.15)], go: [by(1.5) * hard, (0.25 + Math.random() * 1.1) * hard, by(0.9) * hard], kind: GRAIN, lasts: 1.6, size: 0.012 + Math.random() * 0.018, grows: 0, tone: dusty(1.87), much: 1, falls: pull, slows: 99 });
      add({ at: [x, y + 0.08, z + 0.1], go: [0, 0.12 * hard, 0], lasts: 0.8, size: 0.16, grows: 0.5 * hard, tone: dusty(1.52), much: 0.2 * hard, falls: 0.1 });
    },
    /** From under the engine it goes out flat, all round. */
    sweep([x, y, z]: Vec, much: number) {
      const turn = Math.random() * 6.28;
      const out: Vec = [Math.cos(turn), 0, Math.sin(turn)];
      add({ at: [x + out[0] * 1.6, y + 0.15, z + out[2] * 1.6], go: [out[0] * 11, 0.7 + Math.random() * 1.2, out[2] * 11], lasts: 1.4, size: 0.7, grows: 3, tone: dusty(2.2), much: 0.5 * much, falls: 0.8, slows: 1.4 });
    },
    splash([x, y, z]: Vec, many: number) {
      for (let each = 0; each < many; each += 1) {
        const turn = Math.random() * 6.28;
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        add({ at: [x + c * 3.2, y, z + s * 3.2], go: [c * (1.5 + Math.random() * 3), 4 + Math.random() * 5.5, s * (1.5 + Math.random() * 3)], lasts: 1.7, size: 0.16 + Math.random() * 0.3, grows: 0.5, tone: [0.75, 0.85, 0.92], much: 0.42, falls: 9.8, slows: 3 });
      }
    },
    /** A ring that opens and is gone: something was found. */
    ring(at: Vec, tone: Vec, size = 0.9) {
      add({ at, go: [0, 0, 0], kind: RING, lasts: 0.75, size: 0.12, grows: size * 1.5, tone, much: 0.75 });
      for (let each = 0; each < 9; each += 1) add({ at: [...at], go: [by(1.6), by(1.6), by(0.6)], kind: LIGHT, lasts: 0.7, size: 0.05, grows: 0, tone, much: 0.9, slows: 0.6 });
    },
    /** Bits of what comes off when she parts, or of ice when a wing gives. */
    bits(at: Vec, many: number, wide: number) {
      for (let each = 0; each < many; each += 1) add({ at: [at[0] + by(wide), at[1] + by(0.2), at[2] + by(wide)], go: [by(1.1), by(1.1) - 0.3, by(1.1)], kind: GRAIN, lasts: 2.2, size: 0.012 + Math.random() * 0.02, grows: 0, tone: [1.1, 1.1, 1.05], much: 0.9, slows: 40 });
    },
    /** You're off: a ring, and what it threw out the other way. */
    whoosh([x, y, z]: Vec, [dx, dy]: readonly [number, number]) {
      add({ at: [x - dx * 0.3, y + 0.1 - dy * 0.3, z], go: [-dx, -dy, 0], kind: RING, lasts: 0.4, size: 0.15, grows: 0.9, tone: [0.6, 1, 1.1], much: 0.6 });
      for (let each = 0; each < 12; each += 1) add({ at: [x + by(0.2), y + by(0.3), z - 0.2], go: [-dx * (3 + Math.random() * 6) + by(0.8), -dy * (3 + Math.random() * 6) + by(0.8), by(0.5)], lasts: 0.45, size: 0.09, grows: 0.7, much: 0.42, slows: 0.5 });
    },
    /** And where you've been, for as long as it lasts. */
    trail([x, y, z]: Vec, [dx, dy]: readonly [number, number]) {
      for (const off of [-0.35, 0.1, 0.5]) add({ at: [x - dy * off + by(0.1), y + (dx * off || off) + by(0.1), z], go: [-dx * 2.5, -dy * 2.5, 0], kind: LIGHT, lasts: 0.38, size: 0.13, grows: -0.1, tone: [0.35, 1, 1.05], much: 0.9, slows: 0.4 });
    },
    /** One of them's gone, and it was all jelly. */
    goo([x, y, z]: Vec, tone: Vec, wide: number) {
      const many = Math.round(14 + wide * 16);
      for (let each = 0; each < many; each += 1) add({ at: [x + by(0.3) * wide, y + by(0.3) * wide, z], go: [by(4.2) * (0.6 + wide * 0.4), by(3.6) + 1.6, by(1.6)], kind: GRAIN, lasts: 0.95, size: 0.035 + Math.random() * 0.06 * (0.6 + wide), grows: -0.02, tone: [tone[0] * 1.5 + 0.1, tone[1] * 1.5 + 0.1, tone[2] * 1.5 + 0.1], much: 1, falls: 7, slows: 3 });
      add({ at: [x, y, z], go: [0, 0, 0], kind: RING, lasts: 0.42, size: 0.2 * wide, grows: 1.1 + wide, tone, much: 0.8 });
      add({ at: [x, y, z], go: [0, 0, 0], kind: LIGHT, lasts: 0.26, size: 0.7 * wide + 0.3, grows: 0.8, tone, much: 0.8 });
    },
    /** What's left of a crystal for a moment, once it's yours. */
    glint([x, y, z]: Vec, wide: number) {
      for (let each = 0; each < 6; each += 1) add({ at: [x + by(0.2 * wide), y + by(0.2 * wide), z], go: [by(1.7) * wide, by(1.7) * wide, by(0.5)], kind: LIGHT, lasts: 0.5, size: 0.06 * wide, grows: 0, tone: [0.25, 1.1, 1], much: 0.9, slows: 0.4 });
    },
    /** Out of the ground, as hard as it's told: steam, with a little of the colour of the place in it. */
    gush([x, y, z]: Vec, much: number, tint: Vec) {
      if (much < 0.05) return;
      for (let each = 0; each < (much > 0.5 ? 3 : 1); each += 1) add({ at: [x + by(0.35), y, z + by(0.35)], go: [by(0.5), 1 + much * (8 + Math.random() * 5), by(0.5)], lasts: 0.5 + much * 0.9, size: 0.18, grows: 0.5 + much * 1.3, tone: [0.55 + tint[0] * 0.3, 0.62 + tint[1] * 0.3, 0.68 + tint[2] * 0.3], much: 0.12 + 0.24 * much, falls: 2, slows: 2.6 });
    },
    /** Specks that go by, for how fast it is. */
    stream(much: number, [x, y]: Vec) {
      for (let each = 0; each < 2; each += 1) add({ at: [x + by(30), y + by(17), -120], go: [0, 0, 60 + much * 110], kind: LIGHT, lasts: 1.5, size: 0.24, grows: 0, tone: [0.7, 0.82, 1], much: 0.7, slows: 99 });
    },
    /** Drops of water, when one's been swum into. */
    wet([x, y, z]: Vec) {
      for (let each = 0; each < 8; each += 1) add({ at: [x, y, z], go: [by(0.9), by(0.9), by(0.5)], kind: LIGHT, lasts: 0.7, size: 0.045, grows: 0, tone: [0.35, 0.6, 0.8], much: 0.8, slows: 0.7 });
    },
    go(seconds: number) {
      for (const speck of specks) {
        speck.age += seconds;
        const slow = soon(seconds, speck.slows);
        speck.go[1] -= speck.falls * seconds;
        for (const axis of [0, 1, 2] as const) {
          speck.at[axis] += speck.go[axis] * seconds;
          speck.go[axis] -= speck.go[axis] * slow;
        }
      }
      specks = specks.filter(({ age, lasts }) => age < lasts);
    },
    clear: () => void (specks = []),
    any: () => specks.length > 0,
    /** For the card, with whatever else shines. */
    fill(more: readonly { at: Vec; size: number; tone: Vec; much: number }[] = []) {
      let row = 0;
      const put = (at: Vec, size: number, tone: Vec, much: number, kind: number, turn: number) => {
        if (row >= MOST) return;
        numbers.set([...at, size, ...tone, much, kind, turn], row * EACH);
        row += 1;
      };
      for (const { at, size, tone, much } of more) put(at, size, tone, much, LIGHT, 0);
      for (const { at, age, lasts, size, grows, tone, much, kind, turn } of specks) {
        const share = age / lasts;
        put(at, size + grows * (1 - (1 - share) ** 2), tone, much * (kind === GRAIN ? Math.min(1, (1 - share) * 4) : (1 - share) ** 1.3) * mix(1, Math.min(1, age * 14), 0.8), kind, turn);
      }
      return { spots: numbers, many: row };
    },
  };
}

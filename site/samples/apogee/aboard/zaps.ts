import { audio, feelOf } from "@bisel/react";

import type { Arm } from "./arms.js";

/* The few noises that nothing in the kits makes: what a blaster says, what somebody round says when they pop, and a duck. */

type Note = { kind?: OscillatorType; /** Hertz, at the start of it and at the end. */ from: number; to: number; /** Seconds. */ lasts: number; loud: number; /** Nothing over this is let through, in hertz. */ under?: number; after?: number };
function note({ kind = "square", from, to, lasts, loud, under = 2600, after = 0 }: Note) {
  const much = feelOf("sound") * loud;
  const context = much > 0 ? audio(lasts + after) : null;
  if (!context) return;
  const at = context.currentTime + after;
  const voice = new OscillatorNode(context, { type: kind, frequency: from });
  const soft = new BiquadFilterNode(context, { type: "lowpass", frequency: under, Q: 0.6 });
  const out = new GainNode(context, { gain: 0 });
  voice.frequency.setValueAtTime(from, at);
  voice.frequency.exponentialRampToValueAtTime(to, at + lasts);
  out.gain.setValueAtTime(0, at);
  out.gain.linearRampToValueAtTime(much, at + 0.004);
  out.gain.exponentialRampToValueAtTime(0.0001, at + lasts);
  voice.connect(soft).connect(out).connect(context.destination);
  voice.start(at);
  voice.stop(at + lasts + 0.02);
  voice.onended = () => out.disconnect();
}

const shots: Record<Arm, Note> = {
  dart: { from: 980, to: 240, lasts: 0.09, loud: 0.05 },
  fan: { kind: "sawtooth", from: 640, to: 150, lasts: 0.13, loud: 0.05, under: 1900 },
  bounce: { kind: "triangle", from: 420, to: 900, lasts: 0.1, loud: 0.1 },
  frost: { kind: "sine", from: 1900, to: 1100, lasts: 0.12, loud: 0.07, under: 5000 },
  seek: { kind: "triangle", from: 520, to: 1250, lasts: 0.15, loud: 0.08 },
};
/** Never twice quite the same, or it's a machine. */
const about = (value: number) => value * (0.96 + Math.random() * 0.08);
export const pew = (arm: Arm, much: number) => note({ ...shots[arm], from: about(shots[arm].from), loud: shots[arm].loud * (0.4 + 0.6 * much) });
/** The rounder they are, the lower they pop. */
export function plop(wide: number) {
  note({ kind: "sine", from: 420 - 260 * wide, to: 1150 - 700 * wide, lasts: 0.09 + 0.1 * wide, loud: 0.22 });
  note({ kind: "triangle", from: 900 - 400 * wide, to: 2100 - 1200 * wide, lasts: 0.07, loud: 0.07, after: 0.05 });
}
export function quack(hard: number) {
  for (const after of hard > 0.55 ? [0, 0.15] : [0]) note({ kind: "sawtooth", from: about(620), to: 360, lasts: 0.13, loud: 0.05 + 0.07 * hard, under: 1500, after });
}

/*
 * What's heard of a typewriter: a hammer on paper with a roller behind it, a bar
 * that's wider and duller, a bell, and a carriage that runs back over its teeth.
 * It's all worked out here, once, on the page's own sound card, and as loud as
 * whoever plays has the rest.
 */
import { audio, getFeel } from "@bisel/react";

const { PI, exp, random, sin, min, max, abs } = Math;
const heardAs = (share: number) => 0.8 * min(1, max(0, share)) ** 1.7;

export type Clack = "key" | "space" | "jam" | "bell" | "back" | "feed";

type Out = Float32Array;
/** Something hard that rings: hertz, how loud, and the seconds it takes to die away. */
const ring = (out: Out, rate: number, at: number, hz: number, loud: number, long: number) => {
  const from = Math.round(at * rate);
  for (let i = from; i < min(out.length, from + long * 7 * rate); i++) out[i] += sin((2 * PI * hz * (i - from)) / rate) * loud * exp((from - i) / (long * rate));
};
/** A knock: noise with the top of it taken off, or the bottom. */
const knock = (out: Out, rate: number, at: number, loud: number, long: number, bright: number) => {
  const from = Math.round(at * rate);
  let low = 0;
  for (let i = from; i < min(out.length, from + long * 7 * rate); i++) {
    const noise = random() * 2 - 1;
    low += (noise - low) * bright;
    out[i] += (bright > 0.5 ? noise - low * 0.6 : low * 2.2) * loud * exp((from - i) / (long * rate));
  }
};
/** One tooth going by. */
const tooth = (out: Out, rate: number, at: number, loud: number) => {
  knock(out, rate, at, loud, 0.0016, 0.8);
  ring(out, rate, at, 2900 + random() * 500, loud * 0.35, 0.006);
};

const makes: Record<Clack, [seconds: number, make: (out: Out, rate: number, off: number) => void]> = {
  // The type on the ribbon, the roller behind it, and a little of the frame.
  key: [0.16, (out, rate, off) => {
    knock(out, rate, 0, 0.8, 0.0022, 0.75);
    knock(out, rate, 0.001, 0.75, 0.012, 0.16);
    ring(out, rate, 0, 172 * off, 0.55, 0.02);
    ring(out, rate, 0, 1870 * off, 0.12, 0.013);
    ring(out, rate, 0, 3140 * off, 0.07, 0.01);
    // The carriage goes on by one.
    tooth(out, rate, 0.026, 0.16);
  }],
  space: [0.18, (out, rate, off) => {
    knock(out, rate, 0, 0.8, 0.016, 0.1);
    ring(out, rate, 0, 118 * off, 0.7, 0.028);
    tooth(out, rate, 0.022, 0.2);
  }],
  // Two that meet halfway, and nothing behind them.
  jam: [0.2, (out, rate, off) => {
    for (const [at, loud] of [[0, 0.7], [0.031, 0.45]]) {
      knock(out, rate, at, loud, 0.003, 0.85);
      for (const hz of [1240, 2090, 3370]) ring(out, rate, at, hz * off, loud * 0.22, 0.022);
    }
  }],
  bell: [1.7, (out, rate) => {
    knock(out, rate, 0, 0.12, 0.001, 0.9);
    for (const [hz, loud, long] of [[2093, 0.42, 0.34], [2099, 0.3, 0.3], [5630, 0.16, 0.12], [10400, 0.05, 0.05]]) ring(out, rate, 0, hz, loud, long);
  }],
  // Quicker and quicker, and then it's there.
  back: [0.42, (out, rate) => {
    for (let step = 0; step < 22; step++) tooth(out, rate, 0.24 * (step / 22) ** 0.8, 0.12 + 0.1 * (step / 22));
    knock(out, rate, 0.245, 0.9, 0.018, 0.12);
    ring(out, rate, 0.245, 96, 0.8, 0.04);
    ring(out, rate, 0.245, 1420, 0.12, 0.03);
  }],
  feed: [0.6, (out, rate) => {
    for (let step = 0; step < 12; step++) tooth(out, rate, 0.038 * step, 0.2);
  }],
};
const loudness: Record<Clack, number> = { key: 0.62, space: 0.6, jam: 0.55, bell: 0.4, back: 0.6, feed: 0.4 };

/** A few of each, so that no two keys in a row are quite the same. */
const kept = new Map<Clack, AudioBuffer[]>();
let turn = 0;
function cut(context: AudioContext, name: Clack) {
  let ways = kept.get(name);
  if (!ways) {
    const [seconds, make] = makes[name];
    const { sampleRate: rate } = context;
    ways = Array.from({ length: { key: 4, space: 3, bell: 1 }[name as string] ?? 2 }, (_, way) => {
      const out = new Float32Array(Math.ceil(seconds * rate));
      make(out, rate, 0.96 + 0.03 * way);
      const most = out.reduce((all, each) => max(all, abs(each)), 0.001);
      const buffer = context.createBuffer(1, out.length, rate);
      buffer.copyToChannel(out.map((each) => (each / most) * 0.9), 0);
      return buffer;
    });
    kept.set(name, ways);
  }
  return ways[turn++ % ways.length];
}

/** Worked out before the first of them is wanted, for whoever is going to hear them. */
export function readied() {
  const context = getFeel().sound ? audio(1) : null;
  if (context) for (const name of Object.keys(makes) as Clack[]) cut(context, name);
}

/** Heard at once, or after so many seconds. For whoever hasn't the sound on nothing is made. `side` is where on the machine it is, from -1 to 1. */
export function clack(name: Clack, { after = 0, side = 0 }: { after?: number; side?: number } = {}) {
  const { sound } = getFeel();
  if (!sound) return;
  const context = audio(makes[name][0] + after);
  if (!context) return;
  const source = new AudioBufferSourceNode(context, { buffer: cut(context, name), playbackRate: 0.985 + random() * 0.03 });
  source.connect(new GainNode(context, { gain: heardAs(sound) * loudness[name] })).connect(new StereoPannerNode(context, { pan: side * 0.4 })).connect(context.destination);
  source.start(context.currentTime + after);
}

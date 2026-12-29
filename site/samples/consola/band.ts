/*
 * What's heard in the two games with music: a guitar, a bass, drums and a
 * piano. Nothing is fetched. A string is worked out as one: a pluck that goes
 * round and loses a little each time. It's on the page's own sound card, and as
 * loud as whoever plays has the rest.
 */
import { audio, getFeel } from "@bisel/react";

import type { Heard } from "./music.js";

const { random, tanh, floor, max, min } = Math;
const hzOf = (pitch: number) => 440 * 2 ** ((pitch - 69) / 12);
/** The ear hears twice as loud where there's four times as much. */
const heardAs = (share: number) => 0.8 * min(1, max(0, share)) ** 1.7;

/** A string that's plucked and left alone. How bright it is, and how much is left after each time round. */
function pluck(rate: number, hz: number, seconds: number, bright: number, stays: number) {
  const out = new Float32Array(floor(rate * seconds));
  // Half a sample goes in the averaging. What isn't a whole number lies between two.
  const round = rate / hz - 0.5;
  const whole = floor(round);
  const part = round - whole;
  let dull = 0;
  for (let at = 0; at <= whole + 1; at++) {
    dull += (random() * 2 - 1 - dull) * bright;
    out[at] = dull;
  }
  // Not where a finger would mute it: plucked near its end it has all its overtones, and nearer the middle it's rounder.
  const comb = floor(whole * 0.17);
  for (let at = whole + 1; at > comb; at--) out[at] -= out[at - comb] * 0.7;
  const read = (at: number) => 0.5 * (out[at] + out[at - 1]);
  for (let at = whole + 2; at < out.length; at++) out[at] = ((1 - part) * read(at - whole) + part * read(at - whole - 1)) * stays;
  let most = 0;
  for (const each of out) most = max(most, Math.abs(each));
  for (let at = 0; at < out.length; at++) out[at] *= (0.9 / most) * min(1, at / 30);
  return out;
}
const strings = {
  lead: { seconds: 3.2, bright: 0.75, stays: 0.9985 },
  strum: { seconds: 1.6, bright: 0.6, stays: 0.994 },
  bass: { seconds: 1.8, bright: 0.22, stays: 0.9955 },
};

export type Band = NonNullable<ReturnType<typeof makeBand>>;
/** null where there's no sound at all. Only to be called for whoever has the sound on. */
export function makeBand() {
  const context = audio();
  if (!context) return null;
  const { sampleRate: rate } = context;
  const out = new GainNode(context, { gain: heardAs(getFeel().sound) });
  const press = new DynamicsCompressorNode(context, { threshold: -16, knee: 8, ratio: 4, attack: 0.004, release: 0.16 });
  out.connect(press).connect(context.destination);
  // A hall that isn't large: noise that dies away.
  const hall = context.createBuffer(2, rate * 1.1, rate);
  for (const side of [0, 1]) {
    const walls = hall.getChannelData(side);
    let dull = 0;
    for (let at = 0; at < walls.length; at++) walls[at] = (dull += (random() * 2 - 1 - dull) * 0.42) * Math.exp((-at / rate) * 5.2);
  }
  const wet = new GainNode(context, { gain: 0.2 });
  wet.connect(new ConvolverNode(context, { buffer: hall })).connect(out);
  const line = (gain: number, send: number, ...through: AudioNode[]) => {
    const into = new GainNode(context, { gain: 1 });
    const level = new GainNode(context, { gain });
    [into, ...through, level].reduce((from, to) => (from.connect(to), to));
    level.connect(out);
    if (send) level.connect(new GainNode(context, { gain: send })).connect(wet);
    return into;
  };
  // An amplifier turned up a little further than it was made for, and its box.
  const curve = new Float32Array(1024).map((_, at) => tanh((at / 511.5 - 1) * 5));
  const box = (type: BiquadFilterType, frequency: number, gain = 0, Q = 0.7) => new BiquadFilterNode(context, { type, frequency, gain, Q });
  const lines = {
    lead: line(0.2, 0.8, new WaveShaperNode(context, { curve, oversample: "2x" }), box("highpass", 130), box("peaking", 1900, 5), box("lowpass", 4300)),
    strum: line(0.13, 0.6, box("highpass", 160), box("lowpass", 3600), new StereoPannerNode(context, { pan: -0.3 })),
    bass: line(0.5, 0, box("lowpass", 900)),
    drums: line(0.85, 0.35),
    piano: line(0.42, 0.9),
  };
  const hiss = context.createBuffer(1, rate * 0.5, rate);
  hiss.getChannelData(0).forEach((_, at, all) => (all[at] = random() * 2 - 1));

  /** Whatever is sounding or about to, so that it can be stopped. */
  const going = new Set<AudioScheduledSourceNode>();
  const start = (source: AudioScheduledSourceNode, when: number, end?: number, offset = 0) => {
    if (source instanceof AudioBufferSourceNode) source.start(when, offset);
    else source.start(when);
    if (end !== undefined) source.stop(end);
    going.add(source);
    source.onended = () => void going.delete(source);
  };
  const swell = (into: AudioNode, when: number, loud: number, rise: number, long: number, fall: number) => {
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(loud, when + rise);
    gain.gain.setTargetAtTime(0, when + max(rise, long), fall);
    gain.connect(into);
    return gain;
  };

  const buffers = new Map<string, AudioBuffer>();
  const stringOf = (kind: keyof typeof strings, pitch: number) => {
    const key = `${kind}${pitch}`;
    let buffer = buffers.get(key);
    if (!buffer) {
      const { seconds, bright, stays } = strings[kind];
      const samples = pluck(rate, hzOf(pitch), seconds, bright, stays);
      buffer = context.createBuffer(1, samples.length, rate);
      buffer.copyToChannel(samples, 0);
      buffers.set(key, buffer);
    }
    return buffer;
  };
  const string = (kind: keyof typeof strings, pitch: number, when: number, long: number, loud: number) => {
    const source = new AudioBufferSourceNode(context, { buffer: stringOf(kind, pitch) });
    source.connect(swell(lines[kind], when, loud, 0.002, long, kind === "lead" ? 0.05 : 0.09));
    // Held for longer, a finger moves on it.
    if (kind === "lead" && long > 0.45) {
      const [finger, much] = [new OscillatorNode(context, { frequency: 5.4 }), new GainNode(context, { gain: 0 })];
      much.gain.setValueAtTime(0, when + 0.2);
      much.gain.linearRampToValueAtTime(0.006, when + 0.6);
      finger.connect(much).connect(source.playbackRate);
      start(finger, when, when + long + 0.3);
    }
    start(source, when, when + long + 0.6);
  };

  const noise = (when: number, type: BiquadFilterType, hz: number, loud: number, fall: number) => {
    const source = new AudioBufferSourceNode(context, { buffer: hiss });
    const filter = new BiquadFilterNode(context, { type, frequency: hz, Q: 0.6 });
    source.connect(filter).connect(swell(lines.drums, when, loud, 0.001, 0.004, fall));
    start(source, when, when + fall * 7, random() * 0.1);
  };
  const thump = (when: number, from: number, to: number, slide: number, loud: number, fall: number) => {
    const source = new OscillatorNode(context, { frequency: from });
    source.frequency.setValueAtTime(from, when);
    source.frequency.exponentialRampToValueAtTime(to, when + slide);
    source.connect(swell(lines.drums, when, loud, 0.001, 0.02, fall));
    start(source, when, when + fall * 8);
  };

  // What a hammer does to a string that's thick for its length, as one wave: the overtones by how strong they are.
  const felt = [0, 1, 0.52, 0.3, 0.2, 0.09, 0.1, 0.02, 0.04, 0.035, 0.025, 0.018, 0.012];
  const wave = context.createPeriodicWave(new Float32Array(felt.length), new Float32Array(felt));
  /** A key goes down. What it gives back is called when it comes up. */
  const strikeKey = (pitch: number, when: number, loud: number): ((at?: number) => void) => {
    const hz = hzOf(pitch);
    // High strings are short, and are over sooner. Struck harder they're brighter, and not only louder.
    const lasts = 1.5 * 2 ** ((60 - pitch) / 22);
    const body = new BiquadFilterNode(context, { type: "lowpass", frequency: 300, Q: 0.3 });
    body.frequency.setValueAtTime(min(9000, hz * (3 + loud * 9)), when);
    body.frequency.setTargetAtTime(min(3000, hz * 2.2), when, 0.25 + lasts * 0.2);
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(loud * 0.5, when + 0.003);
    gain.gain.setTargetAtTime(loud * 0.2, when + 0.003, 0.12);
    gain.gain.setTargetAtTime(0, when + 0.3, lasts);
    body.connect(gain).connect(lines.piano);
    // Three strings to a note, and no two of them quite agree.
    const waves = [-2.2, 0.4, 2.6].map((detune) => {
      const source = new OscillatorNode(context, { frequency: hz, detune, periodicWave: wave });
      source.connect(body);
      start(source, when, when + lasts * 5);
      return source;
    });
    const hammer = new AudioBufferSourceNode(context, { buffer: hiss });
    hammer.connect(new BiquadFilterNode(context, { type: "bandpass", frequency: min(5000, 500 + hz * 2), Q: 0.8 })).connect(swell(lines.piano, when, loud * 0.16, 0.001, 0.002, 0.012));
    start(hammer, when, when + 0.1);
    let down = true;
    return (at = context.currentTime) => {
      if (!down) return;
      down = false;
      const up = max(at, when + 0.05);
      gain.gain.cancelScheduledValues(up);
      gain.gain.setTargetAtTime(0, up, 0.07);
      waves.forEach((source) => source.stop(up + 0.6));
    };
  };

  return {
    /** How far the speaker has got, in its own seconds. null for as long as it hasn't begun. */
    heard: () => (context.state === "running" ? context.currentTime - late() : null),
    /** Sets one out for when it's to be heard. */
    play({ voice, pitch, long, loud }: Omit<Heard, "at">, heard: number) {
      const when = max(context.currentTime, heard + late());
      if (voice === "kick") thump(when, 150, 46, 0.09, loud * 0.9, 0.085), noise(when, "lowpass", 1800, loud * 0.12, 0.008);
      else if (voice === "snare") noise(when, "highpass", 1500, loud * 0.34, 0.055), thump(when, 235, 170, 0.04, loud * 0.35, 0.04);
      else if (voice === "hat") noise(when, "highpass", 7800, loud * 0.13, 0.022);
      else if (voice === "stick") noise(when, "bandpass", 2600, loud * 0.5, 0.012), thump(when, 1250, 1180, 0.02, loud * 0.3, 0.014);
      else if (voice === "piano" || voice === "left") strikeKey(pitch, when, loud)(when + long);
      else string(voice, pitch, when, long, loud * (voice === "lead" ? 0.55 : 0.7));
    },
    /** A key under a finger, at once. */
    key: (pitch: number, loud: number) => strikeKey(pitch, context.currentTime, loud),
    /** Whether the guitar is heard: not from a note that's missed until the next that isn't. */
    lead(on: boolean) {
      lines.lead.gain.setTargetAtTime(on ? 1 : 0, context.currentTime, on ? 0.004 : 0.02);
    },
    /** A string that's struck where there's nothing to play. */
    clunk() {
      noise(context.currentTime, "bandpass", 900, 0.34, 0.018);
      thump(context.currentTime, 190, 120, 0.03, 0.22, 0.03);
    },
    /** The strings of a song are worked out before it begins. */
    tune(all: readonly Heard[]) {
      for (const { voice, pitch } of all) if (voice === "lead" || voice === "strum" || voice === "bass") stringOf(voice, pitch);
    },
    /** For as long as it's called it stays awake, and as loud as they have it. */
    keep() {
      audio(2);
      out.gain.setTargetAtTime(heardAs(getFeel().sound), context.currentTime, 0.03);
    },
    /** All of it, now. */
    hush() {
      const now = context.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setTargetAtTime(0, now, 0.02);
      for (const source of going) source.stop(now + 0.12);
    },
    /** The sound card stays: it isn't only ours. */
    close() {
      for (const source of going) source.stop();
      press.disconnect();
    },
  };
  /** From when it's worked out until it's in the air. Without wires that's a fifth of a second. */
  function late() {
    return min(0.4, context!.outputLatency || context!.baseLatency || 0);
  }
}

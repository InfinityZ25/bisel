/*
 * The band. It plays what the score says for wherever the film has got to, a
 * little ahead of time, and stops when the film does. Nothing is recorded:
 * it's all noise and a few sines.
 */
import { useEffect, useRef } from "react";

import { audio, getFeel, useFeel } from "@bisel/react";
import { useProjector, useShowing, useTick } from "./booth.js";
import type { FilmId } from "./films.js";
import { getHouse, useHouse } from "./house.js";
import { scoreOf, type Bed, type Happening, type Note } from "./score.js";

/** How far ahead it's written down, in seconds. */
const AHEAD = 0.22;
const pitch = (note: number) => 440 * 2 ** ((note - 69) / 12);

let noise: AudioBuffer | null = null;
/** Two seconds of nothing in particular, over and over. `brown` is the sort that rumbles. */
function noiseOf(context: AudioContext) {
  if (noise) return noise;
  noise = context.createBuffer(2, context.sampleRate * 3, context.sampleRate);
  const [white, brown] = [noise.getChannelData(0), noise.getChannelData(1)];
  let low = 0;
  for (let index = 0; index < white.length; index++) {
    white[index] = Math.random() * 2 - 1;
    low = (low + white[index] * 0.02) / 1.02;
    brown[index] = low * 3.4;
  }
  return noise;
}

function createBand(context: AudioContext, film: FilmId) {
  const score = scoreOf(film);
  const master = context.createGain();
  master.gain.value = 0;
  // Taken off the top, or a few sines and a storm would be more than there's room for.
  const press = context.createDynamicsCompressor();
  master.connect(press).connect(context.destination);
  const running: AudioScheduledSourceNode[] = [];
  /** One of the two noises, through a filter, at some level. */
  const hiss = (which: 0 | 1, type: BiquadFilterType, at: number, sharp = 0.7, out: AudioNode = master) => {
    const source = context.createBufferSource();
    source.buffer = noiseOf(context);
    source.loop = true;
    source.playbackRate.value = 0.94 + Math.random() * 0.1;
    const split = context.createChannelSplitter(2);
    const filter = new BiquadFilterNode(context, { type, frequency: at, Q: sharp });
    const level = context.createGain();
    level.gain.value = 0;
    source.connect(split);
    split.connect(filter, which);
    filter.connect(level).connect(out);
    return { source, filter, level };
  };
  const beds = (Object.keys(score.beds) as Bed[]).map((bed) => {
    const [which, type, at, sharp, much] = ({ rain: [0, "highpass", 1500, 0.4, 0.055], wind: [0, "bandpass", 380, 1.4, 0.16], sea: [1, "lowpass", 620, 0.3, 0.5], deep: [1, "lowpass", 210, 1.2, 0.6], crackle: [0, "bandpass", 3600, 6, 0.05], street: [1, "lowpass", 170, 0.6, 0.55] } as const)[bed];
    const { source, filter, level } = hiss(which, type, at, sharp);
    source.start();
    running.push(source);
    if (bed === "wind" || bed === "sea") {
      const swell = new OscillatorNode(context, { frequency: bed === "sea" ? 0.13 : 0.21 });
      const by = new GainNode(context, { gain: bed === "sea" ? 320 : 170 });
      swell.connect(by).connect(filter.frequency);
      swell.start();
      running.push(swell);
    }
    return { level, much, of: score.beds[bed]! };
  });

  const tone = (shape: OscillatorType, at: number, from: number, long: number, much: number, { rise = 0.005, low = 6000, to }: { rise?: number; low?: number; to?: number } = {}) => {
    const wave = new OscillatorNode(context, { type: shape, frequency: at });
    if (to) wave.frequency.exponentialRampToValueAtTime(to, from + long * 0.7);
    const filter = new BiquadFilterNode(context, { type: "lowpass", frequency: low });
    const level = new GainNode(context, { gain: 0 });
    level.gain.setValueAtTime(0, from);
    level.gain.linearRampToValueAtTime(much, from + rise);
    level.gain.exponentialRampToValueAtTime(0.0001, from + rise + long);
    wave.connect(filter).connect(level).connect(master);
    wave.start(from);
    wave.stop(from + rise + long + 0.05);
  };
  const puff = (type: BiquadFilterType, at: number, from: number, long: number, much: number, { rise = 0.004, sharp = 0.8, which = 0 as 0 | 1 } = {}) => {
    const { source, level } = hiss(which, type, at, sharp);
    level.gain.setValueAtTime(0, from);
    level.gain.linearRampToValueAtTime(much, from + rise);
    level.gain.exponentialRampToValueAtTime(0.0001, from + rise + long);
    source.start(from, Math.random() * 2);
    source.stop(from + rise + long + 0.05);
  };
  const play = ({ voice, note, long, much }: Note, from: number) => {
    const at = pitch(note);
    if (voice === "pad") for (const off of [-3, 4]) tone("triangle", at * 2 ** (off / 1200), from, long * score.beat * 1.6, much * 0.2, { rise: 1.1, low: 900 });
    else if (voice === "pluck") tone("sine", at, from, long, much * 0.22), tone("sine", at * 3, from, long * 0.3, much * 0.03);
    else if (voice === "box") tone("sine", at, from, long, much * 0.2), tone("sine", at * 4.07, from, 0.22, much * 0.07);
    else if (voice === "keys") tone("triangle", at, from, long, much * 0.26, { low: 1900 }), tone("sine", at * 2, from, long * 0.4, much * 0.05);
    else if (voice === "bass") tone("triangle", at, from, long, much * 0.42, { low: 420 });
    else puff("highpass", 5200, from, long, much * 0.4);
  };
  const happens = (what: Happening, from: number) => {
    if (what === "thunder") {
      puff("lowpass", 900, from, 0.5, 0.22);
      for (const [late, much] of [[0.12, 0.9], [0.9, 0.5], [1.8, 0.3]]) puff("lowpass", 130, from + late, 2.6, much, { rise: 0.12, which: 1, sharp: 1.2 });
    } else if (what === "clack") for (const late of [0, 0.17]) puff("bandpass", late ? 320 : 260, from + late, 0.07, 0.16, { sharp: 2.4 });
    else if (what === "whistle") for (const at of [523, 622, 698]) tone("triangle", at, from, 2.4, 0.045, { rise: 0.25, low: 1500 });
    else if (what === "horn") for (const at of [87.3, 88.1]) tone("sawtooth", at, from, 3, 0.16, { rise: 0.35, low: 260 });
    else if (what === "call") tone("sine", 176, from, 3.4, 0.15, { rise: 0.6, to: 92 }), tone("sine", 262, from + 1.7, 3, 0.07, { rise: 0.7, to: 330 });
    else if (what === "splash") puff("bandpass", 1400, from, 0.7, 0.2, { sharp: 0.5 });
    else if (what === "sneeze") puff("bandpass", 900, from - 0.5, 0.4, 0.1, { rise: 0.35 }), puff("bandpass", 2200, from, 0.35, 0.5);
    else for (let index = 0; index < 46; index++) puff("bandpass", 1100 + Math.random() * 900, from + (index / 46) * 3.4 + Math.random() * 0.09, 0.03, 0.12 * (1 - index / 60), { sharp: 1.6 });
  };

  let told = -1;
  return {
    /** Where the film has got to, and how fast it's going. */
    reach(at: number, speed: number) {
      const now = context.currentTime;
      for (const { level, much, of } of beds) level.gain.setTargetAtTime(much * of(at), now, 0.3);
      // Sent somewhere else, it takes up from there.
      if (at < told - AHEAD - 0.1 || at > told + 1) told = at;
      const until = at + AHEAD * speed;
      for (let beat = Math.ceil(told / score.beat - 1e-6); beat * score.beat < until; beat++) for (const note of score.play(beat, beat * score.beat)) play(note, Math.max(now, now + (beat * score.beat - at) / speed));
      for (const [when, what] of score.happens) if (when >= told && when < until) happens(what, Math.max(now, now + (when - at) / speed));
      told = until;
    },
    loud(much: number, soon = 0.12) {
      master.gain.setTargetAtTime(much, context.currentTime, soon);
    },
    stop() {
      master.gain.setTargetAtTime(0, context.currentTime, 0.12);
      setTimeout(() => {
        for (const source of running) source.stop();
        master.disconnect();
        press.disconnect();
      }, 700);
    },
  };
}

/** Plays along with whatever this projector is showing. A trailer is quieter: nobody asked for it. */
export default function Soundtrack({ small = false }: { /** In the corner it keeps its voice down. */ small?: boolean }) {
  const projector = useProjector();
  const { film, playing, mode } = useShowing();
  const [{ sound }] = useFeel();
  const { volume, muted } = useHouse();
  const band = useRef<ReturnType<typeof createBand> | null>(null);
  const heard = playing && sound > 0 && !muted && volume > 0;
  const level = () => getFeel().sound * getHouse().volume * (mode === "trailer" ? 0.4 : small ? 0.7 : 1) * (mode === "film" ? 1 - projector.sleep.dim : 1) * 1.5;
  useEffect(() => {
    if (!heard || !film) return;
    const context = audio();
    if (!context) return;
    const made = createBand(context, film);
    band.current = made;
    return () => {
      band.current = null;
      made.stop();
    };
  }, [heard, film, mode]);
  useTick(() => {
    if (!band.current) return;
    // The library puts its audio to sleep when it hasn't made a sound itself for a while. This isn't one of its own.
    audio();
    band.current.reach(projector.second, mode === "film" ? projector.showing.speed : 1);
    band.current.loud(level());
  });
  return null;
}

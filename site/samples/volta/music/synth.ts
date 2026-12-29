/* A small synthesizer: it's told where the record is, and sets out the notes of the next moment ahead of time, so nothing the page does is heard. */
import { audio } from "@bisel/react";

import { barOf, type Note, type Track } from "./score.js";

/** How far ahead it sets them out, in seconds. */
const AHEAD = 0.35;
const pitchOf = (note: number) => 440 * 2 ** ((note - 69) / 12);

export type Synth = NonNullable<ReturnType<typeof makeSynth>>;
/** On the page's own sound card, which the clicks go through as well. null where there isn't one. */
export function makeSynth() {
  const context = audio();
  if (!context) return null;
  const out = new GainNode(context, { gain: 0 });
  const press = new DynamicsCompressorNode(context, { threshold: -18, ratio: 3, attack: 0.01, release: 0.2 });
  // The cabin of a car is a small room with a lot of cloth in it.
  const room = new DelayNode(context, { delayTime: 0.19 });
  const back = new GainNode(context, { gain: 0.22 });
  const cloth = new BiquadFilterNode(context, { type: "lowpass", frequency: 2200 });
  out.connect(press).connect(context.destination);
  out.connect(room).connect(cloth).connect(back).connect(room);
  cloth.connect(press);
  const hiss = new AudioBuffer({ length: context.sampleRate / 2, sampleRate: context.sampleRate });
  const samples = hiss.getChannelData(0);
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1;

  let playing = "";
  /** Up to where the notes have been set out, in seconds of the record. */
  let set = 0;
  let sounding: AudioScheduledSourceNode[] = [];

  const envelope = (when: number, long: number, loud: number, attack: number, release: number) => {
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(loud, when + attack);
    gain.gain.setTargetAtTime(0, when + Math.max(attack, long), release);
    gain.connect(out);
    return gain;
  };
  const start = (source: AudioScheduledSourceNode, when: number, end: number) => {
    source.start(when);
    source.stop(end);
    sounding.push(source);
    source.onended = () => void (sounding = sounding.filter((each) => each !== source));
  };
  const tone = (type: OscillatorType, frequency: number, when: number, end: number, into: AudioNode, detune = 0) => {
    const source = new OscillatorNode(context, { type, frequency, detune });
    source.connect(into);
    start(source, when, end);
    return source;
  };
  const noise = (when: number, long: number, into: AudioNode) => {
    const source = new AudioBufferSourceNode(context, { buffer: hiss, loop: true });
    source.connect(into);
    start(source, when, when + long);
  };

  const strike = ({ voice, pitch, loud, long }: Note, when: number, beat: number, bright: number) => {
    const lasts = long * beat;
    const high = pitchOf(pitch);
    if (voice === "kick") {
      const gain = envelope(when, 0.05, loud * 0.75, 0.002, 0.09);
      const source = tone("sine", 128, when, when + 0.5, gain);
      source.frequency.setValueAtTime(128, when);
      source.frequency.exponentialRampToValueAtTime(43, when + 0.11);
    } else if (voice === "snare") {
      const filter = new BiquadFilterNode(context, { type: "bandpass", frequency: 1700 + bright * 900, Q: 0.7 });
      filter.connect(envelope(when, 0.03, loud * 0.3, 0.002, 0.07));
      noise(when, 0.4, filter);
    } else if (voice === "hat") {
      const filter = new BiquadFilterNode(context, { type: "highpass", frequency: 7600 });
      filter.connect(envelope(when, 0.008, loud * 0.12, 0.001, 0.025));
      noise(when, 0.2, filter);
    } else if (voice === "bass") {
      const filter = new BiquadFilterNode(context, { type: "lowpass", frequency: 260 + bright * 500, Q: 3 });
      filter.connect(envelope(when, lasts, loud * 0.34, 0.01, 0.07));
      tone("sawtooth", high, when, when + lasts + 0.5, filter);
      tone("sine", high, when, when + lasts + 0.5, filter);
    } else if (voice === "pad") {
      const filter = new BiquadFilterNode(context, { type: "lowpass", frequency: 500 + bright * 900 });
      filter.connect(envelope(when, lasts * 0.8, loud * 0.09, lasts * 0.4, 0.5));
      for (const detune of [-7, 6]) tone("sawtooth", high, when, when + lasts + 1.5, filter, detune);
    } else {
      const filter = new BiquadFilterNode(context, { type: "lowpass", frequency: 900 + bright * 4200, Q: 1 });
      filter.frequency.setValueAtTime(900 + bright * 4200, when);
      filter.frequency.exponentialRampToValueAtTime(500, when + lasts + 0.2);
      filter.connect(envelope(when, voice === "lead" ? lasts * 0.7 : 0.02, loud * (voice === "lead" ? 0.13 : 0.16), voice === "lead" ? 0.04 : 0.004, voice === "lead" ? 0.2 : 0.18));
      tone(voice === "lead" ? "triangle" : "square", high, when, when + lasts + 1, filter);
    }
  };

  return {
    /** The record is here now, and this loud. */
    follow(track: Track, time: number, loud: number) {
      audio(2);
      const now = context.currentTime;
      out.gain.setTargetAtTime(loud * 0.85, now, 0.08);
      if (playing !== track.id || set < time || set > time + AHEAD * 3) {
        playing = track.id;
        set = time;
      }
      const beat = 60 / track.pace;
      const long = track.beats * beat;
      const until = time + AHEAD;
      for (let bar = Math.floor(set / long); bar * long < until; bar++) {
        for (const note of barOf(track, bar)) {
          const at = bar * long + note.at * beat;
          if (at >= set && at < until) strike(note, now + Math.max(0, at - time), beat, track.bright);
        }
      }
      set = until;
    },
    quiet() {
      const now = context.currentTime;
      out.gain.cancelScheduledValues(now);
      out.gain.setTargetAtTime(0, now, 0.03);
      sounding.forEach((source) => source.stop(now + 0.15));
      set = -1;
    },
    /** The sound card stays: it isn't only ours. */
    close() {
      sounding.forEach((source) => source.stop());
      [out, press, room, back, cloth].forEach((node) => node.disconnect());
    },
  };
}

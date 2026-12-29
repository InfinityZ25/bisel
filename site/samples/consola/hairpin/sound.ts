/*
 * What's heard of it: a motor that sings higher the faster it goes, the air,
 * the tyres when they let go, and whoever is close by. It's all made here, on the
 * page's own sound card, and as loud as whoever plays has the rest.
 */
import { audio, getFeel } from "@bisel/react";

const { min, max, random } = Math;
const heardAs = (share: number) => 0.7 * min(1, max(0, share)) ** 1.7;

/** What it's doing, each from 0 to 1, but for `beside`: where the nearest one is, from -1, left, to 1. And how high its motor sings, and that of the nearest. */
export type Doing = { speed: number; go: number; push: number; slide: number; off: number; near: number; beside: number; voice: number; other: number };
export type Motor = NonNullable<ReturnType<typeof makeMotor>>;

/** null where there's no sound at all. Only to be called for whoever has the sound on. With several on one sofa each has their own, from their side of it and not as loud. */
export function makeMotor(from = 0, much = 1) {
  const context = audio();
  if (!context) return null;
  const { sampleRate: rate } = context;
  const out = new GainNode(context, { gain: 0 });
  const press = new DynamicsCompressorNode(context, { threshold: -18, knee: 10, ratio: 4, attack: 0.004, release: 0.2 });
  out.connect(new StereoPannerNode(context, { pan: from })).connect(press).connect(context.destination);
  const hiss = context.createBuffer(1, rate * 2, rate);
  const grains = hiss.getChannelData(0);
  for (let at = 0; at < grains.length; at++) grains[at] = random() * 2 - 1;
  const sources: AudioScheduledSourceNode[] = [];
  const start = <T extends AudioScheduledSourceNode>(source: T) => (source.start(), sources.push(source), source);
  const wave = (type: OscillatorType, into: AudioNode, gain: number) => {
    const source = start(new OscillatorNode(context, { type, frequency: 60 }));
    source.connect(new GainNode(context, { gain })).connect(into);
    return source;
  };
  const air = (type: BiquadFilterType, Q: number) => {
    const [filter, gain] = [new BiquadFilterNode(context, { type, frequency: 400, Q }), new GainNode(context, { gain: 0 })];
    start(new AudioBufferSourceNode(context, { buffer: hiss, loop: true })).connect(filter).connect(gain).connect(out);
    return { filter, gain };
  };
  /** A motor, and what it's turned down by. */
  const motor = (to: AudioNode) => {
    const [filter, gain] = [new BiquadFilterNode(context, { type: "lowpass", frequency: 500, Q: 1.2 }), new GainNode(context, { gain: 0 })];
    filter.connect(gain).connect(to);
    // Two that don't quite agree, one an octave under them, and the thin one that all of this kind have.
    const waves: [OscillatorNode, number][] = [[wave("sawtooth", filter, 0.34), 1], [wave("sawtooth", filter, 0.26), 1.008], [wave("square", filter, 0.2), 0.5], [wave("triangle", gain, 0.1), 5.02]];
    return { filter, gain, waves };
  };
  const own = motor(out);
  const side = new StereoPannerNode(context);
  side.connect(out);
  const other = motor(side);
  const [wind, tyres, grass] = [air("bandpass", 0.7), air("bandpass", 7), air("lowpass", 0.6)];
  const to = (param: AudioParam, value: number, soon = 0.05) => param.setTargetAtTime(value, context.currentTime, soon);
  let on = false;
  return {
    set({ speed, go, push, slide, off, near, beside, voice, other: theirs }: Doing) {
      audio(2);
      if (!on) to(out.gain, heardAs(getFeel().sound) * much, 0.12);
      on = true;
      const hz = 62 + 330 * speed ** 0.85 + push * 26;
      for (const [each, times] of own.waves) to(each.frequency, hz * voice * times, 0.04);
      to(own.filter.frequency, 420 + 2600 * speed * (0.35 + 0.65 * go) + push * 1500);
      to(own.gain.gain, 0.2 + 0.24 * go + 0.1 * push);
      for (const [each, times] of other.waves) to(each.frequency, hz * theirs * 1.06 * times, 0.08);
      to(other.filter.frequency, 500 + 1500 * near);
      to(other.gain.gain, 0.2 * near ** 1.5, 0.1);
      to(side.pan, beside * 0.7, 0.1);
      to(wind.filter.frequency, 320 + 900 * speed);
      to(wind.gain.gain, 0.26 * speed ** 2, 0.1);
      to(tyres.filter.frequency, 820 + 340 * speed + random() * 60);
      to(tyres.gain.gain, 0.5 * slide ** 1.4, 0.04);
      to(grass.filter.frequency, 260);
      to(grass.gain.gain, 0.8 * off * min(1, speed * 3), 0.05);
    },
    /** All of it, until it's asked for again. */
    hush() {
      on = false;
      to(out.gain, 0, 0.06);
    },
    close() {
      to(out.gain, 0, 0.03);
      for (const source of sources) source.stop(context.currentTime + 0.3);
      setTimeout(() => press.disconnect(), 400);
    },
  };
}

/*
 * Eight drums made from oscillators and noise, and the desk they go through.
 * Every hit is scheduled on the audio clock and builds what it needs, so the
 * same code plays in the page and draws the picture of a sound.
 */

export type VoiceName = "kick" | "snare" | "clap" | "closed" | "open" | "tom" | "rim" | "bell";
/** Tune in semitones; decay and tone from 0 to 100. */
export type Sound = { tune: number; decay: number; tone: number };
/** Something that has been scheduled, and can still be called off. */
export type Hit = { at: number; cancel: () => void };
export type Kit = { context: BaseAudioContext; noise: AudioBuffer; metal: AudioBuffer; /** Closes the open hat that's ringing. */ choke: ((at: number) => void) | null };

/** The same noise every time, so nothing depends on luck but where in it a hit starts. */
function random(seed: number) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

const NOISE = 1.5;
export function makeKit(context: BaseAudioContext): Kit {
  const { sampleRate } = context;
  const length = Math.round(sampleRate * NOISE);
  const noise = context.createBuffer(1, length, sampleRate);
  const metal = context.createBuffer(1, length, sampleRate);
  const next = random(16);
  const [hiss, ring] = [noise.getChannelData(0), metal.getChannelData(0)];
  // Six square waves that have nothing to do with each other: what a cymbal is, near enough.
  const pitches = [205.3, 304.4, 369.6, 522.7, 541.2, 800.6].map((each) => (each * 1.52) / sampleRate);
  for (let index = 0; index < length; index += 1) {
    hiss[index] = next() * 2 - 1;
    let sum = 0;
    for (const pitch of pitches) sum += (index * pitch) % 1 < 0.5 ? 1 : -1;
    ring[index] = sum / 6;
  }
  return { context, noise, metal, choke: null };
}

/** From one end of a dial to the other, each step as much of a change as the last. */
const range = (dial: number, low: number, high: number) => low * (high / low) ** (Math.max(0, Math.min(dial, 100)) / 100);
const up = (semitones: number) => 2 ** (semitones / 12);
const curve = (shape: (x: number) => number) => Float32Array.from({ length: 2049 }, (_, index) => shape((index - 1024) / 1024));
/** Leaning to one side, it adds the even overtones as well as the odd: a small speaker gives those back when it can't reach the note itself. */
const warm = curve((x) => (Math.tanh(x * 3 + 0.35) - Math.tanh(0.35)) / Math.tanh(3));

/** Builds one hit: what it's made of goes to `out`, and is gone when it has rung out. */
function build(kit: Kit, to: AudioNode, at: number, trim: number) {
  const { context } = kit;
  const out = context.createGain();
  out.gain.value = trim;
  out.connect(to);
  const sources: AudioScheduledSourceNode[] = [];
  let left = 0;
  const run = (source: AudioScheduledSourceNode, seconds: number, offset?: number) => {
    sources.push(source);
    left += 1;
    source.onended = () => {
      left -= 1;
      if (!left) out.disconnect();
    };
    if (source instanceof AudioBufferSourceNode) source.start(at, offset ?? 0);
    else source.start(at);
    source.stop(at + seconds);
  };
  /** Up at once and away: the shape of nearly everything that's struck. */
  const fall = (peak: number, seconds: number, attack = 0.001, hold = 0) => {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(peak, at + attack);
    gain.gain.setTargetAtTime(0, at + attack + hold, seconds);
    return gain;
  };
  const tone = (type: OscillatorType, pitch: number, from: number, slide: number, seconds: number) => {
    const oscillator = context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(pitch * from, at);
    if (from !== 1) oscillator.frequency.setTargetAtTime(pitch, at, slide);
    run(oscillator, seconds);
    return oscillator;
  };
  const grain = (buffer: AudioBuffer, seconds: number, rate = 1) => {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.playbackRate.value = rate;
    run(source, seconds, Math.random() * (NOISE - 0.1));
    return source;
  };
  const filter = (type: BiquadFilterType, frequency: number, q = 0.7, gain = 0) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = Math.min(frequency, context.sampleRate / 2.1);
    node.Q.value = q;
    node.gain.value = gain;
    return node;
  };
  const drive = (amount: number) => {
    const [before, shaper, after] = [context.createGain(), context.createWaveShaper(), context.createGain()];
    before.gain.value = amount;
    shaper.curve = warm;
    after.gain.value = 1 / Math.tanh(amount * 3);
    before.connect(shaper).connect(after);
    return { before, after };
  };
  const cancel = () => {
    for (const source of sources) source.onended = null;
    out.disconnect();
    for (const source of sources) source.stop();
  };
  return { out, fall, tone, grain, filter, drive, hit: { at, cancel } satisfies Hit };
}

type Voice = (kit: Kit, to: AudioNode, at: number, hard: number, sound: Sound) => Hit;

const kick: Voice = (kit, to, at, hard, { tune, decay, tone }) => {
  const { out, ...make } = build(kit, to, at, 0.8 * hard);
  const pitch = 49 * up(tune);
  const ring = range(decay, 0.05, 0.4);
  const { before, after } = make.drive(range(tone, 0.24, 1));
  // Two falls at once: a quick one that's heard as the beater, and a slower one that's felt.
  const body = make.tone("sine", pitch, 3.1, 0.026, ring * 7);
  const snap = make.tone("sine", pitch * 2.6, 5, 0.007, 0.09);
  body.connect(make.fall(1, ring, 0.0008, 0.018)).connect(before);
  snap.connect(make.fall(0.75, 0.017, 0.0005)).connect(before);
  after.connect(out);
  make.grain(kit.noise, 0.04).connect(make.filter("bandpass", 3400, 0.8)).connect(make.fall(range(tone, 0.08, 0.6) * hard, 0.0035, 0.0003)).connect(out);
  return make.hit;
};

const snare: Voice = (kit, to, at, hard, { tune, decay, tone }) => {
  const { out, ...make } = build(kit, to, at, 1.05 * hard);
  const ring = range(decay, 0.028, 0.17);
  const { before, after } = make.drive(0.4);
  make.tone("sine", 184 * up(tune), 1.7, 0.012, 0.6).connect(make.fall(0.72, 0.04 + ring * 0.3, 0.0006)).connect(before);
  make.tone("sine", 331 * up(tune), 1.35, 0.01, 0.4).connect(make.fall(0.42, 0.024 + ring * 0.2, 0.0006)).connect(before);
  after.connect(out);
  // The wires: a crack, and then a rattle that's brighter the harder it's hit.
  const wires = make.filter("highpass", range(tone, 700, 2600), 0.6);
  const air = make.filter("peaking", 5200, 0.7, 4);
  const top = make.filter("lowpass", range(tone, 6500, 15000) * (0.55 + hard * 0.45), 0.4);
  const rattle = range(tone, 0.45, 1.25);
  const hiss = make.grain(kit.noise, ring * 8);
  hiss.connect(wires).connect(air).connect(top);
  top.connect(make.fall(rattle * 1.15, ring, 0.0008)).connect(out);
  top.connect(make.fall(rattle * 1.2, 0.007, 0.0004)).connect(out);
  return make.hit;
};

const clap: Voice = (kit, to, at, hard, { tune, decay, tone }) => {
  const { out, ...make } = build(kit, to, at, 2.5 * hard);
  const ring = range(decay, 0.03, 0.2);
  const hands = kit.context.createGain();
  // Several people, never quite together.
  hands.gain.setValueAtTime(0, at);
  for (const [late, loud] of [[0, 0.8], [0.0105, 0.65], [0.0215, 0.85]]) {
    hands.gain.setValueAtTime(loud, at + late + 0.0002);
    hands.gain.setTargetAtTime(0, at + late + 0.001, 0.0042);
  }
  hands.gain.setValueAtTime(1, at + 0.0325);
  hands.gain.setTargetAtTime(0.0, at + 0.034, 0.0095);
  const room = kit.context.createGain();
  room.gain.setValueAtTime(0, at + 0.03);
  room.gain.linearRampToValueAtTime(0.42, at + 0.036);
  room.gain.setTargetAtTime(0, at + 0.036, ring);
  const cup = make.filter("bandpass", 1120 * up(tune), range(tone, 1.9, 0.7));
  const body = make.filter("highpass", range(tone, 420, 900));
  make.grain(kit.noise, 0.05 + ring * 7).connect(cup).connect(body);
  body.connect(hands).connect(out);
  body.connect(room).connect(out);
  return make.hit;
};

/** Both hats are the same cymbals, held together or let go. */
const hat = (ringing: boolean): Voice => (kit, to, at, hard, { tune, decay, tone }) => {
  const { out, ...make } = build(kit, to, at, (ringing ? 1.45 : 1.65) * hard);
  const ring = ringing ? range(decay, 0.05, 0.34) : range(decay, 0.009, 0.06);
  const slight = 1 + (Math.random() - 0.5) * 0.012;
  const seconds = ring * 7 + 0.02;
  const open = kit.context.createGain();
  const high = make.filter("highpass", range(tone, 5200, 9200), 0.8);
  const sheen = make.filter("peaking", 9800, 0.9, 5);
  const metal = kit.context.createGain();
  metal.gain.value = 1.5;
  make.grain(kit.metal, seconds, up(tune) * slight).connect(metal).connect(high);
  const breath = kit.context.createGain();
  breath.gain.value = 0.34;
  make.grain(kit.noise, seconds, up(tune / 2)).connect(breath).connect(high);
  high.connect(sheen);
  sheen.connect(make.fall(0.62, ring, 0.0006)).connect(open);
  sheen.connect(make.fall(0.5, 0.006, 0.0003)).connect(open);
  open.connect(out);
  kit.choke?.(at);
  kit.choke = ringing ? (when) => open.gain.setTargetAtTime(0, Math.max(when, at), 0.006) : null;
  return make.hit;
};

const tom: Voice = (kit, to, at, hard, { tune, decay, tone }) => {
  const { out, ...make } = build(kit, to, at, 0.78 * hard);
  const pitch = 92 * up(tune);
  const ring = range(decay, 0.05, 0.3);
  const { before, after } = make.drive(range(tone, 0.14, 0.7));
  make.tone("sine", pitch, 1.75, 0.036, ring * 7).connect(make.fall(1, ring, 0.001, 0.006)).connect(before);
  make.tone("sine", pitch * 1.58, 1.4, 0.03, ring * 4).connect(make.fall(0.28, ring * 0.45)).connect(before);
  after.connect(out);
  make.grain(kit.noise, 0.09).connect(make.filter("bandpass", range(tone, 500, 2200), 0.7)).connect(make.fall(0.4, 0.008, 0.0004)).connect(out);
  return make.hit;
};

const rim: Voice = (kit, to, at, hard, { tune, decay, tone }) => {
  const { out, ...make } = build(kit, to, at, 0.8 * hard);
  const ring = range(decay, 0.005, 0.03);
  const { before, after } = make.drive(range(tone, 0.3, 1));
  make.tone("sine", 1710 * up(tune), 1.08, 0.003, 0.25).connect(make.fall(0.95, ring, 0.0004)).connect(before);
  make.tone("triangle", 468 * up(tune), 1.2, 0.004, 0.25).connect(make.fall(0.5, ring * 1.3, 0.0004)).connect(before);
  after.connect(make.filter("highpass", 260)).connect(out);
  make.grain(kit.noise, 0.02).connect(make.filter("highpass", 2600)).connect(make.fall(range(tone, 0.2, 0.9), 0.0018, 0.0002)).connect(out);
  return make.hit;
};

const bell: Voice = (kit, to, at, hard, { tune, decay, tone }) => {
  const { out, ...make } = build(kit, to, at, 1.25 * hard);
  const ring = range(decay, 0.04, 0.32);
  const throat = make.filter("bandpass", range(tone, 700, 2100), 0.9);
  const low = make.filter("highpass", 380);
  for (const [pitch, loud] of [[541, 0.55], [806, 0.5]]) {
    const wave = make.tone("square", pitch * up(tune), 1, 0, ring * 7);
    const level = kit.context.createGain();
    level.gain.value = loud;
    wave.connect(level).connect(throat);
  }
  throat.connect(low);
  low.connect(make.fall(0.5, ring, 0.0008)).connect(out);
  low.connect(make.fall(0.7, 0.012, 0.0004)).connect(out);
  return make.hit;
};

const voices: Record<VoiceName, Voice> = { kick, snare, clap, closed: hat(false), open: hat(true), tom, rim, bell };

/** Plays one sound at a moment of the audio clock, from 0.1, barely, to 1, as hard as it goes. */
export function strike(kit: Kit, to: AudioNode, name: VoiceName, at: number, hard: number, sound: Sound): Hit {
  return voices[name](kit, to, at, hard ** 1.5, sound);
}

/** How much of each goes into the room. */
const sends: Record<VoiceName, number> = { kick: 0.05, snare: 0.3, clap: 0.42, closed: 0.1, open: 0.14, tom: 0.26, rim: 0.4, bell: 0.3 };

/** Half a second of a small room with a wooden floor. */
function room(context: BaseAudioContext) {
  const { sampleRate } = context;
  const length = Math.round(sampleRate * 0.5);
  const buffer = context.createBuffer(2, length, sampleRate);
  for (const side of [0, 1]) {
    const next = random(40 + side);
    const data = buffer.getChannelData(side);
    let dull = 0;
    for (let index = 0; index < length; index += 1) {
      const seconds = index / sampleRate;
      // Walls take the top first: what's left of it gets duller as it dies.
      const dullness = Math.min(0.92, 0.35 + seconds * 2.2);
      dull = dull * dullness + (next() * 2 - 1) * (1 - dullness);
      data[index] = seconds < 0.006 ? 0 : dull * Math.exp(-seconds / 0.085) * Math.min(1, (length - index) / 400);
    }
    // The first few walls.
    for (const [ms, loud] of [[7.1, 0.5], [11.7, 0.42], [17.3, 0.33], [23.9, 0.25]]) data[Math.round(((ms + side * 1.3) / 1000) * sampleRate)] += loud * (side ? -1 : 1);
  }
  return buffer;
}

export type Strip = { input: GainNode; level: GainNode; pan: StereoPannerNode; meter: AnalyserNode };

/** Eight strips into a bus: a little saturation, a gentle compressor, the master, and an edge nothing gets past. */
export function makeDesk(context: BaseAudioContext, names: VoiceName[]) {
  const gain = (value: number) => {
    const node = context.createGain();
    node.gain.value = value;
    return node;
  };
  const listen = () => {
    const node = context.createAnalyser();
    node.fftSize = 1024;
    return node;
  };
  const bus = gain(0.62);
  const wet = gain(1);
  const walls = context.createConvolver();
  walls.normalize = true;
  walls.buffer = room(context);
  const floor = context.createBiquadFilter();
  floor.type = "highpass";
  floor.frequency.value = 220;
  wet.connect(floor).connect(walls).connect(gain(0.8)).connect(bus);

  const strips = names.map((name): Strip => {
    const strip = { input: gain(1), level: gain(0), pan: context.createStereoPanner(), meter: listen() };
    strip.input.connect(strip.level).connect(strip.pan).connect(bus);
    strip.pan.connect(strip.meter);
    strip.pan.connect(gain(sends[name])).connect(wet);
    return strip;
  });

  const tape = context.createWaveShaper();
  tape.curve = curve((x) => Math.tanh(x * 1.5) / 1.5);
  const glue = context.createDynamicsCompressor();
  glue.threshold.value = -16;
  glue.knee.value = 14;
  glue.ratio.value = 2.6;
  glue.attack.value = 0.012;
  glue.release.value = 0.14;
  const master = gain(0);
  // The curve is drawn twice as wide as the signal may be, so what's too loud is rounded off instead of cut.
  const edge = context.createWaveShaper();
  edge.curve = curve((x) => {
    const loud = Math.abs(x * 2);
    return Math.sign(x) * (loud < 0.7 ? loud : 0.7 + 0.26 * Math.tanh((loud - 0.7) / 0.26));
  });
  // Below what anyone hears, only the speakers would notice.
  const rumble = context.createBiquadFilter();
  rumble.type = "highpass";
  rumble.frequency.value = 27;
  bus.connect(rumble).connect(tape).connect(glue).connect(gain(1)).connect(master).connect(gain(0.5)).connect(edge).connect(context.destination);

  const split = context.createChannelSplitter(2);
  edge.connect(split);
  const meters = [listen(), listen()];
  meters.forEach((meter, side) => split.connect(meter, side));
  return { strips, master, meters };
}
export type Desk = ReturnType<typeof makeDesk>;

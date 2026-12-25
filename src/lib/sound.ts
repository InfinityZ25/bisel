import { feelOf, getFeel, onFeel } from "./feel.js";

/** What a sound is for, not what it sounds like: that's up to the kit. */
export type SoundName =
  | "tap" | "press" | "release" | "on" | "off" | "tick" | "detent"
  | "open" | "close" | "slide" | "pop" | "drop" | "whoosh"
  | "good" | "bad" | "warn" | "notice" | "coin" | "sparkle" | "level"
  | "thud" | "boom" | "alarm" | "count" | "go";

export type SoundOptions = {
  /** Against the rest, from 0 to 1. Softer is duller too, as it is when a hand does it. */
  volume?: number;
  /** Semitones up or down. A figure that climbs, or a combo, can climb with it. */
  pitch?: number;
  /** Where it comes from, from -1, left, to 1, right. Or the element that makes it, wherever it is on the screen. */
  from?: number | Element | null;
  /** Milliseconds from now. */
  delay?: number;
  /** Made of something else than the rest, this once. */
  kit?: SoundKit;
};

export type SoundKit = "felt" | "glass" | "wood" | "metal" | "arcade";

/**
 * What something struck is made of. Every solid thing rings in a few modes at
 * once, each with its own pitch, strength and time to die away, and those are
 * what tells glass from wood. Three figures a mode: times the lowest, how
 * strong, and the seconds it takes to fall by nine decibels.
 */
type Material = {
  /** The lowest mode at pitch 0, in hertz. */
  hz: number;
  modes: number[];
  /** The first contact, which is noise: where it's strongest, in hertz, how narrow, how long and how loud. */
  knock: [hz: number, narrow: number, long: number, loud: number];
  /** Seconds until it's at its loudest. Soft things take longer. */
  soft: number;
  /** Semitones above its pitch that a blow starts at, for an instant: struck hard, a thing is stretched. */
  bend: number;
  /** Holds each figure of the noise for so many samples, as an old chip does. */
  coarse?: number;
};

const materials: Record<SoundKit, Material> = {
  // A mallet wound in wool, on a short bar.
  felt: { hz: 330, modes: [1, 1, 0.13, 2, 0.24, 0.07, 3.01, 0.1, 0.045, 5.2, 0.035, 0.02], knock: [700, 0.7, 0.006, 0.5], soft: 0.003, bend: 0.6 },
  // A thin bowl. The two lowest are a hair apart, so it shimmers.
  glass: { hz: 1040, modes: [1, 1, 0.24, 1.0045, 0.6, 0.2, 2.32, 0.42, 0.13, 4.25, 0.26, 0.07, 6.63, 0.13, 0.035], knock: [5200, 1.2, 0.0014, 0.55], soft: 0.0006, bend: 0 },
  // A bar of rosewood over a tube, tuned as a marimba's.
  wood: { hz: 415, modes: [1, 1, 0.06, 2.6, 0.18, 0.025, 3.93, 0.4, 0.022, 9.2, 0.14, 0.009], knock: [1900, 1.1, 0.004, 0.75], soft: 0.0007, bend: 1.2 },
  // Turned steel: stiff, so its modes agree with nobody.
  metal: { hz: 590, modes: [1, 0.85, 0.1, 1.48, 0.3, 0.09, 2.756, 0.62, 0.14, 5.404, 0.4, 0.085, 8.93, 0.18, 0.04], knock: [3600, 1.6, 0.0022, 0.7], soft: 0.0004, bend: 0.3 },
  // A square wave, built from its odd harmonics so that none of them folds back.
  arcade: { hz: 523, modes: [1, 1, 0.075, 3, 0.33, 0.07, 5, 0.2, 0.06, 7, 0.13, 0.05, 9, 0.09, 0.04], knock: [2400, 0.6, 0.002, 0.2], soft: 0.0015, bend: 0, coarse: 7 },
};

/** Milliseconds from the start, semitones, how strong, how long against the material's own, and semitones it slides from. */
type Hit = [at: number, pitch: number, loud: number, long: number, slide?: number];
/** Moving air: when, from what pitch to what in hertz, how narrow, the milliseconds it takes to come and to go, and how loud. Under 0.5 narrow it has no pitch, only depth. */
type Air = [at: number, from: number, to: number, narrow: number, rise: number, fall: number, loud: number];
/** What you feel more than hear: where it ends in hertz, how many semitones it falls to get there, how long, and how loud. */
type Weight = [hz: number, falls: number, long: number, loud: number];

/** Every name as something that happens, whatever it happens to: how loud it should be to an ear, in decibels against the loudest, and what makes it. */
const scores: Record<SoundName, [level: number, hits: Hit[], airs?: Air[], weight?: Weight]> = {
  tap: [-9, [[0, 3, 1, 0.3]]],
  press: [-8, [[0, -7, 1, 0.24]], [[0, 520, 260, 0.4, 1, 8, 0.7]]],
  release: [-11, [[0, 2, 1, 0.16]]],
  on: [-6, [[0, 0, 0.7, 0.35], [68, 7, 1, 0.75]]],
  off: [-7, [[0, 7, 0.7, 0.3], [68, 0, 1, 0.45]]],
  tick: [-13, [[0, 15, 1, 0.1]]],
  detent: [-12, [[0, 10, 1, 0.12], [0, -12, 0.5, 0.16]]],
  open: [-8, [[24, 0, 0.55, 0.5, -4], [92, 7, 0.8, 0.8, -3]], [[0, 420, 2100, 1.1, 105, 40, 0.5]]],
  close: [-9, [[0, 7, 0.55, 0.35, 3], [84, -5, 1, 0.5, 4]], [[0, 1900, 380, 1.1, 30, 45, 0.5]]],
  slide: [-14, [[70, -5, 0.16, 0.2]], [[0, 900, 1500, 1.3, 48, 28, 1]]],
  pop: [-7, [[0, 5, 1, 0.32, -15]]],
  drop: [-7, [[0, -9, 1, 0.55], [96, -7, 0.34, 0.4], [152, -6, 0.13, 0.3]], [[0, 520, 220, 0.4, 1, 14, 0.8]]],
  whoosh: [-8, [], [[0, 260, 2600, 0.9, 170, 70, 1], [120, 1500, 340, 0.7, 60, 90, 0.7]]],
  good: [-5, [[0, 0, 0.75, 0.8], [104, 7, 1, 1.3], [104, 12, 0.4, 1.1]]],
  bad: [-6, [[0, -4, 1, 0.55], [0, -3.6, 0.7, 0.5], [128, -8, 1, 0.8], [128, -7.6, 0.7, 0.7]]],
  warn: [-6, [[0, 4, 1, 0.5], [0, 10, 0.4, 0.4], [150, 4, 1, 0.8], [150, 10, 0.4, 0.6]]],
  notice: [-8, [[0, 5, 0.4, 0.5], [62, 12, 1, 1.2]]],
  coin: [-6, [[0, 14, 0.75, 0.4], [62, 19, 1, 1.3], [62, 31, 0.18, 0.6]]],
  sparkle: [-10, [[0, 12, 0.9, 0.5], [44, 19, 0.8, 0.5], [92, 16, 0.7, 0.5], [146, 24, 0.75, 0.55], [206, 21, 0.5, 0.5], [272, 28, 0.5, 0.6], [350, 31, 0.36, 0.7]]],
  level: [-3, [[0, 0, 0.8, 0.8], [92, 4, 0.8, 0.8], [184, 7, 0.85, 0.9], [276, 12, 1, 1.7], [276, 16, 0.5, 1.5], [276, 7, 0.45, 1.3]]],
  thud: [-4, [[0, -12, 0.5, 0.45]], [[0, 1300, 170, 0.3, 1, 26, 1]], [56, 14, 0.08, 1]],
  boom: [0, [], [[0, 4200, 130, 0.3, 2, 210, 1.1], [30, 800, 90, 0.3, 40, 330, 0.8]], [41, 19, 0.24, 1.1]],
  alarm: [-4, [[0, 9, 1, 1], [165, 3, 1, 1], [330, 9, 1, 1], [495, 3, 1, 1.4]]],
  count: [-6, [[0, 0, 1, 0.9], [0, 12, 0.22, 0.6]]],
  go: [-3, [[0, 12, 1, 1.7], [0, 7, 0.45, 1.4], [0, 19, 0.3, 1.1]]],
};

const { PI, exp, random, min, max } = Math;
const semitones = (count: number) => 2 ** (count / 12);
/** How often the slow things in a sound are worked out again, in samples. */
const STEP = 32;

/** One mode, ringing and dying away. A pointer going round instead of a sine looked up for every sample. */
function ring(out: Float32Array, rate: number, start: number, hz: number, loud: number, long: number, soft: number, slide: number, glide: number) {
  if (hz > min(15000, rate * 0.45)) return;
  const dies = exp(-1 / (long * rate));
  const end = min(out.length, start + (6 * long + soft) * rate);
  const rise = soft * rate;
  let [sine, cosine, turn, lean] = [0, loud, 1, 0];
  for (let at = start; at < end; at++) {
    const gone = at - start;
    if (gone % STEP === 0 && (gone === 0 || slide)) {
      const angle = (2 * PI * hz * semitones(slide * exp(-gone / (glide * rate)))) / rate;
      [turn, lean] = [Math.cos(angle) * dies, Math.sin(angle) * dies];
    }
    out[at] += gone < rise ? (sine * gone) / rise : sine;
    [sine, cosine] = [sine * turn + cosine * lean, cosine * turn - sine * lean];
  }
}

/** Noise through a filter that moves. */
function blow(out: Float32Array, rate: number, [at, from, to, narrow, rise, fall, loud]: Air, coarse = 1) {
  const [start, up, down] = [at, rise, fall].map((time) => (time * rate) / 1000);
  const whole = up + down * 6;
  let [one, two, noise, a, b, c] = [0, 0, 0, 0, 0, 0];
  for (let gone = 0; gone < whole && start + gone < out.length; gone++) {
    if (gone % STEP === 0) {
      const g = Math.tan((PI * from * (to / from) ** min(1, gone / (up + down * 1.5))) / rate);
      a = 1 / (1 + g * (g + 1 / max(0.5, narrow)));
      b = g * a;
      c = g * b;
    }
    if (gone % coarse < 1) noise = random() * 2 - 1;
    const high = noise - two;
    const band = a * one + b * high;
    const low = two + b * one + c * high;
    one = 2 * band - one;
    two = 2 * low - two;
    const swell = gone < up ? Math.sin((PI * gone) / up / 2) ** 2 : exp((up - gone) / down);
    out[(start + gone) | 0] += (narrow < 0.5 ? low : band * 1.6) * swell * loud * 1.5;
  }
}

/** As far as a sound may swing on its own, before the room and the compressor. */
const LOUDEST = 0.5;

/**
 * Works a sound out, a sample at a time. Then it's made as loud as it should
 * be to an ear, which hears little of what's low and little of what's short:
 * so no name jumps out of its kit, and no kit out of the five.
 */
export function drawSound(name: SoundName, made: SoundKit, rate: number): Float32Array<ArrayBuffer> {
  const { hz, modes, knock, soft, bend, coarse } = materials[made];
  const [level, hits, airs = [], weight] = scores[name];
  const lasts = max(
    ...hits.map(([at, , , long]) => at / 1000 + soft + 6 * long * max(...modes.filter((_, index) => index % 3 === 2))),
    ...airs.map(([at, , , , rise, fall]) => (at + rise + fall * 6) / 1000),
    weight ? weight[2] * 8 : 0,
  );
  const out = new Float32Array(Math.ceil(lasts * rate) + STEP);
  for (const [at, pitch, loud, long, slide = 0] of hits) {
    const start = Math.round((at * rate) / 1000);
    // A little different every time, as it is when a hand does it.
    const own = semitones(pitch + (random() - 0.5) * 0.1);
    for (let mode = 0; mode < modes.length; mode += 3) ring(out, rate, start, hz * own * modes[mode], loud * modes[mode + 1] * (0.88 + random() * 0.24), modes[mode + 2] * long, soft, slide || bend, slide ? 0.022 : 0.006);
    const [middle, narrow, lasting, much] = knock;
    blow(out, rate, [at, middle * own ** 0.4, middle * own ** 0.4, narrow, 0.3, lasting * 1000, much * loud], coarse);
  }
  for (const air of airs) blow(out, rate, air, coarse);
  if (weight) {
    const [low, falls, long, loud] = weight;
    ring(out, rate, 0, low, loud * 1.4, long, 0.002, falls, long * 0.4);
    // Small speakers can't move that slowly. Pressed against its limits it has overtones they can, and the ear adds the rest.
    for (let at = 0; at < out.length; at++) out[at] = Math.tanh(out[at] * 1.8);
  }
  // Away with what isn't heard and only pushes the speaker out. Meanwhile, how loud it is and how high it goes.
  let [before, still, deaf, deafer, heard, loudest, highest] = [0, 0, 0, 0, 0, 0, 0];
  const [stays, dull, slow] = [exp((-2 * PI * 24) / rate), 1 - exp((-2 * PI * 260) / rate), 1 - exp(-1 / (0.05 * rate))];
  for (let at = 0; at < out.length; at++) {
    still = stays * (still + out[at] - before);
    before = out[at];
    out[at] = still;
    deaf += (still - deaf) * dull;
    deafer += (still - deaf - deafer) * dull;
    heard += ((still - deaf - deafer) ** 2 - heard) * slow;
    loudest = max(loudest, heard);
    highest = max(highest, Math.abs(still));
  }
  const much = min((10 ** (level / 20) * 0.16) / Math.sqrt(loudest), (2.2 * LOUDEST) / highest);
  const fade = rate * 0.006;
  // What would swing too far is rounded off instead of turned down: a knock on wood is nearly all peak.
  for (let at = 0; at < out.length; at++) out[at] = LOUDEST * Math.tanh((out[at] * much) / LOUDEST) * min(1, at / 24, (out.length - 1 - at) / fade);
  return out;
}

let kit: SoundKit = "felt";
/** What everything sounds as if it were made of. */
export function setSoundKit(next: SoundKit) {
  kit = next;
}
/** What everything sounds as if it were made of now. */
export const getSoundKit = () => kit;

type Desk = { context: AudioContext; /** What everything goes through, and how loud it is. */ into: GainNode };
let desk: Desk | null = null;
/** The ear hears twice as loud where there's four times as much. And at its loudest it leaves room for a few at once. */
const heardAs = (share: number) => 0.76 * min(1, max(0, share)) ** 1.7;

/** One small room, the same for all: bare walls three metres apart, worked out as noise that dies away and gets duller. */
function room(context: AudioContext) {
  const { sampleRate: rate } = context;
  const echo = context.createBuffer(2, rate * 0.32, rate);
  for (const side of [0, 1]) {
    const data = echo.getChannelData(side);
    let dull = 0;
    for (let at = 0; at < data.length; at++) {
      const time = at / rate;
      dull += (random() * 2 - 1 - dull) * (0.75 * exp(-time * 9) + 0.06);
      data[at] = dull * exp(-time * 17) * min(1, time / 0.004);
    }
    // The walls themselves, before their echoes run together.
    for (const wall of [0.0071, 0.0113, 0.0178]) data[((wall + side * 0.0013) * rate) | 0] += 0.55 * exp(-wall * 40);
  }
  const walls = context.createConvolver();
  walls.buffer = echo;
  return walls;
}

const gestures = ["pointerdown", "pointerup", "touchend", "click", "keydown"];
let quiet: ReturnType<typeof setTimeout> | undefined;
/** Until when there's something to be heard, by the context's clock. */
let busy = 0;

/** Awake for as long as there's something to hear, and a little longer. Asleep it takes no battery, and the tab doesn't say it's playing. */
function keepAwake(until: number) {
  busy = max(busy, until);
  clearTimeout(quiet);
  quiet = setTimeout(() => {
    const context = desk?.context;
    if (context && context.currentTime > busy) void context.suspend();
    else keepAwake(0);
  }, 8000);
}

/** When the page has nothing else to do. */
const whenIdle = (work: () => void) => void (typeof requestIdleCallback === "function" ? requestIdleCallback(work, { timeout: 900 }) : setTimeout(work, 120));

/**
 * The desk takes a while to put together, and the first sound of all is the one
 * they judge it by. So for whoever has the sound on it's done beforehand: once
 * they've touched the page, which a browser waits for, and it has a moment.
 */
const readied = /* @__PURE__ */ (() => {
  if (typeof document === "undefined") return;
  const first = new AbortController();
  for (const gesture of gestures)
    addEventListener(gesture, () => {
      // A finger only counts once it's lifted.
      if (!touched()) return;
      first.abort();
      if (early && performance.now() - early.at < 600) sound(early.name, early.options);
      else if (getFeel().sound) whenIdle(made);
    }, { capture: true, passive: true, signal: first.signal });
  return first;
})();
/** What the very first finger asked for as it came down, when the page couldn't be heard yet. */
let early: { name: SoundName; options: SoundOptions; at: number } | undefined;

function made(): Desk | null {
  if (desk || typeof AudioContext === "undefined") return desk;
  readied?.abort();
  // On a phone: along with whatever music is on, and silent when the phone is.
  const session = (navigator as { audioSession?: { type: string } }).audioSession;
  if (session) session.type = "ambient";
  const context = new AudioContext({ latencyHint: "interactive" });
  const [into, wet, out, press] = [context.createGain(), context.createGain(), context.createGain(), context.createDynamicsCompressor()];
  // It only leans on what's too much at once. One sound alone passes under it.
  Object.entries({ threshold: -14, knee: 10, ratio: 8, attack: 0.002, release: 0.14 }).forEach(([name, value]) => (press[name as "ratio"].value = value));
  wet.gain.value = 0.34;
  out.gain.value = 0.84;
  into.connect(press);
  into.connect(wet).connect(room(context)).connect(press);
  press.connect(out).connect(context.destination);
  const louder = () => into.gain.setTargetAtTime(heardAs(getFeel().sound), context.currentTime, 0.02);
  into.gain.value = heardAs(getFeel().sound);
  onFeel(louder);
  // A browser only lets a page be heard from inside a press, and a phone that rang takes it away again.
  const wake = () => {
    if (context.state !== "running" && busy > context.currentTime) void context.resume();
  };
  for (const gesture of gestures) addEventListener(gesture, wake, { capture: true, passive: true });
  // What goes on, like an engine, holds its breath while nobody's looking.
  document.addEventListener("visibilitychange", () => (document.hidden ? void context.suspend() : wake()));
  return (desk = { context, into });
}

/**
 * The one audio context of the page, for sounds of your own. It falls asleep a
 * while after the last thing Bisel plays, so say for how many seconds you'll be
 * heard, and again if you go on. How loud is up to you: `getFeel().sound` is
 * what the reader chose. null where there's no sound at all.
 */
export function audio(seconds = 0): AudioContext | null {
  const context = made()?.context ?? null;
  if (!context) return null;
  keepAwake(context.currentTime + seconds);
  if (context.state !== "running") void context.resume();
  return context;
}

/** Each sound is worked out three ways, so that no two in a row are quite the same. The first when it's asked for, and the others when there's time. */
const kept = new Map<string, AudioBuffer[]>();
let turn = 0;
function cut(context: AudioContext, name: SoundName, made: SoundKit) {
  const key = `${made} ${name}`;
  let ways = kept.get(key);
  if (!ways) {
    kept.set(key, (ways = []));
    const all = ways;
    const work = () => {
      const samples = drawSound(name, made, context.sampleRate);
      const buffer = context.createBuffer(1, samples.length, context.sampleRate);
      buffer.copyToChannel(samples, 0);
      if (all.push(buffer) < 3) whenIdle(work);
    };
    work();
  }
  return ways[turn++ % ways.length];
}

/** How many can be heard at once. One more, and the oldest makes way. */
const VOICES = 14;
let voices: { gain: GainNode; ends: number }[] = [];
const latest = new Map<string, number>();

/** Where something is, from side to side. Never all the way: nobody wants a click in one ear. */
const sideOf = (from: SoundOptions["from"]) => {
  if (!from) return 0;
  if (typeof from !== "number") {
    const box = from.getBoundingClientRect();
    from = ((box.left + box.width / 2) / innerWidth) * 2 - 1;
  }
  return min(1, max(-1, from)) * 0.7;
};

function strike(context: AudioContext, into: AudioNode, name: SoundName, { volume = 1, pitch = 0, from, delay = 0, kit: made = kit }: SoundOptions) {
  const at = context.currentTime + delay / 1000;
  // Twenty things that land together are one sound, not twenty times as loud.
  if (Math.abs(at - (latest.get(made + name) ?? -1)) < 0.018) return;
  latest.set(made + name, at);
  const [source, gain, side] = [context.createBufferSource(), context.createGain(), context.createStereoPanner()];
  source.buffer = cut(context, name, made);
  source.playbackRate.value = semitones(pitch + (random() - 0.5) * 0.16);
  gain.gain.value = min(1, volume) ** 1.3 * (0.94 + random() * 0.12);
  side.pan.value = sideOf(from);
  source.connect(gain).connect(side);
  if (volume < 0.95) {
    const dull = context.createBiquadFilter();
    dull.frequency.value = min(context.sampleRate * 0.45, 900 * 20 ** volume);
    side.connect(dull).connect(into);
  } else side.connect(into);
  source.start(at);
  const ends = at + source.buffer.duration / source.playbackRate.value;
  voices = voices.filter((voice) => voice.ends > context.currentTime);
  if (voices.length >= VOICES) voices.shift()!.gain.gain.setTargetAtTime(0, context.currentTime, 0.008);
  voices.push({ gain, ends });
  keepAwake(ends + 0.4);
}

/** Whether the page may be heard yet. Before anyone has touched it a sound would wait, and all of them come out at the first press. */
const touched = () => (navigator.userActivation?.hasBeenActive ?? true) || desk?.context.state === "running";

/** How late a sound may be, in milliseconds, when all of it has to wake first. A phone takes its time. */
const WAKES = 320;

/** Makes a sound, if whoever's there has the sound on. Nothing is downloaded: it's worked out here. */
export function sound(name: SoundName, options: SoundOptions = {}) {
  if (!feelOf("sound") || options.volume === 0) return;
  if (!touched()) return void (early = { name, options, at: performance.now() });
  const now = made();
  if (!now) return;
  const { context, into } = now;
  if (context.state === "running") return strike(context, into, name, options);
  // It takes a moment to wake. If it takes longer than that, the moment has passed.
  const asked = performance.now();
  keepAwake(context.currentTime + 0.5);
  void context.resume().then(() => performance.now() - asked < WAKES && strike(context, into, name, options));
  // And meanwhile it's worked out.
  cut(context, name, options.kit ?? kit);
}

export type Hum = { /** How far along it is, from 0 to 1: it rises and swells with it. */ set: (value: number) => void; stop: () => void };

type Held = {
  /** The voices, each against the lowest. */
  waves: [shape: OscillatorType, times: number, loud: number][];
  hz: number;
  /** Semitones from 0 to 1. */
  rises: number;
  /** The filter over it all, shut and open. */
  dull: [number, number, narrow: number];
  /** How often it beats in a second, at 0 and at 1, and how deep. */
  beats: [number, number, number];
  noise: number;
  loud: number;
};
const held: Record<"charge" | "engine" | "wind" | "drone", Held> = {
  charge: { waves: [["sawtooth", 1, 0.5], ["sawtooth", 1.007, 0.5], ["sine", 0.5, 0.7]], hz: 82, rises: 26, dull: [260, 3200, 3], beats: [5, 19, 0.3], noise: 0.02, loud: 0.1 },
  engine: { waves: [["sawtooth", 1, 0.6], ["sawtooth", 0.5, 0.7], ["square", 1.503, 0.22]], hz: 46, rises: 20, dull: [190, 1300, 1.4], beats: [11, 37, 0.55], noise: 0.1, loud: 0.16 },
  wind: { waves: [], hz: 1, rises: 0, dull: [240, 1500, 2.2], beats: [0.13, 0.4, 0.4], noise: 1, loud: 0.42 },
  drone: { waves: [["triangle", 1, 0.7], ["triangle", 1.5, 0.35], ["sawtooth", 2.006, 0.16], ["sine", 0.5, 0.5]], hz: 98, rises: 0, dull: [240, 1500, 0.8], beats: [0.21, 0.5, 0.28], noise: 0.03, loud: 0.17 },
};

/** A sound that goes on for as long as something does: a button being held, an engine, a slider under the hand. Always stop it. */
export function hum(kind: "charge" | "engine" | "wind" | "drone" = "charge"): Hum {
  const now = feelOf("sound") && touched() ? made() : null;
  if (!now) return { set: () => {}, stop: () => {} };
  const { context } = now;
  const { waves, hz, rises, dull: [shut, open, narrow], beats: [slow, fast, deep], noise, loud } = held[kind];
  const { sampleRate: rate } = context;
  const [filter, beat, out, beater, depth] = [context.createBiquadFilter(), context.createGain(), context.createGain(), context.createOscillator(), context.createGain()];
  filter.type = waves.length ? "lowpass" : "bandpass";
  filter.Q.value = narrow;
  out.gain.value = 0;
  beat.gain.value = 1 - deep / 2;
  depth.gain.value = deep / 2;
  beater.connect(depth).connect(beat.gain);
  filter.connect(beat).connect(out).connect(now.into);
  const sources: (OscillatorNode | AudioBufferSourceNode)[] = [beater];
  const voicesOfIt = waves.map(([type, times, share]) => {
    const [wave, gain] = [context.createOscillator(), context.createGain()];
    wave.type = type;
    wave.frequency.value = hz * times;
    gain.gain.value = share;
    wave.connect(gain).connect(filter);
    sources.push(wave);
    return wave;
  });
  if (noise) {
    const [air, gain] = [context.createBufferSource(), context.createGain()];
    air.buffer = context.createBuffer(1, rate * 2, rate);
    const data = air.buffer.getChannelData(0);
    for (let at = 0; at < data.length; at++) data[at] = random() * 2 - 1;
    air.loop = true;
    gain.gain.value = noise;
    air.connect(gain).connect(filter);
    sources.push(air);
  }
  sources.forEach((source) => source.start());
  if (context.state !== "running") void context.resume();
  let going = true;
  // The clock never gets there while it goes on.
  busy = Infinity;
  const to = (param: AudioParam, value: number, soon = 0.05) => param.setTargetAtTime(value, context.currentTime, soon);
  const set = (value: number) => {
    if (!going) return;
    const far = min(1, max(0, value));
    voicesOfIt.forEach((wave) => to(wave.detune, far * rises * 100));
    to(filter.frequency, shut * (open / shut) ** far);
    to(beater.frequency, slow * (fast / slow) ** far);
    to(out.gain, loud * (0.4 + 0.6 * far));
  };
  filter.frequency.value = shut;
  beater.frequency.value = slow;
  set(0);
  humming++;
  return {
    set,
    stop() {
      if (!going) return;
      going = false;
      // Let go, it runs down.
      voicesOfIt.forEach((wave) => to(wave.detune, -500, 0.12));
      to(filter.frequency, shut, 0.06);
      to(out.gain, 0, 0.07);
      sources.forEach((source) => source.stop(context.currentTime + 0.5));
      if (--humming) return;
      busy = context.currentTime + 0.6;
      keepAwake(busy);
    },
  };
}
let humming = 0;

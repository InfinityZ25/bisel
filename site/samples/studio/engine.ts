/*
 * The clock. Hits are written on the audio clock a tenth of a second before
 * they sound, so a busy page can't make one late, and everything that's drawn
 * waits until the same clock says it's being heard.
 */
import { gainOf, STEPS, type Channel, type Pattern, type Slot, type Track } from "./data.js";
import { makeDesk, makeKit, strike, type Desk, type Hit, type Kit } from "./kit.js";

/** A step being heard, and how hard each track is hit in it. */
export type Heard = { at: number; step: number; bar: number; slot: Slot; hits: number[] };
/** From 0 to 1 for each strip, and both sides of the master. */
export type Levels = { strips: number[]; master: [number, number] };
type Listeners = { onStep: (heard: Heard) => void; onLevels: (levels: Levels) => void };

const AHEAD = 0.1;
/** A page out of sight is only woken once a second. */
const AHEAD_HIDDEN = 1.6;
/** How much of its scale a meter falls in a second. */
const FALL = 0.95;

export const stepSeconds = (tempo: number) => 60 / tempo / 4;
/** Every other step comes late by this much: 50 % is straight, 66 % a triplet. */
export const lateness = (step: number, { tempo, swing }: Pick<Pattern, "tempo" | "swing">) => (step % 2 ? (swing / 50 - 1) * stepSeconds(tempo) : 0);
export const heardOn = (channels: Channel[], track: number) => !channels[track].mute && (channels[track].solo || !channels.some((each) => each.solo));

export function makeEngine(tracks: Track[], { onStep, onLevels }: Listeners) {
  let context: AudioContext | null = null;
  let kit: Kit | null = null;
  let desk: Desk | null = null;
  let patterns: Pattern[] = [];
  let channels: Channel[] = [];
  let master = 0;

  let slot: Slot = "a";
  let queued: Slot | null = null;
  let timer = 0;
  let next = { step: 0, bar: 1, at: 0 };
  let hits: Hit[] = [];
  let coming: Heard[] = [];

  /** What a strip lets through, with its mute and everybody's solos. */
  const through = (index: number) => (heardOn(channels, index) ? gainOf(channels[index].level) : 0);
  const apply = (instant: boolean) => {
    if (!context || !desk) return;
    const set = (param: AudioParam, value: number) => {
      if (instant) param.value = value;
      // Straight to a new value would click. This is a slide too short to hear.
      else param.setTargetAtTime(value, context!.currentTime, 0.012);
    };
    desk.strips.forEach((strip, index) => {
      set(strip.level.gain, through(index));
      set(strip.pan.pan, channels[index].pan / 50);
    });
    set(desk.master.gain, gainOf(master));
  };

  /** Browsers only let a page be heard once it's been pressed, so nothing is built until then. */
  const wake = () => {
    if (!context) {
      const session = (navigator as { audioSession?: { type: string } }).audioSession;
      // An instrument is heard with the phone's bell switched off, like music.
      if (session) session.type = "playback";
      context = new AudioContext({ latencyHint: "interactive" });
      kit = makeKit(context);
      desk = makeDesk(context, tracks.map((track) => track.id));
      apply(true);
    }
    if (context.state !== "running") void context.resume();
    quiet = 0;
    look();
    return context;
  };

  const schedule = () => {
    if (!context || !kit || !desk) return;
    const now = context.currentTime;
    // Held up for longer than was written ahead: it goes on from here, not in a rush to catch up.
    if (next.at < now - 0.05) next.at = now + 0.02;
    while (next.at < now + (document.hidden ? AHEAD_HIDDEN : AHEAD)) {
      if (next.step === 0 && queued) {
        slot = queued;
        queued = null;
      }
      const pattern = patterns.find((each) => each.slot === slot)!;
      const at = Math.max(now, next.at + lateness(next.step, pattern));
      const hard = pattern.tracks.map((steps, index) => (heardOn(channels, index) ? steps[next.step] : 0));
      hard.forEach((each, index) => each && hits.push(strike(kit!, desk!.strips[index].input, tracks[index].id, at, each, channels[index])));
      coming.push({ at, step: next.step, bar: next.bar, slot, hits: hard });
      const last = next.step === STEPS - 1;
      next = { step: last ? 0 : next.step + 1, bar: next.bar + (last ? 1 : 0), at: next.at + stepSeconds(pattern.tempo) };
    }
    hits = hits.filter((hit) => hit.at > now);
  };

  // What's drawn: the step that's being heard, and the levels, falling.
  let frame = 0;
  let drawn = 0;
  let quiet = 0;
  const shown = Array.from({ length: tracks.length + 2 }, () => 0);
  let read: { at: number; peaks: number[] }[] = [];
  const samples = new Float32Array(1024);
  const peak = (meter: AnalyserNode) => {
    meter.getFloatTimeDomainData(samples);
    let most = 0;
    for (const each of samples) if (Math.abs(each) > most) most = Math.abs(each);
    // 42 dB from top to bottom.
    return most < 0.001 ? 0 : Math.max(0, Math.min(1 + (20 * Math.log10(most)) / 42, 1));
  };
  const tick = (time: number) => {
    frame = 0;
    if (!context || !desk) return;
    const now = context.currentTime - (context.outputLatency || context.baseLatency || 0);
    let latest: Heard | undefined;
    while (coming.length && coming[0].at <= now) latest = coming.shift();
    if (latest) onStep(latest);

    read.push({ at: context.currentTime, peaks: [...desk.strips.map((strip) => peak(strip.meter)), ...desk.meters.map(peak)] });
    while (read.length > 1 && read[1].at <= now) read.shift();
    const by = drawn ? Math.min((time - drawn) / 1000, 0.1) * FALL : 0;
    drawn = time;
    read[0].peaks.forEach((each, index) => (shown[index] = Math.max(each, shown[index] - by, 0)));
    onLevels({ strips: shown.slice(0, tracks.length), master: [shown[tracks.length], shown[tracks.length + 1]] });
    quiet = timer || shown.some(Boolean) ? 0 : quiet + 1;
    // At rest for a second, there's nothing to draw.
    if (quiet < 60) look();
    else {
      drawn = 0;
      read = [];
    }
  };
  const look = () => {
    frame ||= requestAnimationFrame(tick);
  };
  const onHide = () => timer && schedule();
  document.addEventListener("visibilitychange", onHide);

  return {
    wake,
    /** A press that came before the page was allowed to sound is allowed now. */
    unlock() {
      if (context && context.state !== "running") void context.resume();
    },
    load(to: Pattern[]) {
      patterns = to;
    },
    mix(to: Channel[], level: number) {
      if (to === channels && level === master) return;
      [channels, master] = [to, level];
      apply(false);
    },
    /** Hits one sound by hand. */
    hit(track: number, hard: number) {
      const { currentTime } = wake();
      strike(kit!, desk!.strips[track].input, tracks[track].id, currentTime + 0.002, hard, channels[track]);
    },
    play(from: Slot) {
      const { currentTime } = wake();
      clearInterval(timer);
      slot = from;
      queued = null;
      next = { step: 0, bar: 1, at: currentTime + 0.06 };
      timer = window.setInterval(schedule, 25);
      schedule();
    },
    /** What's ringing rings out. What hasn't sounded yet never does. */
    stop() {
      clearInterval(timer);
      timer = 0;
      const now = context?.currentTime ?? 0;
      for (const hit of hits) if (hit.at > now) hit.cancel();
      [hits, coming, queued] = [[], [], null];
    },
    /** Another pattern from the next bar, or null to stay with this one. */
    queue(to: Slot | null) {
      queued = to;
    },
    close() {
      clearInterval(timer);
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", onHide);
      void context?.close();
      context = null;
    },
  };
}
export type Engine = ReturnType<typeof makeEngine>;

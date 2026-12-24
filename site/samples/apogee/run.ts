import { glimpse, turnOf, type Day, type Entry, type Order } from "./day.js";
import { START } from "./ground.js";
import type { Left } from "./left.js";
import { createMission, type Mission } from "./mission.js";
import { tend } from "./robot.js";
import { rocketOf, rockets, type Rocket } from "./rockets.js";
import { stations as all, type Station } from "./stations.js";

/* The day as it goes by: one loop that moves it on, tells whoever draws every frame, and asks React four times a second, or on each new second of the count. It stops when nothing moves. */

export type Pace = 1 | 4 | 16;
/** What React draws from. A new one each time there's something to say. */
export type Shown = {
  mission: Mission;
  day: Day;
  stations: Station[];
  cleared: boolean;
  /** Seconds of the day in one of ours, right now. */
  rate: number;
  /** Stopped, to be looked at: by the address, or because someone left it here the last time. */
  still: "sent" | "left" | null;
  /** How someone else's went, when this is a day they sent. */
  theirs: Theirs | null;
};
export type Theirs = { ended: "orbit" | "lost" | "scrubbed"; /** What was left in the tank, in per cent, or how long it lasted, in seconds. */ much: number };
export type Setup = { rocket: Rocket; seed: number; cargo?: number; gentle?: boolean; theirs?: Theirs };
export type Run = ReturnType<typeof createRun>;

/** How long the last of a flight is still worth watching, in our seconds. */
const LINGER = { orbit: 24, lost: 11 };
/** Everything in a hurry, for tests: how many times quicker, on the ground, on the way up and asleep. */
const HURRY = { count: 30, air: 60, asleep: 2000 };

/** Whether it's for them to say how fast it goes: not while there's something to do, and not while there's something to see. */
export const canHurry = ({ phase, past }: Pick<Day, "phase" | "past">) => phase === "count" || phase === "climb" || (phase === "burn" && past);
export const isOver = ({ phase }: Pick<Day, "phase">) => phase === "orbit" || phase === "lost" || phase === "scrubbed";
/** Begun, and not at an end. */
export const underWay = (day: Pick<Day, "phase">) => day.phase !== "ready" && !isOver(day);

export function createRun() {
  const show = (): Shown => ({ mission, day: { ...mission.day }, stations: mission.stations(), cleared: mission.cleared(), rate: Math.round(rate), still, theirs });
  let [rate, away, skipping, hurry] = [1, false, false, false];
  let still: Shown["still"] = null;
  let theirs: Theirs | null = null;
  /** How fast the count goes, and the second stage, which has five minutes to burn and nothing in its way. */
  let paces: { count: Pace; aloft: Pace } = { count: 4, aloft: 16 };
  // The one the page is built with: always the same, so the browser finds what the server drew.
  let mission = createMission(rockets[0], { seed: 1, gentle: true });
  let shown = show();
  const drawn = new Set<() => void>();
  const frames = new Set<(day: Day, seconds: number) => void>();
  const heard = new Set<(entry: Entry, day: Day) => void>();
  let [frame, last, told, lingered] = [0, 0, 0, 0];
  let forget = () => {};

  const tell = () => {
    told = 0;
    shown = show();
    drawn.forEach((listener) => listener());
  };
  const listen = () => {
    forget();
    forget = mission.hear((entry) => {
      if (entry.what !== "second" || mission.day.phase === "final") told = 1;
      heard.forEach((listener) => listener(entry, mission.day));
    });
  };

  /** The count goes as fast as it's told. It's real time while the room is asked, from ten seconds on until it's well away, and again whenever something has to be done. */
  const wanted = (day: Day) => {
    const { phase, time, held, since, past, flow } = day;
    if (hurry) return phase === "count" ? HURRY.count : phase === "coast" ? HURRY.asleep : phase === "final" ? 5 : HURRY.air;
    if (phase === "count") return (held && time > -11) || turnOf(day, all.length) ? 1 : paces.count;
    if (phase === "burn") return past ? paces.count : time < 9 || flow.strain > 0.76 ? 1 : 2;
    if (phase === "climb") return (since.lit ?? 0) < 4 ? 1 : paces.aloft;
    if (phase === "coast") return skipping ? 700 : (since.cut ?? 0) < 5 ? 1 : 80;
    if (phase === "kick") return 8;
    if (phase === "falling") return (since.cut ?? 0) < 5 ? 1 : 12;
    if (phase === "orbit") return 24;
    return 1;
  };
  const moves = ({ phase }: Day) => {
    if (still || away || phase === "ready" || phase === "scrubbed") return false;
    if (phase === "orbit" || phase === "lost") return lingered < LINGER[phase];
    return true;
  };

  const step = (now: number) => {
    frame = 0;
    // However slow the machine, a second of the count is a second. Only a page that was asleep doesn't make up for it.
    const seconds = Math.min(0.4, Math.max(1e-3, (now - last) / 1000));
    last = now;
    const { day } = mission;
    const goal = wanted(day);
    // It slows down at once and picks up speed slowly, so nobody misses what it slowed down for.
    rate = hurry || Math.abs(goal - rate) < 0.02 * goal || goal < 1.5 ? goal : rate + (goal - rate) * (1 - Math.exp(-seconds / (goal < rate ? 0.15 : 0.9)));
    if (day.phase === "orbit" || day.phase === "lost") lingered += seconds;
    mission.step(seconds * rate);
    if (day.phase !== "coast") skipping = false;
    told += seconds;
    // Each new second of the count is told on the frame it begins, or the clock would say one thing and the figures by the water another.
    if (told >= 0.25 || (told >= 0.08 && day.time < 0 && Math.ceil(-day.time - 1e-6) !== Math.ceil(-shown.day.time - 1e-6)) || !moves(day)) tell();
    const seen = glimpse(day);
    frames.forEach((listener) => listener(seen, seconds));
    wake();
  };
  const wake = () => {
    if (frame || !moves(mission.day)) return;
    if (!last || performance.now() - last > 200) last = performance.now();
    frame = requestAnimationFrame(step);
  };
  const begin = () => {
    [rate, skipping, lingered, last] = [1, false, 0, 0];
    if (isOver(mission.day)) still = null;
    listen();
    tell();
    frames.forEach((listener) => listener(mission.day, 0));
    wake();
  };

  return {
    shown: () => shown,
    /** For React: something to say has changed. */
    watch(listener: () => void) {
      drawn.add(listener);
      return () => void drawn.delete(listener);
    },
    /** For what's drawn outside it: every frame that moves, in seconds of ours. */
    each(listener: (day: Day, seconds: number) => void) {
      frames.add(listener);
      return () => void frames.delete(listener);
    },
    hear(listener: (entry: Entry, day: Day) => void) {
      heard.add(listener);
      return () => void heard.delete(listener);
    },
    /** A new day. With a time, someone who knows how has already got it there, and it waits to be looked at. */
    begin({ rocket, theirs: sent, ...how }: Setup, to?: number) {
      mission = createMission(rocket, how);
      still = to === undefined ? null : "sent";
      theirs = sent ?? null;
      if (to !== undefined) reach(mission, to);
      begin();
    },
    /** One that was left, as it was left. Says whether it could be had back. */
    resume(left: Left): boolean {
      const again = reopen(left);
      if (!again) return false;
      mission = again;
      still = "left";
      theirs = null;
      begin();
      return true;
    },
    /** What it takes to have this day back, if it's worth it. */
    left(): Left | null {
      const { day, seed, gentle, given, beats } = mission;
      if (!underWay(day) || still === "sent") return null;
      return { rocket: day.rocket.id, cargo: day.cargo, seed, gentle, beats: beats(), orders: given, time: Math.round(day.time) };
    },
    /** `quietly` is for a hand on the lever, which asks sixty times a second and draws what it moves by itself. */
    order(order: Order, quietly = false) {
      still = null;
      const done = mission.order(order);
      if (done && !quietly) tell();
      wake();
      return done;
    },
    /** Lets go of one that was stopped to be looked at. */
    go() {
      if (!still) return;
      still = null;
      tell();
      wake();
    },
    skip() {
      skipping = true;
    },
    setPaces(next: Partial<typeof paces>) {
      paces = { ...paces, ...next };
    },
    setHurry(next: boolean) {
      hurry = next;
    },
    /** Nobody's looking: they've gone to the hangar. The day waits for them. */
    setAway(next: boolean) {
      away = next;
      if (away) cancelAnimationFrame(frame), (frame = 0);
      else wake();
    },
    stop() {
      cancelAnimationFrame(frame);
      frame = 0;
      forget();
    },
  };
}

/** The same day again, as far as it had got. null if it doesn't come out the same any more. */
export function reopen({ rocket, orders, beats, ...how }: Left): Mission | null {
  const mission = createMission(rocketOf(rocket), how);
  return mission.again(orders, beats) && underWay(mission.day) ? mission : null;
}

/** Takes a day to a moment of it, doing everything right on the way. */
export function reach(mission: Mission, to: number) {
  const { day } = mission;
  mission.order({ do: "start" });
  // A day has an end, whatever happens in it.
  for (let step = 0; day.time < to - 0.02 && step < 4e4; step += 1) {
    tend(mission);
    mission.step(Math.min(day.time < 0 || to - day.time > 1 ? 0.25 : 0.05, Math.max(0.05, to - day.time)));
    if (day.phase === "lost" || day.phase === "scrubbed") return;
  }
}

/** The address says how the day is: "#seed=5&rocket=needle&at=-12&hurry". */
export function told(hash: string): (Setup & { at?: number; hurry: boolean }) | null {
  // A flight that goes well, three seconds after it has left.
  if (hash === "#ascent") return { rocket: rocketOf("needle"), seed: 4, gentle: true, at: 2.7, hurry: false };
  const said = new URLSearchParams(hash.slice(1));
  if (!said.has("seed")) return null;
  const number = (name: string) => (said.get(name)?.trim() && Number.isFinite(Number(said.get(name))) ? Number(said.get(name)) : undefined);
  const at = number("at");
  const rocket = rocketOf(said.get("rocket") ?? "");
  const [least, , most] = rocket.cargo;
  const cargo = number("cargo");
  const [, ended, much] = /^(orbit|lost|scrubbed):(\d{1,4}(?:\.\d)?)$/.exec(said.get("theirs") ?? "") ?? [];
  return {
    rocket, seed: number("seed") ?? 1, cargo: cargo && Math.min(most, Math.max(least, cargo)), gentle: said.has("gentle"), at: at === undefined ? undefined : Math.min(1e4, Math.max(-START, at)), hurry: said.has("hurry"),
    ...(ended && { theirs: { ended: ended as Theirs["ended"], much: Number(much) } }),
  };
}

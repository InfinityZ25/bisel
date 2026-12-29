/*
 * A projector has one picture, and it goes wherever it's looked at: out of a
 * poster or the window, onto a film's page, up on the wall, into the corner.
 * What's on it is in picture.ts, how it gets about in carry.ts. This is the
 * clock of it, and what the rest of the house can ask. It draws while something
 * moves, and then stops.
 */
import { still } from "@bisel/react";

import { createCarrier } from "./carry.js";
import { filmOf, type FilmId } from "./films.js";
import { change, getHouse } from "./house.js";
import { resumeAt, saw, watcher } from "./model.js";
import { createPicture, cuttingOf, trailerLong, type Mode } from "./picture.js";
import { plates, platesNow } from "./print.js";
import { hasReel } from "./reels.js";
import { seatOf, type Seat } from "./seat.js";
import { createSleep } from "./sleep.js";
import { scaleFor, threaded, threadedNow } from "./thread.js";

export type Showing = { film: FilmId | null; mode: Mode; playing: boolean; /** The film is threaded. Until then there's only its poster. */ ready: boolean; /** It has come to the end. */ over: boolean; speed: number };

/** Written down this often while it plays, in seconds. */
const NOTE = 5;
/** One thing turns into another in this long, in seconds: into a film, and back out of it. */
const [IN, OUT] = [0.7, 0.32];

export function createProjector() {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");

  let showing: Showing = { film: null, mode: "poster", playing: false, ready: false, over: false, speed: 1 };
  const [watchers, ticks] = [new Set<() => void>(), new Set<(at: number) => void>()];
  const say = (next: Partial<Showing>) => {
    showing = { ...showing, ...next };
    for (const watcher of watchers) watcher();
  };

  let [at, noted, along] = [0, 0, 0];
  let pinned: number | null = null;
  const picture = createPicture(canvas, () => ({ mode: showing.mode, at, along, pinned }));
  const carrier = createCarrier(canvas, picture.draw);

  /** Writes down where it is. */
  const note = () => {
    if (!showing.film || showing.mode !== "film") return;
    noted = at;
    change((house) => saw(house, showing.film!, at));
  };
  const end = () => {
    note();
    say({ playing: false, over: true });
  };
  let [frame, before] = [0, 0];
  const step = (now: number) => {
    const took = before ? Math.min(0.1, (now - before) / 1000) : 1 / 60;
    before = now;
    frame = 0;
    const turning = picture.pass(took);
    if (showing.playing) {
      if (showing.mode === "film") {
        at = Math.min(filmOf(showing.film!).long, at + took * showing.speed);
        if (Math.abs(at - noted) > NOTE) note();
      } else if (showing.mode === "trailer" && (along += took) >= trailerLong(showing.film!)) rest();
    }
    picture.draw();
    for (const tick of ticks) tick(at);
    // Only now: the sleep timer may have stopped it there, and then nothing comes after it.
    if (showing.playing && showing.mode === "film" && at >= filmOf(showing.film!).long) end();
    if (showing.playing || turning || picture.turning) run();
    else before = 0;
  };
  const run = () => {
    if (!document.hidden) frame ||= requestAnimationFrame(step);
  };
  document.addEventListener("visibilitychange", () => {
    before = 0;
    if (document.hidden) note();
    else run();
  });
  addEventListener("pagehide", () => note());
  /** Back to what it came out of. */
  const rest = () => {
    note();
    if (showing.mode !== "poster") picture.turn(OUT);
    say({ mode: "poster", playing: false, over: false });
    run();
  };

  /** What the next film comes out of, and whose place is empty until it's back. */
  let seat: Seat | null = null;
  /** It has just been chosen, and hasn't come out yet. */
  let chosen = false;
  let threading: Promise<void> = Promise.resolve();
  const thread = async (film: FilmId, scale: number) => {
    const drawn = platesNow() ?? (await plates());
    if (showing.film !== film) return;
    picture.poster = drawn[film];
    run();
    if (!hasReel(film)) return say({ ready: true });
    if (!threadedNow(film, scale) && pinned === null && !still()) {
      // Getting one ready is a good deal of drawing. It waits until the poster has arrived.
      await new Promise((done) => setTimeout(done, 40));
      await carrier.arrival;
      if (showing.film !== film) return;
    }
    const scene = await threaded(film, scale)!;
    if (showing.film !== film) return;
    picture.scene = scene;
    say({ ready: true });
    run();
  };
  const pause = () => {
    if (!showing.playing) return;
    say({ playing: false });
    note();
  };

  const projector = {
    canvas,
    get showing() {
      return showing;
    },
    get at() {
      return at;
    },
    /** The second of the film that's on the screen, whatever brought it there. */
    get second() {
      if (showing.mode === "film") return at;
      if (showing.mode === "poster") return pinned ?? 0;
      return hasReel(showing.film!) ? (cuttingOf(showing.film, along)?.at ?? 0) : along;
    },
    look: () => showing,
    /** What it came out of, if it came out of anything. */
    get cameFrom() {
      return seat?.element ?? null;
    },
    watch(watcher: () => void) {
      watchers.add(watcher);
      return () => void watchers.delete(watcher);
    },
    /** Told where the film is, each time it's somewhere else. */
    onTick(tick: (at: number) => void) {
      ticks.add(tick);
      return () => void ticks.delete(tick);
    },
    /** The next film comes out of this: a poster, a frame of it, or the window. */
    from(element: HTMLElement | null) {
      seat?.element.removeAttribute("data-out");
      seat = element && seatOf(element);
      chosen = Boolean(element);
    },
    /** Threads a film, and says when that's done. Until it's asked to play, there's what it came out of. */
    load(film: FilmId): Promise<void> {
      if (showing.film === film) return threading;
      note();
      sleep.wake();
      const scale = scaleFor(Math.min(innerWidth, 1400));
      [at, along, pinned] = [resumeAt(watcher(getHouse()), film), 0, chosen ? (seat?.second ?? null) : null];
      noted = at;
      picture.thread(film, threadedNow(film, scale));
      const drawn = platesNow();
      if (drawn) picture.poster = drawn[film];
      say({ film, mode: "poster", playing: false, ready: false, over: false, speed: getHouse().speed });
      return (threading = thread(film, scale));
    },
    play(mode: "film" | "trailer" = "film") {
      if (!showing.film) return;
      if (mode === "film" && !hasReel(showing.film)) return;
      if (mode === "trailer") along = 0;
      if (mode === "film" && at >= filmOf(showing.film).long - 0.05) at = 0;
      if (showing.mode !== mode) picture.turn(IN);
      sleep.wake();
      say({ mode, playing: true, over: false });
      run();
    },
    pause,
    rest,
    seek(to: number) {
      if (!showing.film) return;
      const { long } = filmOf(showing.film);
      at = Math.min(long, Math.max(0, to));
      if (showing.over && at < long) say({ over: false });
      noted = at;
      run();
    },
    setSpeed(speed: number) {
      say({ speed });
    },
    note,
    /** Hangs in a place, coming from wherever it was. */
    hang(slot: HTMLElement) {
      const out = chosen && !still() ? seat : null;
      chosen = false;
      out?.element.setAttribute("data-out", "");
      carrier.hang(slot, out);
    },
    unhang: carrier.unhang,
    /** Back into what it came out of, wherever that is on the page by now. False when it's gone. */
    async goBack(find: (origin: HTMLElement | null) => Seat | null): Promise<boolean> {
      const home = find(seat?.element ?? null);
      if (!home || still() || !carrier.sheet.isConnected) {
        if (carrier.sheet.isConnected) await carrier.fade().catch(() => {});
        return false;
      }
      if (seat?.element !== home.element) {
        seat?.element.removeAttribute("data-out");
        home.element.setAttribute("data-out", "");
      }
      seat = home;
      if (home.second !== pinned) {
        picture.turn(OUT);
        pinned = home.second;
        run();
      }
      await carrier.goTo(home);
      return true;
    },
    /** The film is over with: its poster has it again. */
    unload() {
      note();
      sleep.choose(null);
      seat?.element.removeAttribute("data-out");
      [seat, pinned] = [null, null];
      cancelAnimationFrame(frame);
      frame = before = 0;
      carrier.take();
      say({ film: null, mode: "poster", playing: false, ready: false, over: false });
    },
    get sleep() {
      return sleep;
    },
  };
  const sleep = createSleep(projector);
  return projector;
}

export type Projector = ReturnType<typeof createProjector>;

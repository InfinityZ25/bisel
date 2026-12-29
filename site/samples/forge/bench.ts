/*
 * The bar and the rack under it, as one picture that a hand can reach into. It
 * draws while something moves, a few times a second while something cools, and
 * otherwise not at all.
 */
import { holdCursor, still, swallowClick, velocityTracker } from "@bisel/react";

import { COOLING, heatAt } from "./fire.js";
import { SLEEVE, plateOf } from "./iron.js";
import { makeMetal, type Box, type Metal } from "./metal.js";
import { alongBar, cameraFor, placeAt, project, type Camera, type Spot, type Stage } from "./pose.js";
import type * as Smithy from "./smithy.js";
import { makeSwing, placeOn, type Piece } from "./swing.js";

export type BenchParts = {
  canvas: HTMLCanvasElement;
  /** The part of the canvas that the bar has. Under it is the rack. */
  stage: HTMLElement;
  /** The shadow of what's in the hand, on whatever it's carried over. */
  shade: HTMLElement;
};
export type BenchCalls = {
  /** Let go of where it goes on. Says whether it does. */
  onPut: (kg: number) => boolean;
  /** The outermost has been taken off by hand. */
  onTake: () => void;
  onLand: (kg: number, hard: number) => void;
  onOff: (kg: number) => void;
  onWeight: (stack: number[]) => void;
  /** A plate is in a hand, or isn't any more. */
  onHeld: (kg: number | null, from: "rack" | "bar") => void;
  /** The link has been struck, here on the screen. */
  onStruck: (at: Spot) => void;
  /** Where in the rack one like this stands. */
  slotOf: (kg: number) => Element | null;
};
/** Where the anvil stands once the day is closed, and what happens on it. */
export type Anvil = { element: HTMLElement; last: Smithy.Last; /** It can't be drawn after all. */ onGone: () => void };
/** More dots than this are only work. */
const MOST = 2.4e6;
/** Further than this and it's a throw, not a press. */
const SLOP = 7;
/** Between two pictures of something that only cools. */
const SLOWLY = 90;
/** Pictures that come this late, for this many of them, and what moves is drawn coarser: better a soft bar than one that sticks. */
const [LATE, PATIENCE] = [45, 12];
const COARSEST = 0.35;

export type Bench = ReturnType<typeof makeBench>;

export function makeBench({ canvas, stage, shade }: BenchParts, calls: BenchCalls) {
  let metal: Metal | null = makeMetal(canvas);
  const swing = makeSwing({ onLand: (kg, hard) => calls.onLand(kg, hard), onOff: (kg) => calls.onOff(kg), onWeight: (stack) => calls.onWeight(stack) });
  let camera: Camera = cameraFor({ width: 390, height: 340 });
  let size: Stage = { width: 0, height: 0 };
  let floor = 0;
  let frame = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let last = 0;
  let late = 0;
  let coarse = metal?.slow ? COARSEST : 1;
  /** Nothing moves. What stands still is always drawn sharp, however long that takes. */
  let calm = true;
  /** With a record within reach there's fire in the seams, before anything has been lifted. */
  let [ember, wanted] = [0, 0];
  /** How much of a rest that's ending has come in along the sleeve. */
  let [climb, climbs] = [0, 0];
  /** Which way a shadow falls, to the right of what throws it. */
  let lean = 0.5;
  let shaded: Piece | null = null;
  /** The anvil, for as long as the day is closed. */
  let smith: { does: typeof Smithy; last: Smithy.Last; element: HTMLElement; box: Box | null; from: number; struck: boolean } | null = null;
  /** Where the bar has to be gone, if something stands beside it. */
  let ends = 0;
  let held: { piece: Piece; spot: Spot; away: number; aim: number; at: number } | null = null;

  const paint = (now: number) => {
    if (!metal || !size.width) return;
    let fire = 0;
    const casts = swing.casts((piece, place) => {
      const hot = piece.lit === null ? 0 : heatAt(Date.now() - piece.lit - place * 70, plateOf(piece.kg).thick / 0.05);
      fire = Math.max(fire, hot);
      return hot;
    });
    const seams = ember * (1 - fire);
    if (seams > 0.01) for (const cast of casts) if (cast.over) cast.ember = seams;
    const { outer } = swing;
    metal.draw({ lift: swing.lift, lean: swing.lean, casts, fire, time: now / 1000, tip: climb > 0.01 ? [SLEEVE + 0.04 + (outer - 0.02 - SLEEVE) * climb, 0.34 + 0.5 * climb] : undefined }, camera, size, floor, ends);
    if (smith?.box) {
      const { does, last, box, from } = smith;
      const since = now - from;
      const view = does.smithCamera(box);
      // Struck, it all gives a little.
      if (last === "now" && since > does.STRUCK) view.middle.y += 3.5 * Math.exp((does.STRUCK - since) / 80) * Math.cos((since - does.STRUCK) / 19);
      const { laid, lamp } = does.smithy(since, last, view);
      metal.beside(laid, lamp, view, box, size, now / 1000);
      canvas.dataset.link = lamp.heat.toFixed(2);
    }
    canvas.dataset.painted = "";
    canvas.dataset.heat = fire.toFixed(2);
    canvas.dataset.ember = ember.toFixed(2);
  };
  /** Under what's in the hand, and further from it the higher it is. It's gone once it stands on the bar. */
  const shadow = () => {
    const up = swing.up;
    if (up !== "up" in canvas.dataset) up ? (canvas.dataset.up = "") : delete canvas.dataset.up;
    const piece = shaded && swing.pieces.includes(shaded) && (shaded.way.is === "held" || shaded.way.is === "thrown") ? shaded : null;
    if (!piece) {
      if (shaded) shade.style.opacity = "0";
      shaded = null;
      return;
    }
    const at = project(camera, piece.at);
    const high = Math.min(1, piece.age * 7);
    const share = (plateOf(piece.kg).radius * at.scale) / 50;
    shade.style.transform = `translate(${(at.x + lean * 44 * high).toFixed(1)}px, ${(at.y + 40 * high).toFixed(1)}px) scale(${(share * (1 - piece.square * 0.3)).toFixed(3)}, ${share.toFixed(3)})`;
    shade.style.opacity = ((1 - piece.square) * (0.35 + 0.65 * high)).toFixed(3);
  };
  const cooling = () => swing.pieces.some(({ lit }) => lit !== null && Date.now() - lit < COOLING + 2000);
  /** What there's still to see at the anvil: 2 is something that moves, 1 only cools, and 0 is nothing. */
  const striking = (now: number) => {
    if (!smith || smith.last === "shut") return 0;
    const since = now - smith.from;
    if (smith.last === "open") return since < 900 ? 2 : 0;
    if (since >= smith.does.STRUCK && !smith.struck) {
      smith.struck = true;
      const at = smith.element.getBoundingClientRect();
      if (since < smith.does.GONE) calls.onStruck({ x: at.left + at.width * 0.58, y: at.top + at.height * 0.5 });
    }
    return since < smith.does.GONE ? 2 : since < smith.does.STRUCK + smith.does.COLD + 200 ? 1 : 0;
  };
  const tick = (now: number) => {
    frame = 0;
    // One long frame is a hitch, and it goes on from where it was.
    const time = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    // One that comes four times too late counts for four.
    late = last && now - last > LATE ? late + (now - last) / LATE : 0;
    if (late > PATIENCE && coarse > COARSEST) [late, coarse] = [0, Math.max(COARSEST, coarse * 0.6)];
    last = now;
    if (held) {
      held.away += (held.aim - held.away) * (1 - Math.exp(-time * 20));
      swing.carry(held.piece, placeAt(camera, held.spot, held.away), time);
    }
    let busy = swing.step(time) || Boolean(held);
    if (Math.abs(ember - wanted) > 0.002) {
      ember += (wanted - ember) * (1 - Math.exp(-time * (wanted > ember ? 3.2 : 6)));
      busy = true;
    } else ember = wanted;
    if (Math.abs(climb - climbs) > 0.002) {
      // A step for each second, and out like a match.
      climb += (climbs - climb) * (1 - Math.exp(-time * (climbs > climb ? 6 : 9)));
      busy = true;
    } else climb = climbs;
    // Catching fire is quick. Cooling isn't.
    const fresh = swing.pieces.some(({ lit }) => lit !== null && Date.now() - lit < 2200);
    const strikes = striking(now);
    calm = !busy && !fresh && strikes < 2;
    fit();
    paint(now);
    shadow();
    if (!calm) return void (frame = requestAnimationFrame(tick));
    last = 0;
    if (cooling() || strikes) timer = setTimeout(() => (frame ||= requestAnimationFrame(tick)), rough() && still() ? 8000 : SLOWLY / coarse ** 2.5);
  };
  const wake = () => {
    clearTimeout(timer);
    if (!frame) frame = requestAnimationFrame(tick);
  };

  /** Hot iron takes a processor seconds to draw sharp, and it's another picture by then. */
  const rough = () => metal?.slow === true && cooling();
  const fit = () => {
    if (!size.width) return;
    const fine = (calm && (still() || !rough()) ? 1 : coarse) * Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(MOST / (size.width * size.height)));
    const [wide, high] = [Math.round(size.width * fine), Math.round(size.height * fine)];
    if (canvas.width !== wide || canvas.height !== high) [canvas.width, canvas.height] = [wide, high];
  };
  const measure = () => {
    const [outer, box] = [canvas.getBoundingClientRect(), stage.getBoundingClientRect()];
    if (!outer.width || !box.width) return;
    size = { width: canvas.clientWidth, height: canvas.clientHeight };
    floor = outer.bottom - box.bottom;
    ends = outer.right - box.right > 4 ? box.right - outer.left + 32 : 0;
    if (smith) {
      const stands = smith.element.getBoundingClientRect();
      smith.box = stands.width ? { x: stands.left - outer.left, y: stands.top - outer.top, width: stands.width, height: stands.height } : null;
      // Lying down it stands beside the bar and not under it, and the horn needs the room.
      if (ends) ends -= 64;
    }
    camera = cameraFor({ width: box.width, height: box.height });
    camera.middle = { x: camera.middle.x + box.left - outer.left, y: camera.middle.y + box.top - outer.top };
    const { ahead } = camera;
    swing.look([-ahead[0], -ahead[1], -ahead[2]]);
    fit();
    // A canvas that has changed size is empty until it's drawn, and nobody should see that.
    paint(performance.now());
  };

  const spotOf = (event: { clientX: number; clientY: number }): Spot => {
    const box = canvas.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };

  /** Follows a finger until it's let go of. */
  const follow = (event: PointerEvent, move: (event: PointerEvent) => void, up: (event: PointerEvent, lost: boolean) => void) => {
    const { pointerId } = event;
    const stop = new AbortController();
    const mine = (then: (event: PointerEvent) => void) => (event: Event) => (event as PointerEvent).pointerId === pointerId && then(event as PointerEvent);
    const free = holdCursor("grabbing");
    const end = (lost: boolean) => (event: PointerEvent) => {
      stop.abort();
      free();
      up(event, lost);
    };
    addEventListener("pointermove", mine(move), { signal: stop.signal });
    addEventListener("pointerup", mine(end(false)), { signal: stop.signal });
    addEventListener("pointercancel", mine(end(true)), { signal: stop.signal });
  };
  /** In the hand from here on, whichever way it got there. */
  const carry = (event: PointerEvent, piece: Piece, away: number, from: "rack" | "bar", offset: Spot) => {
    const speed = { x: velocityTracker(), y: velocityTracker() };
    const spot = (event: PointerEvent) => {
      const at = spotOf(event);
      return { x: at.x + offset.x, y: at.y + offset.y };
    };
    held = { piece, spot: spot(event), away, aim: camera.away * 0.86, at: performance.now() };
    piece.age = 0;
    shaded = piece;
    calls.onHeld(piece.kg, from);
    wake();
    return {
      move(event: PointerEvent) {
        speed.x.add(event.timeStamp, event.clientX);
        speed.y.add(event.timeStamp, event.clientY);
        // The hand is right again as soon as it can be, wherever it took hold.
        offset.x *= 0.9;
        offset.y *= 0.9;
        if (held) held.spot = spot(event);
      },
      up(event: PointerEvent, lost: boolean) {
        if (held) held.spot = spot(event);
        const [across, down] = [speed.x.velocity(), speed.y.velocity()];
        const under = stage.getBoundingClientRect().bottom;
        // Where it was going counts for more than where it is.
        const on = !lost && (down < -240 || (event.clientY + down * 0.12 < under - 12 && down < 500));
        held = null;
        if (on && calls.onPut(piece.kg)) swing.toss(piece, Math.min(1, Math.hypot(across, down) / 2600));
        else swing.drop(piece);
        calls.onHeld(null, from);
        wake();
      },
    };
  };

  const onStage = (event: PointerEvent) => {
    if (event.button !== 0 || !event.isPrimary || !metal) return;
    const start = spotOf(event);
    const piece = swing.grab();
    let near = false;
    if (piece) {
      const x = placeOn(swing.stack().slice(0, -1), piece.kg);
      const middle = project(camera, [x, 0, 0]);
      const far = plateOf(piece.kg).radius * middle.scale;
      near = Math.hypot((start.x - middle.x) / 0.8, start.y - middle.y) < Math.max(far, 34);
    }
    if (!piece || !near) return;
    const inside = swing.stack().slice(0, -1);
    const [begin, base] = [alongBar(camera, start), placeOn(inside, piece.kg)];
    let taken: ReturnType<typeof carry> | null = null;
    let moved = false;
    follow(event, (event) => {
      const at = spotOf(event);
      if (!moved && Math.hypot(at.x - start.x, at.y - start.y) < SLOP) return;
      moved = true;
      if (taken) return taken.move(event);
      const out = alongBar(camera, at) - begin;
      // Pushed the wrong way, or across, it hardly moves.
      swing.pull(piece, out < 0 ? 0 : out);
      if (base + out > SLEEVE + 0.02 || (at.y - start.y > 90 && out > -0.1)) {
        swing.free(piece);
        const here = project(camera, piece.at);
        const depth = camera.zoom / here.scale;
        taken = carry(event, piece, depth, "bar", { x: here.x - at.x, y: here.y - at.y });
        calls.onTake();
      }
      wake();
    }, (event, lost) => {
      if (moved) swallowClick();
      if (taken) return taken.up(event, lost);
      if (moved) swing.let(piece);
      wake();
    });
  };
  stage.addEventListener("pointerdown", onStage);

  const lost = (event: Event) => {
    event.preventDefault();
    metal = null;
    delete canvas.dataset.painted;
  };
  let dressed: Parameters<Metal["dress"]> = [false, 0];
  const found = () => {
    metal = makeMetal(canvas);
    metal?.dress(...dressed);
    measure();
  };
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", found);

  return {
    /** Whether there's a picture at all. */
    drawn: metal !== null,
    measure,
    wake,
    dress(day: boolean, sun: number) {
      dressed = [day, sun];
      lean = -sun;
      metal?.dress(day, sun);
      paint(performance.now());
    },
    write() {
      metal?.write();
    },
    /** They're drawn where the bar is, so the bar has to be drawn after them. */
    portrait(kg: number, ratio: number, lit: boolean) {
      const made = metal?.portrait(kg, ratio, lit) ?? null;
      wake();
      return made;
    },
    /** Puts on it what the app says is on it. */
    match(stack: readonly number[], instant: boolean) {
      if (instant || !metal) {
        swing.match(stack, { instant: true });
        paint(performance.now());
        return;
      }
      // Out of the rack, from where each of them stands and as large as it is there.
      const outer = canvas.getBoundingClientRect();
      swing.match(stack, { from: (kg) => {
        const box = calls.slotOf(kg)?.getBoundingClientRect();
        if (!box?.width) return placeAt(camera, { x: camera.middle.x, y: size.height + 40 }, camera.away * 0.8);
        return placeAt(camera, { x: box.left + box.width / 2 - outer.left, y: box.top + box.width / 2 - outer.top }, (2 * plateOf(kg).radius * camera.zoom) / box.width);
      } });
      wake();
    },
    /** How it glows before anything has happened: 0 to 1. */
    near(much: number) {
      if (wanted === much) return;
      wanted = much;
      if (!last && !size.width) ember = much;
      wake();
    },
    light(at: number | null) {
      swing.light(at);
      wake();
    },
    rep() {
      swing.rep();
      wake();
    },
    /** How much of a rest that's about to end is over, from 0 to 1: it comes in along the bar. */
    climb(much: number) {
      if (climbs === much) return;
      climbs = much;
      wake();
    },
    /** The day is closed, or it isn't any more. `fresh` is for whoever has just closed it: the link is struck in front of them. */
    async close(anvil: Anvil | null, fresh = false) {
      if (!anvil) {
        smith = null;
        delete canvas.dataset.link;
        return void measure();
      }
      const does = await import("./smithy.js").catch(() => null);
      if (!anvil.element.isConnected) return;
      if (!metal || !does) return void anvil.onGone();
      smith = { does, ...anvil, box: null, from: performance.now() - (fresh ? 0 : does.GONE), struck: !fresh };
      measure();
      wake();
    },
    /** Time's up. */
    jump() {
      swing.jump();
      wake();
    },
    /** A plate is taken from the rack: by a finger, on a button that shows one this large. */
    take(event: PointerEvent, kg: number, picture: Element) {
      if (event.button !== 0 || !event.isPrimary || !metal) return;
      const box = picture.getBoundingClientRect();
      const start = spotOf(event);
      let taken: ReturnType<typeof carry> | null = null;
      follow(event, (event) => {
        const at = spotOf(event);
        if (!taken) {
          if (Math.hypot(at.x - start.x, at.y - start.y) < SLOP) return;
          const outer = canvas.getBoundingClientRect();
          const middle = { x: box.left + box.width / 2 - outer.left, y: box.top + box.width / 2 - outer.top };
          // As far away as makes it the size it had in the rack.
          const away = (2 * plateOf(kg).radius * camera.zoom) / box.width;
          taken = carry(event, swing.pick(kg, placeAt(camera, middle, away)), away, "rack", { x: middle.x - start.x, y: middle.y - start.y });
        }
        taken.move(event);
      }, (event, lost) => {
        if (!taken) return;
        swallowClick();
        taken.up(event, lost);
      });
    },
    end() {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      stage.removeEventListener("pointerdown", onStage);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", found);
      metal?.end();
      metal = null;
    },
  };
}

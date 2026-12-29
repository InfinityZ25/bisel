/*
 * Everything that's lit by the coal, and moves: the wall and the table, the
 * creatures, and their shadows. It's told what there is and what happens, and it
 * keeps one loop going for as long as there's something to see. In between it's
 * a print that hangs there and costs nothing.
 */
import { prefersReducedMotion } from "@bisel/react";

import { SHEET, drawBeast, engravingOf, shadowOf } from "./beast-print.js";
import { beastOf, type Beast, type BeastName } from "./beasts.js";
import { DISH, drawCoal, type Fuel } from "./coal.js";
import { cutLine, litBy, uneven, type Engraving } from "./engrave.js";
import { grainOf, inksOf } from "./inks.js";
import { layRoom, pastThem, type RoomLine } from "./room.js";
import { Swing } from "./swing.js";

const { cos, floor, max, min, PI, sin } = Math;
/** Pictures a second. A print doesn't glide: it's cut again. */
const RATE = 24;
/** How many shades of the room there are, from the coal outwards. */
const SHADES = 7;
/** Seconds that there are only its eyes, and then until the light has found all of it. */
const [EYES, FOUND] = [0.25, 0.55];
/** Seconds it takes one to burn away. */
const GONE = 0.8;

export type Actor = { id: string; beast: BeastName; /** The canvas it's drawn on, inside the place it stands. */ canvas: HTMLCanvasElement };
type Standing = Actor & {
  drawing: Beast;
  shadow: OffscreenCanvas;
  made: Engraving;
  /** Where it stands in the room, and how large. */
  box: { left: number; top: number; size: number };
  across: Swing;
  down: Swing;
  size: Swing;
  lean: Swing;
  /** How white it goes when it's hit. */
  flash: Swing;
  /** Seconds since it came out of the dark, and since it fell. */
  came: number;
  went: number | null;
};

const partOf = (time: number, from: number, long: number) => min(1, max(0, (time - from) / long));
const eased = (part: number) => 1 - (1 - part) ** 3;

export type Stage = ReturnType<typeof makeStage>;
export function makeStage(root: HTMLElement, canvas: HTMLCanvasElement) {
  const pen = canvas.getContext("2d")!;
  let inks = inksOf(root);
  const actors = new Map<string, Standing>();
  let lines: RoomLine[] = [];
  /** `large` is how much wider than a desk it is: the light reaches as far across any wall. */
  let room = { width: 0, height: 0, x: 0, y: 0, edge: 0, dots: 1, large: 1 };
  const strength = new Swing(1, 26, 10);
  /** More light than the coal has, for a moment. */
  const flare = new Swing(0, 60, 11);
  /** And less, when it's been hit: the light takes the blow, and the lamp is pushed. */
  const dim = new Swing(0, 44, 10);
  const shove = { x: new Swing(0, 120, 9), y: new Swing(0, 120, 9) };
  let reeling = 0;
  /** It's out. There's nothing to see but what put it out. */
  let out = false;
  let frame = 0;
  let last = 0;
  let drawn = 0;
  let clock = 0;
  /** Seconds that everything stands still for, because something hit something. */
  let held = 0;
  /** The fire goes on moving for a while after the last thing that happened. */
  let restless = 0;
  let stopped = false;
  /** Where the coal is, and what's been put round it. */
  let hearth: HTMLElement | null = null;
  let fuel: Fuel = { shelter: 0, kindling: 0 };

  const coal = (live: number) => {
    const board = hearth?.querySelector("canvas");
    if (!board?.width) return;
    const own = board.getContext("2d")!;
    own.setTransform(1, 0, 0, 1, 0, 0);
    own.clearRect(0, 0, board.width, board.height);
    const scale = board.width / DISH.width;
    own.setTransform(scale, 0, 0, scale, 0, 0);
    drawCoal(own, inks, { ...fuel, strength: live, clock, wild: prefersReducedMotion() ? 0 : min(1, max(0, restless) + flare.now) });
  };

  const draw = () => {
    const { width, height, x, y, edge, dots, large } = room;
    if (!width) return;
    const live = out ? 0 : max(0, strength.now * (1 - min(0.8, max(0, dim.now))));
    coal(live + (live > 0 ? flare.now * 0.5 : 0));
    // It never burns quite evenly.
    const wild = restless > 0 && !prefersReducedMotion() ? (uneven(floor(clock * RATE)) - 0.5) * 0.09 * min(1, restless) : 0;
    const power = max(0.05, live * (1 + wild) + flare.now);
    const [lampX, lampY] = [x + wild * 46 + shove.x.now, y - 24 - live * 26 + wild * 20 + shove.y.now];
    const long = 1.3 + (1 - min(1, live)) ** 1.4 * 1.15 - min(0.12, flare.now * 0.1);
    const standers = [...actors.values()].filter(({ went }) => went === null || went < GONE).map((each) => {
      const { box, across, down, size, came, went } = each;
      const [left, top] = [box.left + across.now + (box.size * (1 - size.now)) / 2, box.top + down.now + box.size * (1 - size.now)];
      const found = eased(partOf(came, EYES, FOUND));
      // Its shadow comes up the wall with the light, and runs off the top of it when it falls.
      const rise = went === null ? (found - 1) * (edge - lampY + (lampY - top) * long) : partOf(went, 0.1, 0.55) ** 2 * (edge + 40);
      return { each, left, top, found: out ? 0 : found, rise, gone: went === null ? 0 : went / GONE, there: prefersReducedMotion() && went !== null ? 1 - went / GONE : 1 };
    });
    pen.setTransform(dots, 0, 0, dots, 0, 0);
    pen.clearRect(0, 0, width, height);

    if (out) {
      pen.fillStyle = inks.block;
      pen.fillRect(0, 0, width, height);
    } else {
      // On paper the light can't be brighter than white, so it's the rest of the room that goes grey.
      pen.globalAlpha = inks.dusk * (0.62 + 0.38 * (1 - min(1, live)));
      pen.fillStyle = inks.ground;
      pen.fillRect(0, 0, width, height);
      // The glow on the wall, and in it the shadows, so that they show between the lines as well.
      const reach = (260 + power * 380) * large;
      const glow = pen.createRadialGradient(lampX, lampY, 0, lampX, lampY, reach * 1.35);
      glow.addColorStop(0, inks.glowNear);
      glow.addColorStop(0.4, inks.glowMid);
      glow.addColorStop(1, inks.glowFar);
      pen.fillStyle = glow;
      pen.globalAlpha = min(1, 0.3 + power * 0.7);
      pen.fillRect(0, 0, width, height);
      // So wide and so faint a glow would show its steps.
      pen.globalAlpha = 1;
      pen.fillStyle = grainOf(pen);
      pen.fillRect(0, 0, width, height);
      pen.fillStyle = inks.shade;
      pen.save();
      pen.beginPath();
      pen.rect(0, 0, width, edge);
      pen.clip();
      for (const { each, left, top, there, rise } of standers) {
        const wide = each.box.size * each.size.now * long;
        pen.globalAlpha = there * 0.92;
        pen.drawImage(each.shadow, lampX + (left - lampX) * long, lampY + (top - lampY) * long - rise, wide, wide);
      }
      pen.restore();
      pen.globalAlpha = 1;
      pen.setTransform(dots, 0, 0, dots, 0, 0);

      const lit = litBy({ x: lampX, y: lampY, z: 60, power: 0.42 + power * 1.02, reach });
      const past = pastThem(standers.map(({ each: { box, size, made }, left, top, there, rise }) => ({ left, top, scale: (box.size / SHEET) * size.now, cover: made, there: there * 0.96, rise })), lampX, lampY, long);
      const paths = Array.from({ length: SHADES }, () => new Path2D());
      const edges = (700 + power * 420) * large;
      for (const line of lines) {
        const shade = min(SHADES - 1, floor((line.far / edges) * SHADES));
        if (line.flat) cutLine(paths[shade], line, (px, py) => min(0.66, lit(lampX + (px - lampX) * 0.62, lampY + (py - lampY) * 2.3, 0, 0, 1) * 1.2) - 0.04 - uneven(line.seed * 3.3) * 0.06);
        // They don't all give up at the same distance: the dark comes in between them.
        else cutLine(paths[shade], line, (px, py) => min(0.62, lit(px, py, 0, 0, 1) * 1.7) * past(px, py) - 0.02 - uneven(line.seed * 3.3) * 0.07);
      }
      paths.forEach((path, shade) => {
        pen.fillStyle = inks.room[shade];
        pen.fill(path);
      });
    }

    for (const { each, found, gone, there } of standers) {
      const { canvas: board, drawing, made, box, flash, across, down, size, lean } = each;
      const scale = board.width / SHEET;
      const own = board.getContext("2d")!;
      own.setTransform(1, 0, 0, 1, 0, 0);
      own.clearRect(0, 0, board.width, board.height);
      own.setTransform(scale, 0, 0, scale, 0, 0);
      const sheet = SHEET / box.size;
      const wide = (hearth?.offsetWidth ?? 0) * sheet;
      drawBeast(own, drawing, made, inks, {
        x: (lampX - box.left - across.now) * sheet, y: (y + shove.y.now - box.top - down.now) * sheet, strength: min(1.6, power), flash: max(0, flash.now), found, gone: there < 1 ? 0 : gone,
        ...(wide && { clear: { wide: wide * 0.34, high: wide * (0.2 + min(1, live) * 0.42) } }),
      });
      // Where nothing may move, it fades instead of burning.
      board.style.opacity = there < 1 ? there.toFixed(2) : "";
      board.style.transform = `translate(${across.now.toFixed(1)}px, ${down.now.toFixed(1)}px) scale(${size.now.toFixed(3)}) rotate(${lean.now.toFixed(2)}deg)`;
    }
  };

  /** Everything goes on by so much. Whether there's more to come. */
  const go = (seconds: number) => {
    clock += seconds;
    restless -= seconds;
    let moving = strength.step(seconds);
    moving = flare.step(seconds) || moving;
    if (reeling > 0) reeling -= seconds;
    else for (const swing of [dim, shove.x, shove.y]) moving = swing.step(seconds) || moving;
    for (const each of actors.values()) {
      for (const swing of [each.across, each.down, each.size, each.lean, each.flash]) moving = swing.step(seconds) || moving;
      if (each.came < EYES + FOUND) {
        each.came += seconds;
        moving = true;
      }
      if (each.went !== null && each.went < GONE) {
        each.went += seconds;
        moving = true;
        // What's burnt is wiped off its canvas: from here on nobody draws there.
        if (each.went >= GONE) each.canvas.getContext("2d")!.reset();
      }
    }
    return moving || reeling > 0;
  };
  const tick = (now: number) => {
    const seconds = min(0.05, (now - last) / 1000);
    last = now;
    if (held > 0) held -= seconds;
    else {
      const moving = go(seconds);
      const due = floor(clock * RATE);
      if (due !== drawn || !(moving || restless > 0)) {
        drawn = due;
        draw();
      }
      if (!moving && restless <= 0) {
        frame = 0;
        return;
      }
    }
    frame = requestAnimationFrame(tick);
  };
  const wake = (seconds = 0) => {
    restless = max(restless, seconds);
    if (frame || stopped) return;
    if (document.hidden) return draw();
    last = performance.now();
    frame = requestAnimationFrame(tick);
  };

  const place = (each: Standing) => {
    const [outer, box] = [root.getBoundingClientRect(), each.canvas.parentElement!.getBoundingClientRect()];
    // Somewhere that isn't shown, it has no size. It stays as large as it was.
    if (!box.width) return;
    each.box = { left: box.left - outer.left, top: box.top - outer.top, size: box.width };
    const dots = min(2, devicePixelRatio || 1);
    each.canvas.width = each.canvas.height = Math.round(box.width * dots);
  };

  return {
    wake,
    /** Measures everything: where the coal is, where the table begins, and who stands where. */
    measure(at = hearth) {
      hearth = at;
      if (!hearth) return;
      const [outer, dish] = [root.getBoundingClientRect(), hearth.getBoundingClientRect()];
      const [width, height] = [outer.width, outer.height];
      if (!width || !dish.width) return;
      const [x, y] = [dish.left - outer.left + dish.width / 2, dish.top - outer.top + (dish.height * DISH.y) / DISH.height];
      const edge = y + dish.height * 0.09;
      const dots = min(2, devicePixelRatio || 1);
      const large = max(1, width / 1280);
      const board = hearth.querySelector("canvas");
      if (board) [board.width, board.height] = [Math.round(dish.width * dots), Math.round(dish.height * dots)];
      if (room.width !== width || room.height !== height || room.x !== x || room.y !== y) {
        room = { width, height, x, y, edge, dots, large };
        lines = layRoom(width, height, x, y, edge, width < 600 ? 8 : 9.5 * large);
      }
      canvas.width = Math.round(width * dots);
      canvas.height = Math.round(height * dots);
      for (const each of actors.values()) place(each);
      draw();
    },
    /** The colours have changed. */
    repaint() {
      inks = inksOf(root);
      for (const each of actors.values()) each.shadow = shadowOf(each.drawing, inks.shade);
      draw();
    },
    /** What lies round the coal. */
    fuel(now: Fuel) {
      if (now.shelter === fuel.shelter && now.kindling === fuel.kindling) return;
      fuel = now;
      wake(0.3);
    },
    light(to: number, quiet = false) {
      if (quiet) strength.put(to);
      else strength.to = to;
      wake();
    },
    flare(much: number) {
      flare.now = min(1.5, max(flare.now, much));
      wake(0.8);
    },
    /** The coal is hit, from an angle in degrees: for a moment most of the light is gone, and every shadow lurches. */
    knock(angle: number, hard: number) {
      dim.now = max(dim.now, 0.34 + hard * 0.42);
      dim.speed = 0;
      reeling = 0.09;
      if (!prefersReducedMotion()) [shove.x.now, shove.y.now] = [cos((angle * PI) / 180) * (14 + hard * 22), sin((angle * PI) / 180) * (14 + hard * 22)];
      draw();
      wake(1.2);
    },
    /** The last blow. It goes dark at once, and what did it goes on looking. */
    snuff() {
      out = true;
      strength.put(0);
      flare.put(0);
      restless = 0;
      draw();
    },
    /** Something stirs the fire. */
    stir: (seconds = 2) => wake(seconds),
    /** Who's there now. Those who weren't come out of the dark. */
    cast(now: Actor[], quiet = false) {
      out = false;
      for (const id of actors.keys()) if (!now.some((each) => each.id === id)) actors.delete(id);
      for (const each of now) {
        const known = actors.get(each.id);
        if (known && known.canvas === each.canvas && known.beast === each.beast) continue;
        const drawing = beastOf(each.beast);
        const standing: Standing = { ...each, drawing, made: engravingOf(each.beast), shadow: shadowOf(drawing, inks.shade), box: { left: 0, top: 0, size: 1 }, across: new Swing(0), down: new Swing(0), size: new Swing(1, 150, 15), lean: new Swing(0), flash: new Swing(0, 90, 19), came: known || quiet || prefersReducedMotion() ? 9 : 0, went: null };
        place(standing);
        actors.set(each.id, standing);
        if (known) standing.size.speed = 2.4;
      }
      wake(quiet ? 0 : 1);
    },
    /** It's struck, from an angle in degrees: everything stands still for a moment, and then it goes that way. */
    strike(id: string, angle: number, hard: number, { stop = true, flash = 1 } = {}) {
      const each = actors.get(id);
      if (!each) return;
      const turn = (angle * PI) / 180;
      const much = 0.25 + hard * 0.75;
      each.flash.now = max(each.flash.now, flash);
      each.across.speed += cos(turn) * 900 * much;
      each.down.speed += sin(turn) * 420 * much;
      each.size.speed -= 2.2 * much;
      each.lean.speed += cos(turn) * 46 * much;
      if (prefersReducedMotion()) for (const swing of [each.across, each.down, each.size, each.lean]) swing.put(swing.to);
      if (stop) held = 0.035 + 0.05 * hard;
      // The blow itself is seen before anything has moved.
      draw();
      wake(0.9);
    },
    /** It comes at you, and goes back. */
    lunge(id: string, hard: number) {
      const each = actors.get(id);
      if (!each || prefersReducedMotion()) return;
      each.down.speed += 520 + 620 * hard;
      each.size.speed += 3 + 3.6 * hard;
      wake(0.9);
    },
    /** It gathers itself. */
    crouch(id: string) {
      const each = actors.get(id);
      if (!each || prefersReducedMotion()) return;
      each.down.speed -= 260;
      each.size.speed -= 1.5;
      wake(0.5);
    },
    /** It falls: it burns away from its feet up, and its shadow runs off the wall. */
    leave(id: string, quiet = false) {
      const each = actors.get(id);
      if (!each || each.went !== null) return;
      each.went = quiet ? GONE : 0;
      if (quiet) each.canvas.getContext("2d")!.reset();
      wake(1);
    },
    stop() {
      stopped = true;
      cancelAnimationFrame(frame);
    },
  };
}

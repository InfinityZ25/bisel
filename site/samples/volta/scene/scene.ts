/*
 * The view through the glass. It has a few things of its own that follow the
 * car more slowly than the car goes: the eye, how the figure leans, how much
 * the ring is showing. Everything else is worked out anew for every frame.
 */
import { spring, type Moving } from "../spring.js";
import type { Drive, Mode } from "../model/drive.js";
import { modes } from "../model/drive.js";
import { along, sideAt, type Road } from "../model/road.js";
import { touched } from "./bay.js";
import { makeFigure, type Standing } from "./figure.js";
import { hills, land, sky, type Frame } from "./land.js";
import { heldBack, intent, tarmac } from "./lane.js";
import { readPalette, type Palette } from "./palette.js";
import { makeRing } from "./ring.js";
import { makeSprites } from "./sprites.js";
import { shadowOver, sunOver } from "./sun.js";
import { gather, shade, stand, underLights } from "./things.js";
import { verges } from "./verge.js";
import { aim, follow as ride, ground, makeSections, survey, type Eye } from "./view.js";

/** How each mode sits on the road. The nearer to it and the lower, the faster it all goes by. */
const seats: Record<Mode, { up: number; behind: number; horizon: number; tall: number; radius: number; sway: number; firm: number; ease: number }> = {
  glide: { up: 3.8, behind: 8.6, horizon: 0.25, tall: 0.275, radius: 2.95, sway: 0.7, firm: 0.62, ease: 0.62 },
  tour: { up: 3, behind: 7.6, horizon: 0.3, tall: 0.31, radius: 2.65, sway: 1, firm: 0.42, ease: 0.7 },
  storm: { up: 1.95, behind: 6.4, horizon: 0.375, tall: 0.375, radius: 2.35, sway: 1.5, firm: 0.24, ease: 0.5 },
};
export type Shown = {
  drive: Drive;
  road: Road;
  mode: Mode;
  /** What stands on the road: the speed, and how full it is when it's charging. */
  text: string;
  /** Switched off, the ring is dark. */
  awake: boolean;
  /** How much things may move, for someone who'd rather they didn't. */
  calm: boolean;
  /** On the cable: how full it is, how full it should get, and whether any more is coming. */
  charge: { full: number; limit: number; power: number; /** From a post beside the road, and not from a wall. */ post: boolean } | null;
  /** Seconds on the car's own clock, and whether they go by quicker than ours. */
  clock: number;
  quick: boolean;
  /** How far shut the eyes are. */
  lids: number;
};
const still = (at: number): Moving => ({ at, speed: 0 });
const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));
type Stop = typeof import("./stop.js");
let stop: Stop | null = null;
/** Fetches what there is at a stop. Until it's here there's the road, and the figure on it. */
export const bringStop = () => import("./stop.js").then((it) => void (stop = it), () => {});
/** Everything that's painted in one set of colours. */
type Kit = { palette: Palette; sprites: ReturnType<typeof makeSprites>; figure: ReturnType<typeof makeFigure>; ring: ReturnType<typeof makeRing> };

export function makeScene(canvas: HTMLCanvasElement) {
  const pen = canvas.getContext("2d", { alpha: false })!;
  const eye: Eye = { width: 1, height: 1, cx: 0, horizon: 0, focal: 1, behind: 7.6, up: 3, x: 0, y: 0, z: 0, yaw: 0, sin: 0, cos: 1 };
  const sections = makeSections();
  let kit: Kit | null = null;
  /** The last few it wore. A tunnel by day is there and back again. */
  const kits = new Map<string, Kit>();
  let dense = 1;
  let room = { left: 0, width: 1 };
  let time = 0;
  let road: Road | null = null;
  let lastAt = 0;
  /** How far round the light has gone while nobody was looking. */
  let walked = 0;
  let run = 0;
  const pose = { yaw: still(0), z: still(0), lean: still(0), pitch: still(0), power: still(0), awake: still(0), auto: still(0), held: still(0), shade: still(0), steep: still(0), sea: still(0), wood: still(0), scale: still(1), up: still(3), behind: still(7.6), horizon: still(0.3), tall: still(0.31), radius: still(2.65), roll: still(0), cable: still(0), pool: still(0), pour: still(0) };
  /** While it's charging nothing outside moves, so it's drawn once. */
  let outside: HTMLCanvasElement | null = null;
  /** What the eye still sees of the frames before, while it's nearly shut. */
  let trail: HTMLCanvasElement | null = null;
  let last = { full: 0, limit: 0, power: 0, post: true };
  /** What there is to see of the sun from in here: where along the glass, and how bright. */
  const gleam = { x: 0, much: 0 };
  /** Where the figure stands: what's written on the glass keeps off it. */
  const box = { left: 0, top: 0, width: 0, height: 0 };

  const place = ({ drive, road: next, mode, text, awake, charge }: Shown) => {
    // Somewhere else altogether: nothing glides there.
    road = next;
    const seat = seats[mode];
    const side = sideAt(next, drive.at);
    Object.assign(pose, { yaw: still(along(next.heading, drive.at + 4)), z: still(along(next.z, drive.at)), lean: still(0), pitch: still(0), power: still(0), awake: still(Number(awake)), auto: still(Number(drive.auto)), held: still(0), steep: still(Number(side === "pass")), sea: still(Number(side === "coast")), wood: still(Number(side === "woods")), scale: still(text.length > 2 ? 0.84 : 1), up: still(seat.up), behind: still(seat.behind), horizon: still(seat.horizon), tall: still(seat.tall), radius: still(seat.radius), roll: still(0), cable: still(Number(charge?.post ?? false)) });
    outside = null;
  };

  return {
    /** The glass is this large, and the driver looks out of this part of it. */
    resize(width: number, height: number, density: number, driver: { left: number; width: number }) {
      dense = density;
      room = driver;
      eye.width = width;
      eye.height = height;
      canvas.width = Math.round(width * density);
      canvas.height = Math.round(height * density);
      outside = trail = null;
      kits.clear();
    },
    /** What everything is painted in is read again: the mode, the hour or the light has changed. */
    repaint(anyway = false) {
      const palette = readPalette(canvas.parentElement!);
      if (palette.key === kit?.palette.key && !anyway) return;
      outside = null;
      if (anyway) kits.clear();
      kit = kits.get(palette.key) ?? { palette, sprites: makeSprites(palette), figure: makeFigure(palette, Math.ceil(Math.min(640, eye.height * 0.36 * dense))), ring: makeRing(palette) };
      kits.delete(palette.key);
      kits.set(palette.key, kit);
      if (kits.size > 3) kits.delete(kits.keys().next().value!);
    },
    draw(shown: Shown, seconds: number) {
      if (!kit) this.repaint();
      const { palette, sprites, figure, ring: drawRing } = kit!;
      const { drive, mode, text, awake, calm, charge, quick, clock, lids: shut } = shown;
      if (road !== shown.road || Math.abs(drive.at - lastAt) > 400) place(shown);
      lastAt = drive.at;
      const now = shown.road;
      const own = seats[mode];
      const full = drive.power >= 0 ? modes[mode].power : modes[mode].regen;
      time += seconds;
      if (seconds > 0) {
        const slow = Math.min(seconds, 0.05);
        const follow = (it: Moving, to: number, response: number, damping = 1) => (calm ? Object.assign(it, still(to)) : spring(it, to, slow, response, damping));
        ride(pose, now, drive, slow, quick);
        follow(pose.lean, quick ? 0 : between(drive.lean * 0.026 * own.sway, -0.17, 0.17), own.firm, own.ease);
        follow(pose.roll, quick ? 0 : between(drive.lean * 0.0055 * own.sway, -0.028, 0.028), 0.9);
        follow(pose.pitch, quick ? 0 : between(drive.pull * 0.012 * own.sway, -0.09, 0.07), own.firm, own.ease);
        follow(pose.power, between(drive.power < 1.2 && drive.power > 0 ? 0 : drive.power / full, -1, 1), 0.3);
        follow(pose.awake, Number(awake), 0.5);
        follow(pose.auto, Number(drive.auto && drive.speed > 0.2), 0.7);
        follow(pose.held, Number(drive.held > 0.25), drive.held ? 0.35 : 0.6);
        follow(pose.scale, text.length > 2 ? 0.84 : 1, 0.4);
        // The cable first, and what comes through it once it's there.
        follow(pose.cable, Number(charge?.post ?? false), charge ? 0.62 : 0.4, charge ? 0.74 : 1);
        follow(pose.pool, Number(charge !== null && (!charge.post || pose.cable.at > 0.94)), charge ? 1.5 : 0.7);
        follow(pose.pour, charge ? Math.min(1, charge.power / 220) : 0, 1);
        const side = sideAt(now, drive.at + 60);
        follow(pose.steep, Number(side === "pass"), 6);
        follow(pose.sea, Number(side === "coast"), 5);
        follow(pose.wood, Number(side === "woods"), 3.5);
        for (const key of ["up", "behind", "horizon", "tall", "radius"] as const) follow(pose[key], own[key], mode === "storm" ? 0.6 : 1.1, mode === "storm" ? 0.72 : 1);
        const level = pose.power.at;
        run = (run + slow * (level >= 0 ? 0.05 + 0.17 * level : -0.1)) % 1;
        walked += slow * shut * 0.055;
      }
      const { height } = eye;
      eye.focal = Math.min(height * 0.95, room.width * 0.98);
      eye.cx = room.left + room.width / 2;
      eye.up = pose.up.at;
      eye.behind = pose.behind.at;
      // A head that drops looks a little further up.
      eye.horizon = height * (pose.horizon.at + (calm ? 0 : 0.04 * shut)) + (height * 0.95 - eye.focal) * 0.2 + pose.pitch.at * eye.focal * 0.35;
      aim(eye, now, drive, pose.yaw.at, pose.z.at);
      const count = survey(sections, eye, now, drive.at);
      const sun = sunOver(eye, palette.night, clock + walked / 0.0006);
      const frame: Frame = { pen, palette, sprites, eye, road: now, drive, sections, count, time, steep: pose.steep.at, sea: pose.sea.at, wood: pose.wood.at, sun, alone: charge !== null };

      const z = along(now.z, drive.at);
      const radius = pose.radius.at * Math.min(1, (room.width * 0.94) / ((2 * pose.radius.at * eye.focal) / (eye.behind - 0.5)));
      const touch = touched(eye, z, radius);
      if (charge) last = charge;
      else outside = null;
      const moving = () => Object.values(pose).some((each) => Math.abs(each.speed) > 0.002);
      /** What's between us and the outside while it charges. */
      const flood = ({ cable, puddle, drawPool }: Stop) => {
        const much = pose.pool.at;
        if (last.post) cable(frame, touch, pose.cable.at, charge && charge.power > 0 && !calm ? (time * 0.7) % 1 : null);
        if (last.post && !calm && much > 0.002) puddle(pen, eye, palette, { x: touch.x - touch.across, y: touch.y }, much);
        const tall = height * pose.tall.at + (Math.min(height * 0.36, room.width * 0.4) - height * pose.tall.at) * much;
        drawPool(pen, eye, palette, figure, { ...last, power: pose.pour.at, much, text: charge ? text : String(Math.round(last.full * 100)), tall: Math.min(tall, room.width * 0.4) * (text.length > 2 ? 0.84 : 1), time, calm, foot: { ...touch, base: ground(eye, z, 0, eye.behind).y } });
        return moving();
      };
      pen.setTransform(dense, 0, 0, dense, 0, 0);
      if (outside && stop) {
        pen.drawImage(outside, 0, 0, eye.width, height);
        return flood(stop);
      }
      // The whole view leans into a bend a little.
      pen.translate(eye.cx, eye.horizon);
      pen.rotate(-pose.roll.at);
      pen.translate(-eye.cx, -eye.horizon);
      sky(frame);
      hills(frame);
      land(frame);
      verges(frame);
      tarmac(frame);
      gather(frame);
      shade(frame);
      stop?.floor(frame);
      stand(frame, false);
      stop?.roof(frame);
      heldBack(frame, pose.held.at);
      intent(frame, pose.auto.at * (1 - shut));

      const foot = ground(eye, z, 0, eye.behind);
      const pressed = drive.brake > 0 ? -drive.brake : drive.auto || drive.pedal === 0 ? null : drive.pedal;
      const ring = { z, radius, level: pose.power.at, foot: pressed, run: calm ? 0 : run, awake: pose.awake.at };
      const passing: Standing["passing"] = { at: 0, much: 0 };
      const lights = underLights(now, drive.at);
      const lamp = stop?.overhead(now, drive.at);
      const covered = lights !== null || palette.night ? 0 : Number(shadowOver());
      if (seconds > 0) spring(pose.shade, covered, Math.min(seconds, 0.05), 0.55);
      if (lights !== null) Object.assign(passing, { at: lights * 1.6 - 0.3, much: 0.75 });
      else if (lamp) Object.assign(passing, { ...lamp, much: lamp.much * (palette.night ? 0.9 : 0.55), down: true });
      else {
        const coming = palette.night && !quick ? drive.others.find((other) => other.way < 0 && other.at > drive.at && other.at - drive.at < 60) : undefined;
        if (coming) {
          const near = 1 - (coming.at - drive.at) / 60;
          Object.assign(passing, { at: 0.55 - near * 0.75, much: near * near * 0.8 });
          // By day it has the sky in it, on the side of the sun, until something comes between them.
        } else if (!palette.night) Object.assign(passing, { at: 0.5 + sun.sin * 0.52, much: 0.32 * (1 - 0.82 * pose.shade.at) });
      }
      const level = Math.abs(pose.power.at);
      const tall = Math.min(height * pose.tall.at, room.width * 0.36) * pose.scale.at;
      // It throws its shadow the way everything else does, though not as far: it would be lying on the bonnet.
      const away = Math.max(2.2, eye.behind - sun.cos * 1.7);
      const fallen = ground(eye, z, -sun.sin * 1.9, away);
      const standing: Standing = {
        x: foot.x,
        base: foot.y,
        tall,
        away: { x: eye.cx - (drive.lean * 5 + drive.drift * 14) * (calm || quick ? 0 : 1), y: eye.horizon },
        thick: 0.135,
        lean: calm ? 0 : pose.lean.at,
        // Asleep, it lies down as well.
        squash: (1 + (calm ? 0 : pose.pitch.at * 0.35)) * (1 - 0.94 * (calm ? 0 : shut * shut)),
        lit: pose.awake.at * (0.12 + 0.88 * level ** 0.7) * (palette.night ? 0.8 : 0.62),
        passing,
        fall: { x: (fallen.x - foot.x) / tall, y: Math.abs(fallen.y - foot.y) < tall * 0.07 ? 0.07 : (fallen.y - foot.y) / tall },
        onGround: palette.night ? (lights === null ? 1 : 0.6) : 1 - 0.6 * pose.shade.at,
      };
      const wide = figure.ratio(text) * tall;
      Object.assign(box, { left: foot.x - wide / 2, top: foot.y - tall, width: wide, height: tall });
      // On the cable whoever draws that draws them as well: the water has to lift them.
      const wired = charge !== null || pose.pool.at > 0.002 || pose.cable.at > 0.004 ? stop : null;
      if (!wired) {
        drawRing(pen, eye, ring, "back");
        figure.drawGround(pen, text, standing);
        figure.draw(pen, text, standing);
        drawRing(pen, eye, ring, "front");
      }
      stand(frame, true);
      gleam.x = sun.x;
      gleam.much = palette.night || lights !== null || lamp ? 0 : sun.ahead * (1 - 0.8 * pose.shade.at) * (1 - shut);
      pen.setTransform(dense, 0, 0, dense, 0, 0);
      if (wired) {
        if (charge && drive.speed === 0 && Math.abs(pose.up.speed) < 0.002) {
          outside ??= Object.assign(document.createElement("canvas"), { width: canvas.width, height: canvas.height });
          outside.getContext("2d")!.drawImage(canvas, 0, 0);
        }
        return flood(wired);
      }
      if (shut > 0 && stop) {
        if (!calm) {
          const [small, share] = [0.4, between(shut * 1.4 - 0.4, 0, 0.9)];
          trail ??= Object.assign(document.createElement("canvas"), { width: Math.round(canvas.width * small), height: Math.round(canvas.height * small) });
          const soft = trail.getContext("2d")!;
          soft.globalAlpha = seconds > 0 ? 0.2 : 1;
          soft.drawImage(canvas, 0, 0, trail.width, trail.height);
          pen.globalAlpha = share;
          pen.drawImage(trail, 0, 0, eye.width, height);
          pen.globalAlpha = 1;
          stop.streaks(pen, eye, palette, between(shut * 2 - 1, 0, 1), time);
        }
        stop.lids(pen, eye, shut, calm, palette.night);
        return true;
      }
      trail = null;
      // How far from still it is: whoever runs it stops when there's nothing left to see.
      return moving();
    },
    /** Where the figure stands, for what has to stand beside it. */
    get eye() {
      return eye;
    },
    gleam,
    box,
  };
}
export type SceneView = ReturnType<typeof makeScene>;

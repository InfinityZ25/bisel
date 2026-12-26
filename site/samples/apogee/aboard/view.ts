import { createDust } from "./dust.js";
import { PROBE, ground } from "./land.js";
import { at, between, blend, ease, grown, mix, moved, placed, soon, towards, turned, unit, type Mat, type Vec } from "./maths.js";
import { between as blended, poseOf, posePerson, stride, type Pose } from "./person.js";
import { CEILING, CORD, FEET, FLOOR, HATCH, STAND } from "./shape.js";
import type { Item, Picture } from "./stage.js";
import { LINE, VISITOR, rocks, type Chapter, type Happened, type Trip } from "./trip.js";
import { poseWren } from "./wren.js";

/* What's looked at, from where, and in what light. The trip knows nothing of it. */

/** How many prints go in one shape, and pieces in the line. */
export const PRINTS = 24;
export const PIECES = 20;

export type Look = { aspect: number; /** They'd rather not see things move. */ calm: boolean; /** How much of the shaking they want, from none to all of it. */ shakes: number; /** And how much of the dust and spray. */ sparks: number; stripe: Vec; /** Flags planted on other days. */ flags: readonly number[]; prints: Trip["prints"] };
type Light = Pick<Picture, "over" | "under" | "nadir" | "exposure" | "stars"> & { sun: Vec; bright: number; tone: Vec };

const ORBIT: Light = { sun: unit([-0.7, 0.45, 0.55]), bright: 1, tone: [2.15, 2.05, 1.9], over: [0.012, 0.014, 0.02], under: [0.2, 0.34, 0.55], nadir: unit([-0.06, -0.97, -0.35]), exposure: 1.15, stars: 1 };
const DEEP: Light = { ...ORBIT, under: [0.03, 0.04, 0.06] };
const LUNAR: Light = { ...ORBIT, under: [0.13, 0.125, 0.115], nadir: unit([-0.42, -0.86, -0.3]) };
const GROUND: Light = { ...ORBIT, sun: unit([-0.75, 0.36, 0.45]), tone: [2.5, 2.4, 2.2], over: [0.01, 0.01, 0.012], under: [0.16, 0.155, 0.145], nadir: [0, -1, 0] };
const AIR: Light = { ...ORBIT, over: [0.25, 0.4, 0.7], under: [0.1, 0.2, 0.3], nadir: [0, -1, 0], exposure: 1, stars: 0 };
const lights: Record<Chapter, Light> = { aboard: ORBIT, outside: ORBIT, burn: ORBIT, across: DEEP, above: LUNAR, down: GROUND, landed: GROUND, moon: GROUND, up: GROUND, back: DEEP, near: ORBIT, fall: ORBIT, sea: AIR };
/** Where the next picture has nothing to do with the last one. */
const CUTS: Chapter[] = ["down", "back", "sea"];
const CABIN: Chapter[] = ["aboard", "burn", "across", "above", "landed", "back", "near"];
const there = (chapter: Chapter) => ["down", "landed", "moon", "up"].includes(chapter);

export function createView() {
  const dust = createDust();
  let eye: Vec | null = null;
  let to: Vec = [0, 0, 0];
  let pose: Pose = poseOf("drift");
  let light = ORBIT;
  let [open, lamps, crouch, high, cut, clock, puffs, shake] = [1, 0.36, 0, 0.36, 1, 0, 0, 0];
  let chapter: Chapter | null = null;
  let raised = 0;

  /** Where to stand, so that so much of it fits in what there is to see it in. */
  const frame = (trip: Trip, aspect: number): { about: Vec; tall: number; wide: number; side: number; over: number; high: number } => {
    const { you, ship } = trip;
    const base = { side: 0, over: 0.03, high: 0.36 };
    if (trip.chapter === "outside" || trip.way?.then === "out") {
      const [x, y] = trip.chapter === "outside" ? [you.x, you.y] : [4, -1];
      const off = Math.hypot(x, y);
      return { ...base, about: [x * 0.74, y * 0.74 - 0.1, 0.4], tall: 8.6 + off * 0.42, wide: 9 + Math.abs(x) * 0.62, side: 0.16, over: 0.11 };
    }
    if (trip.chapter === "moon" || trip.way?.then === "ground" || trip.way?.then === "home") {
      const x = you.inside ? ship.x + you.x : you.x;
      const y = you.inside ? ship.y + you.y : you.y;
      const foot = ground(x);
      const up = Math.max(0, y - foot - STAND);
      const by = 1 - ease(Math.abs(x - ship.x), 7, 20);
      return { ...base, about: [x + you.face * (1 - by) * 0.9 - by * 1.6, foot + 1.75 + up * 0.62 + by * 1.3, 0], tall: 6.2 + up * 0.7 + by * 3.4, wide: 6.6 + by * 2.5, side: 0.02, over: 0.075 };
    }
    switch (trip.chapter) {
      case "down": case "up": {
        const height = Math.max(0, ship.y + FEET - ground(ship.x));
        return { ...base, about: [ship.x, ship.y - 2.2 - Math.min(7.5, height * 0.13), 0], tall: 15.5 + Math.min(34, height * 0.5), wide: 12, side: 0.1, over: 0.1 + 0.12 * ease(height, 5, 60) };
      }
      case "burn": return { ...base, about: [ship.x, ship.y - 1.7, 0], tall: 11.5, wide: 8, side: 0.06, over: 0.05 };
      case "fall": return { ...base, about: [0, 1 + 5 * ease(trip.chute, 0.1, 0.9), 0], tall: 14 + 10 * ease(trip.chute, 0.1, 0.9), wide: 10, side: 0.05, over: trip.chute > 0.1 ? 0.12 : 0.05 };
      case "sea": return { ...base, about: [0, 3.4, 0], tall: 12, wide: 9.5, side: 0.12, over: 0.07 };
      default: return { ...base, about: [ship.x + you.x * 0.12, ship.y + 0.12 + you.y * 0.05, 0], tall: 6.5, wide: 7.1, side: -you.x * 0.012, over: 0.015 + (aspect < 1 ? 0.02 : 0) };
    }
  };

  /** What happened leaves its mark on what's seen. */
  const mark = (what: Happened, hard: number, trip: Trip, look: Look) => {
    if (what === "fell") crouch = 0.22 * hard + 0.06;
    if (what === "land" && !look.calm) shake = hard;
    if (look.calm) return;
    const { you, ship } = trip;
    const spot: Vec = you.inside ? [ship.x + you.x, ship.y + you.y, you.z] : [you.x, you.y, you.z];
    switch (what) {
      case "step": return you.inside ? undefined : dust.kick([you.x, you.y - STAND, 0], 3, 0.6 + hard * 0.4);
      case "fell": return dust.kick([you.x, you.y - STAND, 0], 10, 0.8 + hard);
      case "jump": return you.inside ? undefined : dust.kick([you.x, you.y - STAND, 0], 7, 1);
      case "pull": return dust.bits([you.x + 0.5, you.y + 0.7, 0.2], 14, 0.4);
      case "take": case "rock": case "stow": return dust.ring([spot[0] + you.face * 0.4, spot[1] - (what === "rock" ? 0.5 : 0), 0.6], look.stripe);
      case "wake": return dust.ring([PROBE, ground(PROBE) + 1.2, 0.5], [0.3, 1, 0.55], 1.5);
      case "power": return dust.ring([0, 1, 3.6], look.stripe, 4);
      case "drink": return dust.wet([spot[0], spot[1] + 0.4, spot[2] + 0.3]);
      case "part": return dust.bits([ship.x, ship.y - 2.9, 0], 60, 3);
      case "splash": return dust.splash([0, 0, 0], 90);
    }
  };

  const picture = (trip: Trip, look: Look, seconds: number): Picture => {
    const { you, ship } = trip;
    const calm = look.calm;
    clock += calm ? 0 : seconds;
    const first = chapter === null;
    if (chapter !== trip.chapter) {
      if (!first && CUTS.includes(trip.chapter)) {
        (cut = 0), (eye = null);
        if (trip.chapter !== "sea") dust.clear();
      }
      chapter = trip.chapter;
    }
    dust.allow(look.sparks);
    for (const { what, hard } of trip.news) mark(what, hard, trip, look);
    cut = Math.min(1, cut + seconds / 0.8);

    /* ---- How you hold yourself ---- */
    const fast = Math.hypot(you.vx, you.vy);
    const floating = !you.grounded && !(you.inside && trip.weight > 0.3) && chapter !== "moon";
    let goal: Pose;
    crouch = Math.max(0, crouch - seconds);
    if (you.sitting) goal = poseOf("sit");
    else if (you.busy) goal = poseOf(you.busy.pose);
    else if (you.holding) goal = poseOf("carry");
    else if (floating) {
      const sway = Math.sin(clock * 0.9) * 0.12;
      goal = blended(poseOf("drift"), poseOf("fly"), ease(Math.abs(you.vx), 0.7, 2.2) * (you.inside ? 0.75 : 1));
      goal = { ...goal, armL: [goal.armL[0] + sway, goal.armL[1], goal.armL[2]], armR: [goal.armR[0] - sway, goal.armR[1], goal.armR[2]], legL: [goal.legL[0] - sway, goal.legL[1], goal.legL[2]], legR: [goal.legR[0] + sway, goal.legR[1], goal.legR[2]] };
    } else if (crouch > 0) goal = poseOf("crouch");
    else if (you.grounded) goal = stride(you.stride, Math.min(1, fast / 1.7));
    else goal = Math.abs(you.vx) > 2 && you.vy < 1.2 && you.vy > -1.2 ? stride(you.stride, 1) : poseOf(you.vy > -0.4 ? "leap" : "fall");
    pose = first ? goal : blended(pose, goal, soon(seconds, 0.09));

    /* ---- The light ---- */
    const heavy = soon(seconds, 0.7);
    const wish = lights[chapter];
    let [over, under, nadir] = [wish.over, wish.under, wish.nadir];
    if (chapter === "across") under = blend(blend(ORBIT.under, DEEP.under, ease(trip.far, 0, 0.12)), LUNAR.under, ease(trip.far, 0.75, 1));
    if (chapter === "across") nadir = unit(blend(ORBIT.nadir, LUNAR.nadir, ease(trip.far, 0.6, 1)));
    if (chapter === "back") under = blend(LUNAR.under, DEEP.under, 1 - ease(trip.far, 0.8, 1));
    if (chapter === "back" || chapter === "near") under = blend(ORBIT.under, under, ease(trip.far, 0, 0.12));
    let stars = wish.stars;
    if (chapter === "fall") {
      const thick = 1 - ease(trip.high, 6, 70);
      over = blend(ORBIT.over, AIR.over, thick);
      under = blend(ORBIT.under, AIR.under, thick);
      stars = 1 - thick;
    }
    const share = first || !eye ? 1 : heavy;
    light = { sun: unit(blend(light.sun, wish.sun, share)), bright: mix(light.bright, wish.bright, share), tone: blend(light.tone, wish.tone, share), over: blend(light.over, over, share), under: blend(light.under, under, share), nadir: unit(blend(light.nadir, nadir, share)), exposure: mix(light.exposure, wish.exposure, share), stars };
    const inside = CABIN.includes(chapter) && !(trip.way && ["out", "ground"].includes(trip.way.then) && trip.way.stops.length < 2);
    const openGoal = inside ? 1 : trip.way?.then === "home" ? 0 : trip.way?.then === "in" && trip.way.stops.length < 3 ? 1 : 0;
    open = first || !eye ? openGoal : open + (openGoal - open) * soon(seconds, 0.3);
    if (Math.abs(openGoal - open) < 0.004) open = openGoal;
    lamps = mix(lamps, trip.wing >= 3 ? 1 : 0.36, first ? 1 : soon(seconds, 0.35));

    /* ---- Where from ---- */
    const seen = frame(trip, look.aspect);
    let highGoal = seen.high;
    const away = Math.max(seen.tall / (2 * seen.high), seen.wide / (2 * seen.high * look.aspect));
    let eyeGoal: Vec = [seen.about[0] + away * seen.side, seen.about[1] + away * seen.over, seen.about[2] + away];
    let toGoal = seen.about;
    if (you.looking) {
      highGoal = Math.min(0.5, 0.36 / Math.min(1, look.aspect));
      // Through the middle of it, at whatever there is to see.
      const far = sky(trip, look.aspect, clock);
      const [x, y, z] = chapter === "across" && trip.far > 0.45 ? far.moon!.way : chapter === "across" || chapter === "back" || chapter === "landed" ? unit(blend([0, 0, 0], far.world!.up, -1)) : chapter === "above" ? ([-0.24, -0.16, -1] as Vec) : ([0, -0.16, -1] as Vec);
      const [dx, dy] = [between(-x / z, -0.5, 0.5), between(-y / z, -0.35, 0.35)];
      eyeGoal = [ship.x - dx * 1.5, ship.y + 0.75 - dy * 1.5, -1.45];
      toGoal = [ship.x, ship.y + 0.75, -2.95];
    }
    if (there(chapter)) eyeGoal[1] = Math.max(eyeGoal[1], ground(eyeGoal[0], eyeGoal[2]) + 1.3);
    const follow = first || !eye ? 1 : calm && you.looking ? 1 : soon(seconds, chapter === "moon" || chapter === "outside" ? 0.42 : 0.36);
    // What moves fast is followed as it goes, not a third of a second later.
    const lead: Vec = follow === 1 || !["down", "up"].includes(chapter) ? [0, 0, 0] : [ship.vx * seconds, ship.vy * seconds, 0];
    const from: Vec = eye ?? eyeGoal;
    eye = blend([from[0] + lead[0], from[1] + lead[1], from[2]], eyeGoal, follow);
    to = blend([to[0] + lead[0], to[1] + lead[1], to[2]], toGoal, follow);
    high = mix(high, highGoal, follow);
    shake *= 1 - soon(seconds, 0.25);
    const shaken = calm ? 0 : look.shakes * (shake * 0.16 + (["burn", "up", "down"].includes(chapter) ? ship.engine * 0.022 : 0) + (chapter === "fall" ? ship.hot * 0.1 : 0));
    const [sx, sy] = [Math.sin(clock * 61) * 0.6 + Math.sin(clock * 97 + 1) * 0.4, Math.sin(clock * 73 + 2) * 0.6 + Math.sin(clock * 109) * 0.4];

    /* ---- What there is ---- */
    const her = turned(at(ship.x, ship.y, 0), "z", ship.turn);
    const where = you.inside ? moved(her, you.x, you.y, you.z) : at(you.x, you.y, you.z);
    const items: Item[] = [];
    const clear: Item[] = [];
    if (chapter !== "moon" || Math.abs(you.x - ship.x) < 60) {
      items.push({ shape: "wren", parts: poseWren(her, { door: ship.door, left: ship.left, right: ship.right, legs: ship.legs, lower: ship.lower, dish: 0.5 * Math.sin(clock * 0.2) }) });
      clear.push({ shape: "panes", parts: [her] });
    }
    // On a chair the middle of you is lower down, and further back.
    const body = posePerson(you.sitting ? moved(where, 0.02, 0.02, 0) : where, you.face, you.turn, pose);
    if (!you.looking) items.push({ shape: "person", parts: body });
    if (open > 0.01) {
      items.push({ shape: "ball", parts: [turned(moved(her, trip.ball.x, trip.ball.y, 0.5), "z", trip.ball.turn)] });
      items.push({ shape: "duck", parts: [turned(moved(her, trip.duck.x, trip.duck.y, 0.55), "z", trip.duck.turn)] });
      items.push({ shape: "bell", parts: [turned(moved(her, CORD.x, CEILING - 0.05, 0.3), "z", trip.bell.swing)] });
      if (trip.parcel.where === "in") items.push({ shape: "parcel", parts: [moved(her, 0.86, FLOOR + 0.31, -1.35)] });
      for (const drop of trip.drops) {
        const wobble = calm ? 0 : 0.12 * Math.exp(-drop.age * 0.6) * Math.sin(drop.age * 9);
        clear.push({ shape: "drop", parts: [grown(moved(her, drop.x, drop.y, drop.age < 0.8 ? mix(-2.35, 0.3, ease(drop.age, 0.2, 0.8)) : 0.3), drop.size * (1 + wobble), drop.size * (1 - wobble), drop.size)] });
      }
    }
    if (chapter === "outside" || chapter === "aboard") {
      items.push({ shape: "visitor", parts: [turned(turned(at(VISITOR.x, VISITOR.y, -0.7), "z", VISITOR.turn), "y", trip.time * 0.03)] });
      if (trip.parcel.where !== "in") items.push({ shape: "parcel", parts: [trip.parcel.where === "held" ? moved(body[1], 0, 0.16, 0.58) : turned(turned(at(trip.parcel.x, trip.parcel.y, 0.9), "z", trip.parcel.turn), "y", trip.parcel.turn * 0.6)] });
    }
    if (chapter === "outside" || trip.way?.then === "out" || trip.way?.then === "in") items.push({ shape: "line", parts: line(placed(her, [2.9, HATCH.y + 0.5, 0.35]), placed(body[0], [0.2, 0.05, 0.1]), calm ? 0 : clock) });
    const glows: { at: Vec; size: number; tone: Vec; much: number }[] = [];
    if (there(chapter)) {
      items.push({ shape: "land", parts: [at()] });
      if (chapter !== "down") {
        for (const x of look.flags) if (trip.flag === null || Math.abs(x - trip.flag) > 0.4) items.push(flag(x, 1));
        if (trip.flag !== null) {
          raised = first || chapter === "landed" ? 1 : Math.min(1, raised + seconds / 1.1);
          items.push(flag(trip.flag, ease(raised, 0, 1)));
        } else raised = 0;
      }
      if (chapter === "moon" || chapter === "landed") {
        rocks.forEach(({ id, x }) => {
          if (!trip.rocks.includes(id)) items.push({ shape: id, parts: [grown(turned(at(x, ground(x) + 0.16, 0.05), "y", x), 0.27, 0.22, 0.25)] });
        });
        const stands = turned(at(PROBE, ground(PROBE) - 0.02, -0.75), "z", trip.probe ? 0 : 0.05);
        items.push({ shape: "probe", parts: [stands, turned(turned(moved(stands, -0.3, 1.3, 0), "z", trip.probe ? -0.55 : 1.05), "x", 0.2)] });
        if (trip.probe) glows.push({ at: [PROBE + 0.2, ground(PROBE) + 0.66, -0.3], size: 0.45, tone: [0.25, 1.3, 0.6], much: 0.75 });
        for (let first_ = 0; first_ < look.prints.length + trip.prints.length; first_ += PRINTS) {
          const some = Array.from({ length: PRINTS }, (_, index) => look.prints[first_ + index] ?? trip.prints[first_ + index - look.prints.length]);
          if (!some.some((each) => each && Math.abs(each.x - you.x) < 16)) continue;
          items.push({ shape: "prints", parts: some.map((each) => (each ? print(each) : NOWHERE)), bright: true });
        }
      }
    }
    if (chapter === "fall" || chapter === "sea") {
      if (trip.chute > 0) {
        const [wide, tall] = chapter === "sea" ? [0.7 + 0.3 * trip.chute, 0.85 + 0.15 * trip.chute] : [mix(0.06, 1, ease(trip.chute, 0.35, 1)), mix(0.35, 1, ease(trip.chute, 0, 0.5))];
        const top = moved(her, 0, 4.85 - (chapter === "sea" ? 9 * ease(1 - trip.chute, 0.7, 1) : 0), 0);
        // On the water there's no wind in them. They come down all round her and go under.
        const spread = chapter === "sea" ? 0.34 + 2.15 * ease(1 - trip.chute, 0, 0.8) : 0.34 * wide;
        for (const [turn, lean] of [[0.4, 1], [0.4 + 2.094, 1], [0.4 + 4.189, 1]]) items.push({ shape: "chute", parts: [grown(turned(turned(turned(top, "y", turn), "z", spread * lean), "y", -turn), wide, tall, wide)] });
      }
      if (chapter === "sea") items.push({ shape: "water", parts: [at(0, 0, 0)], bright: true });
    }

    /* ---- And what flies about ---- */
    if (!calm) {
      puffs += seconds;
      if (puffs > 0.03) {
        puffs = 0;
        const [ax, ay] = [you.vx - before[0], you.vy - before[1]];
        if (chapter === "outside" && !trip.way && Math.hypot(ax, ay) > 0.03) dust.puff(placed(body[1], [0, 0.3, -0.42]), [Math.sign(ax) * Math.min(1, Math.abs(ax) * 12), Math.sign(ay) * Math.min(1, Math.abs(ay) * 12)]);
        if (chapter === "moon" && !you.grounded && you.boost < 1 && trip.held) dust.puff(placed(body[1], [0, 0, -0.35]), [0, 1]);
        if ((chapter === "down" || chapter === "up") && trip.dust > 0.05) for (let each = 0; each < 3; each += 1) dust.sweep([ship.x, ground(ship.x), 0], trip.dust);
        before = [you.vx, you.vy];
      }
      dust.go(seconds);
    }
    const lamp = placed(body[2], [0, 0.31, 0.15]);
    if (!you.inside) glows.push({ at: lamp, size: 0.28, tone: [0.9, 0.95, 1], much: 0.25 });

    const far = there(chapter) ? 420 : 160;
    return {
      time: clock, exposure: light.exposure * ease(cut, 0.12, 1),
      eye: [eye[0] + sx * shaken, eye[1] + sy * shaken, eye[2]], to: [to[0] + sx * shaken * 0.6, to[1] + sy * shaken * 0.6, to[2]], high, near: you.looking ? 0.06 : 0.4, far,
      sun: { way: light.sun, bright: light.bright, tone: light.tone }, over: light.over, under: light.under, nadir: light.nadir, slip: 0, stars: light.stars,
      ...sky(trip, look.aspect, clock),
      ship: her, open, lamps, bell: ship.bell, glow: ship.hot, burn: ship.engine, scorch: ship.scorch, dust: you.dust,
      haze: chapter === "sea" ? { tone: [0.42, 0.62, 0.85], thick: 0.011 } : { tone: [0, 0, 0], thick: 0 },
      ...shadows(trip, open),
      stripe: look.stripe, items, clear, fire: { push: ship.engine, hot: ship.hot, foot: there(chapter) ? ground(ship.x) : -1e4 }, ...dust.fill(glows),
    };
  };
  let before: [number, number] = [0, 0];
  /** Whether anything's still on its way when nobody's touching it. */
  return { picture, clear: dust.clear };
}
export type View = ReturnType<typeof createView>;

const NOWHERE: Mat = grown(at(0, -500, 0), 0);
const print = ({ x, y, face }: Trip["prints"][number]): Mat => {
  const lean = Math.atan2(ground(x + 0.15, y) - ground(x - 0.15, y), 0.3);
  return turned(turned(at(x, ground(x, y) + 0.012, y), "z", lean), "y", face < 0 ? Math.PI : 0);
};
const flag = (x: number, up: number): Item => {
  const pole = turned(at(x, ground(x) - (1 - up) * 0.9, -0.12), "z", (1 - up) * 0.5);
  return { shape: "flag", parts: [pole, moved(pole, 0, 1.75, 0)] };
};
/** Slack, and moving a little by itself, until there's none left. */
function line(from: Vec, to: Vec, time: number): Mat[] {
  const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const slack = Math.max(0.05, 1.6 * (1 - long / LINE));
  const point = (share: number): Vec => {
    const loose = Math.sin(share * Math.PI) * slack;
    return [mix(from[0], to[0], share) + loose * 0.35 * Math.sin(share * 7 + time * 0.5), mix(from[1], to[1], share) - loose * (0.75 + 0.3 * Math.sin(share * 5 + time * 0.7)), mix(from[2], to[2], share) + loose * 0.5];
  };
  return Array.from({ length: PIECES }, (_, piece) => {
    const [a, b] = [point(piece / PIECES), point((piece + 1) / PIECES)];
    return grown(towards(a, b), 1, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 1);
  });
}
/** Where it has to be sharp. */
function shadows({ chapter, you, ship }: Trip, open: number): Pick<Picture, "about" | "reach"> {
  if (chapter === "moon") return { about: [you.x + 1.5, you.y, 0], reach: Math.abs(you.x - ship.x) < 26 ? 19 : 11 };
  if (chapter === "down" || chapter === "up") return { about: [ship.x + 4, ground(ship.x) + 4, 0], reach: 26 };
  if (chapter === "outside") return { about: [you.x * 0.5, you.y * 0.5, 0], reach: 15 };
  return { about: [ship.x, ship.y, 0], reach: open > 0.5 ? 9 : 14 };
}
/** The world and the Moon, wherever they are by now. On a screen that's taller than it's wide they're over and under her, not beside her. */
function sky(trip: Trip, aspect: number, time: number): Pick<Picture, "world" | "moon"> {
  const { chapter, high, along, far } = trip;
  const wide = ease(aspect, 0.8, 1.7);
  const below: Vec = [0.06, 0.97, 0.37];
  /** Looked past her at: across, up. */
  const past = (x: number, y: number): Vec => unit([x, y, -1]);
  const minus = ([x, y, z]: Vec): Vec => [-x, -y, -z];
  const away = minus(past(mix(-0.06, -0.47, wide), mix(-0.47, -0.17, wide)));
  const orbit = { world: { high, along, up: unit(below) }, moon: { way: unit([0.62, 0.36, -0.75] as Vec), wide: 0.012 } };
  switch (chapter) {
    case "aboard": case "outside": case "near": return orbit;
    case "burn": return { ...orbit, world: { ...orbit.world, up: unit(blend(below, [0.34, 0.86, 0.3], ease(trip.speed, 7.7, 10.9))) } };
    case "across": {
      const turn = ease(far, 0.62, 1);
      const seen = past(mix(0.07, 0.46, wide), mix(0.42, 0.2, wide));
      return {
        world: { high, along: along + time * 40, up: unit(blend([0.34, 0.86, 0.3], away, ease(far, 0, 0.1))) },
        moon: { way: unit(blend(seen, [-0.42, -0.86, -0.3], turn)), wide: mix(0.012, 0.16, far ** 2) + 0.78 * turn ** 2 },
      };
    }
    case "above": return { world: { high: 384400 * 0.35, along: time * 40, up: minus(past(0.4, 0.24)) }, moon: { way: unit([-0.42, -0.86, -0.3]), wide: 0.94 } };
    case "back": {
      const turn = 1 - ease(far, 0.55, 1);
      return {
        world: { high: Math.max(high, 420), along: along + time * 40, up: unit(blend(away, below, ease(1 - far, 0.86, 1))) },
        moon: { way: unit(blend([-0.1, -0.7, -0.7], past(mix(0.07, 0.46, wide), mix(0.42, 0.2, wide)), turn)), wide: 0.012 + 0.6 * (1 - turn) ** 2 },
      };
    }
    // From there it's always in the same place, a little over the hills.
    case "down": case "landed": case "moon": case "up": return { world: { high: 9e4, along: time * 25, up: minus(past(mix(0.12, 0.33, wide), mix(0.25, 0.205, wide))) }, moon: null };
    case "fall": return { world: { high: Math.max(0.3, high), along: along + trip.since * 6, up: unit([0.05, 0.985, high > 12 ? 0.17 : mix(0.06, 0.17, ease(high, 2, 12))]) }, moon: null };
    case "sea": return { world: { high: 0.02, along: 0, up: [0, 1, 0] }, moon: null };
  }
}

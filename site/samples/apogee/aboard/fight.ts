import { armOf } from "./arms.js";
import { bigName, foeOf, waveOf, type Fight, type Foe, type FoeName, type Loot, type Power } from "./foes.js";
import { FAR } from "./land.js";
import { soon } from "./maths.js";
import { STAND } from "./shape.js";
import { heartsOf, ladder, near, say, type Input, type Trip, type Way } from "./state.js";
import { footing } from "./walk.js";

/*
 * Whoever else is out there, and what you do about it. One stick runs, the other
 * one points and shoots. Nobody's hurt by any of it: they pop, and go home, and
 * so do you. What's been seen off stays seen off.
 */

/** Where your arm is fixed to you, and how far along it whatever's shot comes out. */
export const ARM = { x: 0.1, y: 0.47, long: 0.72 };
/** How far any of them notices you, and how far away something's shot at by itself. */
const NOTICES = 13;
const SEES = 15;
/** Seconds that a power lasts, and that whatever's dropped lies there. */
const LASTS = 9;
const LIES = 16;
/** How soon after one the next has to be for it to be a row of them. */
const ROW = 3.2;

export const isArmed = ({ made }: Pick<Trip, "made">) => made.blaster > 0;
/** Whether there's anybody to be seen off just now. */
export const isOn = ({ chapter, fight }: Trip) => chapter === "walk" && (fight.foes.length > 0 || fight.siege > 0);
/** The big one, if it's here. */
export const theBig = ({ fight }: Trip) => fight.foes.find(({ kind }) => kind === "big");
export const nameOfBig = ({ world }: Trip) => bigName(world.index);

const shoulder = ({ you }: Trip): Way => [you.x + ARM.x * you.face, you.y + ARM.y];
/** The nearest of them, from where your arm is. */
export function nearest({ fight }: Trip, x: number, y: number, reach = SEES): Foe | null {
  let [best, off] = [null as Foe | null, reach];
  for (const foe of fight.foes) {
    const far = Math.hypot(foe.x - x, foe.y - y) - foe.wide / 2;
    if (far < off) [best, off] = [foe, far];
  }
  return best;
}
const turnTo = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/* ---- Who comes, and when ---- */

function come(trip: Trip, kind: FoeName, x: number, high: number, small = false): Foe {
  const { world, fight } = trip;
  const { strong, wide } = foeOf[kind];
  const at = Math.max(-FAR + 2, Math.min(FAR - 2, x));
  // Those further on take a little more, and so does whoever comes late in a long siege.
  const most = kind === "big" ? strong + 5 * Math.max(0, Math.min(8, world.index - 2)) + fight.siege : (small ? 1 : strong) * (1 + 0.09 * Math.min(9, world.index - 1) + 0.04 * fight.siege);
  const own = (fight.count + fight.foes.length * 1.7 + x * 0.31) % 6.28;
  const foe: Foe = { kind, x: at, y: world.ground(at) + high, vx: 0, vy: 0, face: Math.sign(trip.you.x - at) || 1, left: most, most, wide: small ? wide * 0.72 : wide, age: 0, waits: 1.4 + (own % 1.3), cold: 0, hit: 0, grounded: false, own, does: "hover", turns: 0 };
  fight.foes.push(foe);
  return foe;
}
/** All of them, one beside the other, from high up. */
const arrive = (trip: Trip, who: readonly FoeName[], x: number) => who.forEach((kind, index) => come(trip, kind, x + (index - (who.length - 1) / 2) * 2.3, 9 + (index % 3) * 2.4));

/** Whoever waits where you've got to comes, and the big one after the last of them. */
function call(trip: Trip, dt: number) {
  const { you, fight, world } = trip;
  if (!isArmed(trip) || fight.foes.length) return;
  if (fight.waits > 0) return void (fight.waits -= dt);
  if (fight.siege) {
    arrive(trip, waveOf(fight.siege, world.index), you.x + (you.x > 0 ? -5 : 5));
    return say(trip, "raid");
  }
  if (fight.won) return;
  const which = fight.raids.findIndex((raid) => !raid.done && (raid.big ? fight.raids.every((other) => other.done || other === raid) && Math.abs(ladder(trip) - you.x) > 9 : Math.abs(raid.x - you.x) < NOTICES));
  if (which < 0) return;
  const { big, who, x } = fight.raids[which];
  fight.raid = which;
  if (!big) return arrive(trip, who, x), say(trip, "raid");
  come(trip, "big", you.x + (you.x > 0 ? -6 : 6), 13);
  say(trip, "big");
}
/** Nobody's left of those who came. */
function clear(trip: Trip) {
  const { fight, world } = trip;
  if (fight.foes.length) return;
  if (fight.siege) {
    trip.wave = Math.max(trip.wave, fight.siege);
    Object.assign(fight, { siege: fight.siege + 1, waits: 3 });
    return say(trip, "beaten");
  }
  if (fight.raid === null) return;
  fight.raids[fight.raid].done = true;
  Object.assign(fight, { raid: null, waits: 2.6 });
  say(trip, "beaten");
  if (fight.raids.some(({ done }) => !done)) return;
  fight.won = true;
  if (!trip.safe.includes(world.index)) trip.safe.push(world.index);
  say(trip, "safe");
}
/** You're gone, and so are they, until you're back. Whoever's been seen off stays away. */
export function part(trip: Trip) {
  const { fight } = trip;
  const raid = fight.raid === null ? null : fight.raids[fight.raid];
  if (raid && !raid.big) {
    const left = fight.foes.filter(({ kind, wide }) => wide >= foeOf[kind].wide).map(({ kind }) => kind);
    raid.who = left.length ? left : ["bob"];
  }
  Object.assign(fight, { foes: [], shots: [], loot: [], raid: null, siege: 0, waits: 3, row: 0, power: null, up: 0 });
}

/* ---- What you do ---- */

/** How often, with how many levels of it, and what's been picked up. */
const paceOf = ({ made, arm, fight }: Trip) => armOf[arm].every * 0.93 ** (made.blaster - 1) * (fight.power?.kind === "quick" ? 0.45 : 1);
const hardOf = ({ made, arm }: Trip) => armOf[arm].hard * (1 + 0.22 * (made.blaster - 1));

function shoot(trip: Trip, input: Input, dt: number) {
  const { fight, you, arm } = trip;
  fight.cool = Math.max(0, fight.cool - dt);
  const [x, y] = shoulder(trip);
  const leans = !!input.lean && Math.hypot(...input.lean) > 0.3;
  const way = leans ? input.lean : input.aim;
  const wants = leans || !!input.shoot;
  // With nowhere to point it's whoever's nearest.
  const by = way ? null : nearest(trip, x, y);
  let angle = way ? Math.atan2(way[1], way[0]) : by ? Math.atan2(by.y - y, by.x - x) : you.face < 0 ? Math.PI : 0;
  const points = !!way && (wants || trip.by === "keys");
  if (way && fight.foes.length) {
    // A thumb isn't a mouse. Nearly at one of them is at it.
    const room = trip.by === "keys" ? 0.07 : 0.3;
    let least = room;
    for (const foe of fight.foes) {
      const far = Math.hypot(foe.x - x, foe.y - y);
      if (far > SEES + 2) continue;
      const ahead = far / armOf[arm].fast;
      const off = turnTo(Math.atan2(way[1], way[0]), Math.atan2(foe.y + foe.vy * ahead * 0.7 - y, foe.x + foe.vx * ahead * 0.7 - x));
      if (Math.abs(off) < Math.abs(least)) (least = off), (angle = Math.atan2(way[1], way[0]) + off);
    }
  }
  const up = isArmed(trip) && !trip.rover?.on && (wants || (points && isOn(trip)));
  fight.up += ((up ? 1 : 0) - fight.up) * soon(dt, up ? 0.05 : 0.25);
  if (up || fight.up < 0.1) fight.aim += turnTo(fight.aim, angle) * (fight.up < 0.1 ? 1 : soon(dt, 0.035));
  if (!isArmed(trip) || !wants || you.busy || fight.out > 0) return;
  if (Math.abs(Math.cos(angle)) > 0.25) you.face += (Math.sign(Math.cos(angle)) - you.face) * soon(dt, 0.05);
  if (fight.cool > 0) return;
  fight.cool += paceOf(trip);
  const { fast, lasts, many } = armOf[arm];
  const large = fight.power?.kind === "large";
  for (let each = 0; each < many; each += 1) {
    const turn = angle + (each - (many - 1) / 2) * 0.17;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    fight.shots.push({ x: x + c * ARM.long, y: y + s * ARM.long, vx: c * fast + you.vx * 0.35, vy: s * fast + you.vy * 0.2, left: lasts, hard: hardOf(trip) * (large ? 2 : 1), arm, large, hops: 0 });
  }
  say(trip, "shoot");
}

/** Another thing for it to do: the next one along, or the one before. */
export function swap(trip: Trip, way: number) {
  const { arms } = trip;
  if (!isArmed(trip) || arms.length < 2) return;
  trip.arm = arms[(arms.indexOf(trip.arm) + way + arms.length) % arms.length];
  say(trip, "swap");
}

/** Takes something off one of them. It's pushed the way it was hit, and pops when there's nothing left. */
export function strike(trip: Trip, foe: Foe, hard: number, [x, y]: Way = [0, 0]) {
  const { fight } = trip;
  if (foe.left <= 0) return;
  foe.left -= hard;
  foe.hit = 0.16;
  const heavy = foe.kind === "big" ? 0.08 : foe.kind === "puff" ? 0.4 : 1;
  foe.vx += x * heavy;
  foe.vy += y * heavy;
  if (foe.left > 0) return say(trip, "hit", Math.min(1, hard / 3));
  fight.foes.splice(fight.foes.indexOf(foe), 1);
  fight.count += 1;
  fight.row = fight.ago < ROW ? fight.row + 1 : 1;
  fight.ago = 0;
  fight.gone = { x: foe.x, y: foe.y, kind: foe.kind, wide: foe.wide };
  say(trip, "pop", foe.kind === "big" ? 1 : foe.wide / 1.4);
  if (foe.kind === "puff") for (const side of [-1, 0, 1]) Object.assign(come(trip, "bob", foe.x + side * 0.7, 0, true), { y: foe.y + 0.3 * Math.abs(side), vx: side * 4, vy: 2.5, age: 1 });
  // A few more for every five in a row.
  const more = fight.row % 5 === 0 ? 3 : 0;
  if (more) say(trip, "row");
  const small = foe.wide < foeOf[foe.kind].wide;
  const many = small ? 1 : foeOf[foe.kind].pays + more;
  for (let each = 0; each < many; each += 1) drop(trip, "crystal", foe.x, foe.y, each);
  if (small) return;
  // What helps comes when it's needed, and never by chance alone.
  if (foe.kind === "big" || (trip.hearts < heartsOf(trip) && fight.count % (trip.hearts < 2 ? 2 : 4) === 0)) drop(trip, "heart", foe.x, foe.y, 1);
  else if (fight.count % 9 === 0) drop(trip, (["quick", "large", "star"] as const)[Math.floor(fight.count / 9) % 3], foe.x, foe.y, 1);
}
const drop = ({ fight }: Trip, kind: Loot["kind"], x: number, y: number, which: number) =>
  void fight.loot.push({ kind, x, y, vx: 2.4 * Math.sin(which * 2.4 + x), vy: 3.4 + 1.6 * Math.cos(which * 1.7), age: 0 });

/** One heart less, and a moment in which nothing else can happen. */
function hurt(trip: Trip, from: { x: number }) {
  const { you, fight } = trip;
  if (you.safe > 0 || fight.power?.kind === "star" || fight.out > 0 || trip.way) return;
  trip.hearts -= 1;
  you.safe = 1.7;
  you.dash = 0;
  if (!trip.rover?.on) Object.assign(you, { vx: 5.5 * (Math.sign(you.x - from.x) || 1), vy: Math.max(you.vy, 3.2), grounded: false });
  trip.jump = null;
  fight.row = 0;
  say(trip, "hurt");
  if (trip.hearts > 0) return;
  // Wren has you back before anything worse can.
  fight.out = 1.3;
  fight.shots = [];
  say(trip, "fetched");
}
/** Back to the ladder, with all your hearts. Whoever's been seen off stays away. */
function fetch(trip: Trip, dt: number) {
  const { fight, you, world, rover } = trip;
  if (fight.out <= 0) return;
  fight.out -= dt;
  you.safe = 1;
  if (fight.out > 0.65 || fight.out + dt <= 0.65) return;
  if (rover?.on) Object.assign(rover, { on: false, vx: 0 });
  const x = ladder(trip) + 0.9;
  Object.assign(you, { x, y: world.ground(x) + STAND + 0.6, vx: 0, vy: 0, dash: 0, grounded: false, turn: 0 });
  part(trip);
  trip.hearts = heartsOf(trip);
}

/* ---- What they do ---- */

function live(trip: Trip, foe: Foe, dt: number) {
  const { you, world, fight, time } = trip;
  foe.age += dt;
  foe.hit = Math.max(0, foe.hit - dt);
  foe.cold = Math.max(0, foe.cold - dt);
  const pace = foe.cold ? 0.35 : 1;
  const step = dt * pace;
  foe.waits -= step;
  const [dx, dy] = [you.x - foe.x, you.y + 0.2 - foe.y];
  const under = footing(world, foe.x, foe.y).high;
  if (Math.abs(dx) > 0.3) foe.face += (Math.sign(dx) - foe.face) * soon(dt, 0.2);
  /** Towards so fast across and so fast up, a bit at a time. */
  const drift = (vx: number, vy: number, takes: number) => ((foe.vx += (vx - foe.vx) * soon(step, takes)), (foe.vy += (vy - foe.vy) * soon(step, takes)));
  const sway = Math.sin(time * 1.7 + foe.own * 3);
  switch (foe.kind) {
    case "bob": {
      const back = foe.waits > 0 && foe.waits < 0.9 ? -0.7 : 1;
      if (foe.waits < 0) foe.waits = 3.4;
      drift(Math.sign(dx) * 1.75 * back + sway * 0.8, Math.max(-2.6, Math.min(2.2, (under + 1.1 + 0.8 * sway - foe.y) * 1.2)) + (Math.abs(dx) < 4 ? dy * 0.35 : 0), 0.45);
      break;
    }
    case "hop": {
      foe.vy -= Math.max(4.5, world.pull * 1.6) * step;
      if (!foe.grounded) break;
      foe.vx *= 1 - soon(step, 0.08);
      if (foe.waits > 0) break;
      Object.assign(foe, { vx: Math.sign(dx) * Math.min(3.6, 1.6 + Math.abs(dx) * 0.4), vy: 4 + 1.4 * Math.abs(sway), grounded: false, waits: 0.5 + 0.5 * Math.abs(sway) });
      break;
    }
    case "dish": {
      const side = foe.own > 3.14 ? 1 : -1;
      drift(Math.max(-3.4, Math.min(3.4, (you.x + side * 4.4 + 2.6 * Math.sin(time * 0.8 + foe.own) - foe.x) * 1.3)), Math.max(-3, Math.min(3, (under + 4.3 + 0.5 * sway - foe.y) * 1.3)), 0.4);
      if (foe.waits < 0) {
        foe.waits = 2.9;
        if (Math.hypot(dx, dy) < 14) spit(trip, foe, 0);
      }
      break;
    }
    case "puff": {
      drift(Math.sign(dx) * 0.95, Math.max(-1.6, Math.min(1.4, (under + 1.9 + 0.5 * sway - foe.y) * 0.8)), 0.8);
      break;
    }
    case "big": heave(trip, foe, step, dx, foe.y - under); break;
  }
  foe.x = Math.max(-FAR, Math.min(FAR, foe.x + foe.vx * step));
  foe.y += foe.vy * step;
  const floor = footing(world, foe.x, foe.y - foe.vy * step).high + foe.wide * (foe.kind === "hop" ? 0.42 : 0.5);
  if (foe.y < floor) {
    if (foe.kind === "big" && foe.does === "dive") land(trip, foe);
    Object.assign(foe, { y: floor, vy: Math.max(0, foe.vy), grounded: true });
  } else if (foe.y > floor + 0.05) foe.grounded = false;
  // Not all in the same place.
  for (const other of fight.foes) {
    if (other === foe || other.kind === "big") continue;
    const [ax, ay] = [foe.x - other.x, foe.y - other.y];
    const [off, room] = [Math.hypot(ax, ay) || 0.01, (foe.wide + other.wide) * 0.55];
    if (off < room) (foe.vx += (ax / off) * 9 * dt), (foe.vy += (ay / off) * 5 * dt);
  }
}
/** Something pink, slow enough to walk away from. */
function spit(trip: Trip, foe: Foe, turn: number) {
  const { you, fight } = trip;
  const angle = Math.atan2(you.y + 0.2 - foe.y, you.x - foe.x) + turn;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  fight.shots.push({ x: foe.x + c * foe.wide * 0.6, y: foe.y + s * foe.wide * 0.6, vx: c * 4.8, vy: s * 4.8, left: 4.2, hard: 1, arm: "foe", large: false, hops: 0 });
  say(trip, "splat", 0.4);
}
/** The big one: it hovers, it takes a breath and spits, it comes down where you were, and then it has to sit for a while. */
function heave(trip: Trip, foe: Foe, dt: number, dx: number, over: number) {
  const { fight } = trip;
  const wish = (vx: number, vy: number, takes: number) => ((foe.vx += (vx - foe.vx) * soon(dt, takes)), (foe.vy += (vy - foe.vy) * soon(dt, takes)));
  const then = (does: Foe["does"], waits: number) => void Object.assign(foe, { does, waits });
  // Nearly beaten, it's in more of a hurry.
  const pace = foe.left < foe.most * 0.4 ? 1.3 : 1;
  switch (foe.does) {
    case "hover": {
      wish(Math.max(-2.6, Math.min(2.6, dx * 0.8)) * pace, Math.max(-4, Math.min(3, (5 - over) * 1.4)), 0.5);
      if (foe.waits > 0 || Math.abs(over - 5) > 2) return;
      foe.turns += 1;
      return then(foe.turns % 2 ? "aim" : "dive", foe.turns % 2 ? 0.9 : 0.75);
    }
    case "aim": {
      wish(0, 0, 0.15);
      if (foe.waits > 0) return;
      for (const turn of [-0.42, 0, 0.42]) spit(trip, foe, turn);
      // It isn't alone for long.
      if (foe.turns % 4 === 1 && fight.foes.length < 4) for (const side of [-1, 1]) come(trip, "bob", foe.x + side * 2.4, 6);
      return then("hover", 2.2 / pace);
    }
    case "dive": {
      // It shakes first, over the place where it'll be.
      if (foe.waits > 0) return void wish(0, 1.2, 0.1);
      wish(0, -15, 0.12);
      return;
    }
    case "sit": {
      foe.vx *= 1 - soon(dt, 0.05);
      foe.vy = 0;
      if (foe.waits < 0) then("hover", 1.8 / pace);
      return;
    }
  }
}
function land(trip: Trip, foe: Foe) {
  Object.assign(foe, { does: "sit", waits: 2.4 });
  say(trip, "stomp", 1);
  const { you } = trip;
  if (you.grounded && Math.abs(you.x - foe.x) < 2.3) hurt(trip, foe);
}

/* ---- Everything that flies ---- */

function fliers(trip: Trip, dt: number) {
  const { fight, you, world, friend } = trip;
  const { ground } = world;
  const gone = new Set<Fight["shots"][number]>();
  for (const shot of fight.shots) {
    shot.left -= dt;
    if (shot.arm === "seek") {
      const to = nearest(trip, shot.x, shot.y, 10);
      if (to) {
        const [fast, now] = [Math.hypot(shot.vx, shot.vy), Math.atan2(shot.vy, shot.vx)];
        const turn = now + turnTo(now, Math.atan2(to.y - shot.y, to.x - shot.x)) * soon(dt, 0.09);
        (shot.vx = Math.cos(turn) * fast), (shot.vy = Math.sin(turn) * fast);
      }
    }
    shot.x += shot.vx * dt;
    shot.y += shot.vy * dt;
    const low = ground(shot.x) + 0.08;
    if (shot.y < low) {
      if (shot.arm === "bounce" && shot.hops < 4) (shot.y = low), (shot.vy = Math.abs(shot.vy) * 0.95 + 1), (shot.hops += 1);
      else gone.add(shot);
    }
    if (shot.left <= 0) gone.add(shot);
    if (shot.arm === "foe") {
      if (Math.hypot(shot.x - you.x, shot.y - you.y - 0.1) < 0.58) gone.add(shot), hurt(trip, shot);
      continue;
    }
    if (gone.has(shot)) continue;
    const met = fight.foes.find((foe) => near(foe, shot.x, shot.y, foe.wide / 2 + (shot.large ? 0.42 : 0.2)));
    if (!met) continue;
    gone.add(shot);
    if (shot.arm === "frost") met.cold = met.kind === "big" ? 0.7 : 2.4;
    strike(trip, met, shot.hard, [Math.sign(shot.vx) * 1.4, shot.vy * 0.04]);
  }
  if (gone.size) fight.shots = fight.shots.filter((shot) => !gone.has(shot));

  fight.loot = fight.loot.filter((loot) => {
    loot.age += dt;
    const [dx, dy] = [you.x - loot.x, you.y + 0.1 - loot.y];
    const off = Math.hypot(dx, dy);
    // Crystals come by themselves, from wherever they are. The rest from near enough.
    const comes = loot.age > 0.55 && (loot.kind === "crystal" || off < 3.2);
    if (comes) {
      const fast = 5 + loot.age * 7;
      (loot.vx += ((dx / off) * fast - loot.vx) * soon(dt, 0.09)), (loot.vy += ((dy / off) * fast - loot.vy) * soon(dt, 0.09));
    } else {
      loot.vy -= 6 * dt;
      loot.vx *= 1 - soon(dt, 0.7);
    }
    loot.x += loot.vx * dt;
    loot.y += loot.vy * dt;
    const low = ground(loot.x) + 0.35;
    if (loot.y < low) (loot.y = low), (loot.vy = Math.abs(loot.vy) > 1 ? Math.abs(loot.vy) * 0.4 : 0);
    if (loot.age < 0.3 || off > 0.75) return loot.age < LIES;
    got(trip, loot.kind);
    return false;
  });

  if (!friend?.with) return;
  // Somebody small isn't afraid of anybody.
  const bonked = fight.foes.find((foe) => foe.kind !== "big" && near(foe, friend.x, friend.y + 0.3, foe.wide / 2 + 0.4));
  if (bonked && !friend.grounded && friend.joy <= 0) (friend.joy = 0.9), strike(trip, bonked, 1, [friend.vx * 0.6, 2]);
}
function got(trip: Trip, kind: "crystal" | "heart" | Power) {
  if (kind === "crystal") return (trip.crystals += 1), say(trip, "crystal");
  if (kind === "heart") return (trip.hearts = Math.min(heartsOf(trip), trip.hearts + 1)), say(trip, "heart");
  trip.fight.power = { kind, left: LASTS };
  say(trip, "charge");
}

/** What you run into, and what you come down on. */
function meet(trip: Trip) {
  const { you, fight, made, rover } = trip;
  for (const foe of [...fight.foes]) {
    const [dx, dy] = [foe.x - you.x, foe.y - (you.y - 0.05)];
    // Taller than wide, as you are.
    if (Math.hypot(dx, dy * 0.62) > foe.wide * 0.46 + 0.34 || foe.age < 0.2) continue;
    if (you.dash > 0 || fight.power?.kind === "star") {
      if (foe.hit > 0) continue;
      strike(trip, foe, 2 + made.jets * 0.5, [Math.sign(dx || 1) * 7, 2.5]);
    } else if (rover?.on && Math.abs(rover.vx) > 3) foe.hit <= 0 && strike(trip, foe, 3, [Math.sign(rover.vx) * 8, 4]);
    else if (you.vy < -2.4 && dy < -0.35 && foe.kind !== "dish") {
      // Landed on, they're squashed, and up you go again.
      Object.assign(you, { vy: 5.2, grounded: false, safe: Math.max(you.safe, 0.35) });
      strike(trip, foe, 2, [0, -3]);
    } else hurt(trip, foe);
  }
}
/** Come down hard, and whoever's near goes flying. */
export function shock(trip: Trip) {
  const { you, fight, made } = trip;
  for (const foe of [...fight.foes]) {
    const dx = foe.x - you.x;
    if (Math.abs(dx) < 3.4 && Math.abs(foe.y - you.y) < 2.2) strike(trip, foe, 2 + made.jets * 0.4, [Math.sign(dx || 1) * 5, 6]);
  }
}
/** A small one that flies along, and does what you do. */
function follow(trip: Trip, dt: number) {
  const { fight: { bot }, fight, you, made } = trip;
  if (!made.bot) return;
  const share = soon(dt, 0.35);
  bot.x += (you.x - you.face * 0.95 - bot.x) * share;
  bot.y += (you.y + 1.05 + 0.12 * Math.sin(trip.time * 2.6) - bot.y) * share;
  if (Math.abs(bot.x - you.x) > 9) (bot.x = you.x), (bot.y = you.y + 3);
  if ((bot.cool -= dt) > 0) return;
  const to = nearest(trip, bot.x, bot.y, 10);
  if (!to) return void (bot.cool = 0.2);
  bot.cool = 1.15 / made.bot ** 0.7;
  const long = Math.hypot(to.x - bot.x, to.y - bot.y) || 1;
  fight.shots.push({ x: bot.x, y: bot.y, vx: ((to.x - bot.x) / long) * 20, vy: ((to.y - bot.y) / long) * 20, left: 0.8, hard: 1, arm: "dart", large: false, hops: 0 });
  say(trip, "shoot", 0.35);
}

/** So many seconds on, for as long as you're out there on foot. */
export function brawl(trip: Trip, input: Input, dt: number) {
  const { fight, you } = trip;
  you.safe = Math.max(0, you.safe - dt);
  if (trip.chapter !== "walk" || trip.way) return;
  fight.ago += dt;
  if (fight.ago > ROW) fight.row = 0;
  if (fight.power && (fight.power.left -= dt) <= 0) fight.power = null;
  shoot(trip, input, dt);
  if (!isArmed(trip)) return;
  const before = fight.foes.length;
  call(trip, dt);
  for (const foe of [...fight.foes]) live(trip, foe, dt);
  fliers(trip, dt);
  if (you.dash < 0) shock(trip);
  if (fight.out <= 0) meet(trip);
  follow(trip, dt);
  fetch(trip, dt);
  if (before) clear(trip);
}
/** What's been seen off where she stands, by its place in the row. */
export const beatenOf = ({ fight }: Trip) => fight.raids.flatMap(({ done }, index) => (done ? [index] : []));
/** As it was left: who's been seen off already, or everybody. */
export function recall(trip: Trip, beaten: readonly number[]) {
  const { fight, world, safe } = trip;
  fight.won = safe.includes(world.index);
  fight.raids.forEach((raid, index) => (raid.done = fight.won || beaten.includes(index)));
}

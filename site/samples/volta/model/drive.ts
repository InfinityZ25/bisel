/*
 * The car, as something heavy with a battery in it. A step of a sixtieth of a
 * second or so at a time, on a road from road.ts, with a foot on the pedal or
 * driving itself. It holds its lane, and it won't be driven into anything.
 */
import { along, BAY, bayAt, baySide, dice, LANE, legAt, nextJunction, pullOf, type Road } from "./road.js";

export type Mode = "glide" | "tour" | "storm";
export type Character = {
  name: string;
  about: string;
  /** What the motors give and what they give back, in kW. */
  power: number;
  regen: number;
  /** Seconds between the foot and the car. */
  reply: number;
  /** How hard it slows with no foot on anything, in m/s². */
  lift: number;
  /** What it uses to start with, in Wh for each kilometre. */
  usual: number;
  /** How close it lets itself be driven to the one in front, in seconds. */
  room: number;
};
export const modes: Record<Mode, Character> = {
  glide: { name: "Glide", about: "Soft and quiet", power: 110, regen: 60, reply: 0.7, lift: 0.7, usual: 148, room: 1.5 },
  tour: { name: "Tour", about: "How it comes", power: 210, regen: 95, reply: 0.32, lift: 1.3, usual: 171, room: 1.2 },
  storm: { name: "Storm", about: "All of it", power: 420, regen: 170, reply: 0.1, lift: 2.1, usual: 214, room: 0.85 },
};

/** What the battery holds, in kWh. */
export const BATTERY = 62;
const MASS = 2080;
/** Half the air, times how much of it the car has to push aside. */
const AIR = 0.5 * 1.2 * 0.57;
const ROLLING = 0.0095 * 9.81;
/** How much of what leaves the battery gets to the road, and the other way. */
const OUT = 0.91;
const BACK = 0.84;
/** Metres over which it forgets how it was driven. Any fewer, and one stop would find it another fifty kilometres. */
const MEMORY = 12000;

export type Other = { id: number; at: number; lane: number; side: number; speed: number; way: 1 | -1; paint: number; van: boolean; /** Has pulled in to let us by. */ aside: boolean };
export type Happening = "lane" | "turn" | "bend" | "close" | "aside" | "arrived" | "flat" | "slow";
export type Drive = {
  /** Metres from the start, and metres a second. */
  at: number;
  speed: number;
  /** What it feels like, in m/s²: forwards, and to the right. */
  pull: number;
  lean: number;
  /** Out of the battery in kW, and less than 0 when it goes back in. */
  power: number;
  /** How far down each foot is, from 0 to 1. */
  pedal: number;
  brake: number;
  /** How far down the motors think the pedal is: they take a moment. */
  asked: number;
  auto: boolean;
  /** 0 is beside the line, 1 the lane outside it. */
  lane: number;
  /** Metres to the right of the line, and how fast that changes. */
  side: number;
  drift: number;
  energy: number;
  /** Wh for each kilometre, as it has been lately. */
  usage: number;
  /** Of this trip: kWh out and back in, and seconds. */
  used: number;
  back: number;
  seconds: number;
  others: Other[];
  /** Metres to the one in front, or null. */
  gap: number | null;
  /** For how many seconds that one has been keeping the foot from getting what it asks for. */
  held: number;
  /** And how long a bend has. */
  eased: number;
  /** On its way to the charger, standing there, or on its way out again. */
  bay: boolean;
  /** Where it means to stop next. */
  stop: number;
  random: () => number;
  said: Happening[];
};

export const laneSide = (lane: number, lanes: number) => LANE * (0.5 + Math.min(lane, lanes - 1));
/** Where it means to be across the road at some place ahead: in its lane, or on the way over to the charger. */
export function lineAt(drive: Drive, road: Road, at: number, lanes: number): number {
  const lane = laneSide(drive.lane, lanes);
  return drive.bay ? lane + (baySide(road) - lane) * bayAt(road, at) : lane;
}
/** Close enough to the charger to be standing at it. */
const atCharger = (road: Road, at: number) => Math.abs(road.charger.metres - at) < 6;

export function startDrive(road: Road, { at = 0, energy = 8, mode = "tour" as Mode, stop = road.long } = {}): Drive {
  const lanes = along(road.lanes, at);
  const lane = lanes > 1.5 ? 1 : 0;
  const drive: Drive = { at, speed: 0, pull: 0, lean: 0, power: 0, pedal: 0, brake: 0, asked: 0, auto: false, lane, side: laneSide(lane, lanes), drift: 0, energy, usage: modes[mode].usual, used: 0, back: 0, seconds: 0, others: [], gap: null, held: 0, eased: 0, bay: atCharger(road, at), stop, random: dice(road.route.seed * 7 + 3), said: [] };
  if (drive.bay) drive.side = lineAt(drive, road, at, lanes);
  // Whoever goes our way starts far enough off for a foot on the floor to be worth it.
  for (let index = 0; index < 9; index++) drive.others.push(another(drive, road, index, index * 95 + (oursIs(index) ? 450 : 60)));
  return drive;
}

/** More of them come than go. */
const oursIs = (id: number) => id % 3 === 0;
/** Someone else on the road, some way ahead. */
function another(drive: Drive, road: Road, id: number, ahead: number): Other {
  const { random } = drive;
  const at = Math.min(road.long + 400, drive.at + ahead);
  const lanes = along(road.lanes, at);
  const way = oursIs(id) ? 1 : -1;
  const lane = way > 0 && lanes > 1.5 ? 1 : random() < 0.4 && lanes > 1.5 ? 1 : 0;
  // Half of those going our way dawdle. The other half know the road.
  const keen = way > 0 && random() < 0.5;
  return { id, at, lane, side: way * laneSide(lane, lanes), speed: (legAt(road, at).leg.limit / 3.6) * (keen ? 0.95 + random() * 0.13 : way > 0 ? 0.74 + random() * 0.14 : 0.86 + random() * 0.2), way, paint: Math.floor(random() * 4), van: random() < 0.24, aside: false };
}

/** The nearest one ahead in a lane, not counting who has got out of the way. */
export function ahead(drive: Drive, lane = drive.lane, reach = 160): Other | null {
  let nearest: Other | null = null;
  for (const other of drive.others) if (other.way > 0 && !other.aside && other.lane === lane && other.at > drive.at - 6 && other.at - drive.at < reach && (!nearest || other.at < nearest.at)) nearest = other;
  return nearest;
}
const freeBeside = (drive: Drive, lane: number) => !drive.others.some((other) => other.way > 0 && other.lane === lane && other.at > drive.at - 24 - Math.max(0, other.speed - drive.speed) * 3 && other.at < drive.at + 14 + Math.max(0, drive.speed - other.speed) * 3);

/** Asks for the lane on that side. Says whether there is one, and whether it's free. */
export function changeLane(drive: Drive, road: Road, way: 1 | -1): "done" | "none" | "taken" {
  const to = drive.lane + way;
  if (along(road.lanes, drive.at + 30) < 1.6 || to < 0 || to > 1) return "none";
  if (!freeBeside(drive, to)) return "taken";
  drive.lane = to;
  return "done";
}

/** What air and tyres and a hill take, in m/s². */
const dragOf = (speed: number, slope: number) => (AIR * speed * speed) / MASS + (speed > 0.05 ? ROLLING : 0) + pullOf(slope);

/** Moves everything on by so many seconds. `extra` is what the cabin uses, in kW. */
export function step(drive: Drive, road: Road, mode: Mode, seconds: number, extra = 0.6): void {
  const own = modes[mode];
  const slope = along(road.slope, drive.at);
  const lanes = along(road.lanes, drive.at);
  if (drive.stop === road.charger.metres && drive.at > road.charger.metres - BAY.in && drive.at < road.charger.metres + 1) drive.bay = true;
  else if (drive.bay && drive.at > road.charger.metres + BAY.out) drive.bay = false;
  const off = drive.bay && bayAt(road, drive.at) > 0.6;
  // At the charger the road belongs to everyone else.
  const ahead_ = off ? null : ahead(drive);
  const gap = ahead_ ? ahead_.at - drive.at - 5 : null;
  drive.gap = gap;
  const left = drive.stop - drive.at;
  const flat = drive.energy <= 0;

  /* ---- How fast it would like to go, and may ---- */
  const drag = dragOf(drive.speed, slope);
  // Seconds it leaves to the one in front. A foot may have it closer than the car would keep by itself.
  const room = drive.auto ? 1.5 : own.room;
  const following = ahead_ && gap !== null ? Math.max(0, ahead_.speed + (gap - 8 - drive.speed * room) * (drive.auto ? 0.28 : 0.45)) : Infinity;
  // Up to a stop on a curve it can keep to, and the last metres at a walk.
  const stopping = (by: number) => (left <= 0.4 ? 0 : Math.max(0.5, Math.sqrt(2 * by * Math.max(0, left - 1))));
  let wanted: number;
  if (drive.auto) {
    const goal = Math.min(along(road.pace, drive.at + drive.speed * 0.4), following, stopping(1.1));
    const close = goal - drive.speed;
    wanted = Math.max(-3.4, Math.min(mode === "storm" ? 3 : mode === "glide" ? 1.3 : 1.9, close * (close > 0 ? 0.55 : 1.1)));
    // The nearer it gets, the less there is to feel.
    drive.asked = drive.held = drive.eased = 0;
  } else {
    drive.asked += (drive.pedal - drive.asked) * Math.min(1, seconds / own.reply);
    const push = Math.min(mode === "storm" ? 8.2 : 5.4, (own.power * 1000 * OUT) / Math.max(3, drive.speed) / MASS);
    const foot = drive.asked ** 1.35;
    wanted = push * foot - drag;
    if (drive.asked < 0.04) wanted = -Math.min(own.lift, drive.speed * 1.5);
    if (drive.brake > 0) wanted = -(1.5 + 7 * drive.brake);
    // What it won't let anyone do.
    const most = Math.min(along(road.grip, drive.at + drive.speed * 0.25), stopping(2.6));
    const bend = drive.speed > Math.max(8, most) && wanted > (most - drive.speed) * 3 && along(road.grip, drive.at + drive.speed * 0.25) <= drive.speed;
    drive.eased = bend ? drive.eased + seconds : 0;
    // A touch of it nobody notices, and saying so would only be a fright.
    if (drive.eased > 0.6) drive.said.push("bend");
    if (drive.speed > most) {
      wanted = Math.min(wanted, Math.max(-7.5, (most - drive.speed) * 3));
    }
    const held = following < Infinity && (following - drive.speed) * 1.4 < wanted;
    if (held) wanted = Math.max(-8, (following - drive.speed) * 1.4);
    drive.held = held && drive.asked > 0.2 ? drive.held + seconds : 0;
    // A foot on the floor that nothing comes of has to be told why.
    if (drive.held > 1) drive.said.push("close");
    // Where there's no other lane, whoever it is takes the hint after a while.
    if (drive.held > 3 && ahead_ && lanes < 1.2 && gap !== null && gap < 80 && road.long - ahead_.at > 400) {
      ahead_.aside = true;
      drive.said.push("aside");
    }
  }
  // Empty, it rolls until it doesn't. Nearly empty, it walks.
  if (flat) wanted = Math.min(wanted, -0.8);
  else if (drive.energy < 0.35 && drive.speed > 8) wanted = Math.min(wanted, -0.4);

  /* ---- What that takes, and what it gives back ---- */
  let kilowatts = ((wanted + drag) * MASS * drive.speed) / 1000;
  if (kilowatts > own.power * OUT) {
    wanted -= ((kilowatts - own.power * OUT) * 1000) / (MASS * Math.max(1, drive.speed));
    kilowatts = own.power * OUT;
  }
  drive.power = flat ? 0 : (kilowatts >= 0 ? kilowatts / OUT : Math.max(-own.regen, kilowatts) * BACK) + extra;
  const before = drive.speed;
  drive.speed = Math.max(0, drive.speed + wanted * seconds);
  if (drive.auto && left < 0.6) drive.speed = 0;
  drive.pull = (drive.speed - before) / seconds;
  const metres = ((before + drive.speed) / 2) * seconds;
  const from = drive.at;
  drive.at = Math.min(road.long, drive.at + metres);
  const energy = (drive.power * seconds) / 3600;
  drive.energy = Math.min(BATTERY, Math.max(0, drive.energy - energy));
  if (energy > 0) drive.used += energy;
  else drive.back -= energy;
  drive.seconds += seconds;
  if (metres > 0.001) {
    // What's given back is only taken off what it used here: a hill down isn't a promise of another.
    const now = Math.max(0, Math.min(420, (energy * 1000) / (metres / 1000)));
    drive.usage += (now - drive.usage) * Math.min(1, metres / MEMORY);
  }

  /* ---- Which lane, and how it gets there ---- */
  if (off) {
    // Off the road there's no lane to choose, and out of it the one beside the verge comes first.
    drive.lane = lanes > 1.6 ? 1 : 0;
  } else if (along(road.lanes, drive.at + drive.speed * 4) < 1.55 && drive.lane === 1) {
    drive.lane = 0;
    drive.said.push("lane");
  } else if (drive.auto && lanes > 1.9) {
    const slow = drive.lane === 1 ? ahead_ : null;
    if (slow && gap !== null && gap < 20 + drive.speed * 1.8 && slow.speed < drive.speed + 0.5 && along(road.lanes, drive.at + 500) > 1.9 && freeBeside(drive, 0)) {
      drive.lane = 0;
      drive.said.push("lane");
    } else if (drive.lane === 0) {
      const beside = ahead(drive, 1, 70);
      if ((!beside || beside.at < drive.at - 4) && freeBeside(drive, 1)) {
        drive.lane = 1;
        drive.said.push("lane");
      }
    }
  }
  // Past someone who has pulled in there's room, if it leaves some as well.
  const by = drive.others.some((other) => other.aside && other.at > drive.at - 9 && other.at < drive.at + 14 + drive.speed * 1.2);
  const place = lineAt(drive, road, drive.at, lanes) - (by ? 1.05 : 0);
  const quick = Math.min(1, drive.speed / 9);
  drive.drift += ((place - drive.side) * 1.5 * quick - drive.drift * 2.3) * seconds;
  drive.side += drive.drift * seconds;
  if (drive.speed < 0.5) drive.drift = 0;
  drive.lean = drive.speed ** 2 * along(road.bend, drive.at) + drive.drift * 0.5;

  /* ---- Everyone else ---- */
  for (const [index, other] of drive.others.entries()) {
    const behind = drive.at - other.at;
    let pace = Math.min(other.speed, along(road.pace, other.at) * (other.way > 0 && other.speed * 3.6 < legAt(road, other.at).leg.limit * 0.9 ? 0.9 : 1));
    if (other.aside) pace *= 0.6;
    // Nobody goes through us from behind.
    if (other.way > 0 && !off && other.lane === drive.lane && behind > 0 && behind < 40) pace = Math.min(pace, behind < 12 ? drive.speed * 0.9 : drive.speed);
    other.at += pace * other.way * seconds;
    const width = along(road.lanes, other.at);
    if (width < 1.6) other.lane = 0;
    if (other.aside && behind > 22) other.aside = false;
    other.side += (other.way * laneSide(other.lane, width) + (other.aside ? 2.3 : 0) - other.side) * Math.min(1, seconds * 1.2);
    const away = other.at - drive.at;
    if (away < -90 || (away > 900 && other.way > 0) || other.at > road.long + 300) drive.others[index] = another(drive, road, other.id, 340 + drive.random() * 420);
  }

  if (road.junctions.some(({ at }) => from < at && drive.at >= at)) drive.said.push("turn");
  if (drive.speed === 0 && before > 0) {
    if (flat) drive.said.push("flat");
    else if (drive.stop - drive.at < 3) drive.said.push("arrived");
  }
}

/** How far it goes from here if it goes on like this, in kilometres. */
export const rangeOf = ({ energy, usage }: Pick<Drive, "energy" | "usage">) => (energy * 1000) / usage;
/** What will be left in the battery after so many metres, from 0 to 1 and below, if it goes on like this. */
export const leftAfter = ({ energy, usage }: Pick<Drive, "energy" | "usage">, metres: number) => (energy - (usage * metres) / 1e6) / BATTERY;
/** The minutes from one place to another at the pace the road is made for. */
export function minutesBetween(road: Road, from: number, to: number): number {
  let seconds = 0;
  for (let at = from; at < to; at += 50) seconds += Math.min(50, to - at) / Math.max(4, along(road.pace, at) * 0.96);
  return seconds / 60;
}
/** Nearer than this to where it stops there's no sleeping, and so far before the next thing it wakes whoever does. */
const DROWSY = 1200;
const EARLY = 420;
/** How far anyone may sleep from here: past a turn that's close, but never past where it stops. null when it's too near for that. */
export function napFrom(drive: Drive, road: Road): number | null {
  const next = [...road.junctions.map(({ at }) => at).filter((at) => at < drive.stop), drive.stop].find((at) => at - drive.at >= DROWSY);
  return next === undefined ? null : next - EARLY;
}
/** Metres until it has to do something: the next junction, or where it stops. */
export function nextThing(drive: Drive, road: Road): { what: "turn"; metres: number; way: string; onto: string } | { what: "stop"; metres: number } {
  const junction = nextJunction(road, drive.at);
  if (junction && junction.at < drive.stop) return { what: "turn", metres: Math.max(0, junction.at - drive.at), way: junction.way, onto: junction.onto };
  return { what: "stop", metres: Math.max(0, drive.stop - drive.at) };
}

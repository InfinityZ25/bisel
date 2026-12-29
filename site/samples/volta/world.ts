/*
 * What's going on: one loop that drives the car, charges it, and tells whoever
 * draws something that there's a new frame. It runs for as long as anything
 * has somewhere to go, and then there's no loop at all. What people read is
 * published apart from that, rounded, and only when it changes.
 */
import { hum, sound, type Hum } from "@bisel/react";
import { useSyncExternalStore } from "react";

import { getCar, onCar, setCar } from "./garage.js";
import { comfort, openStill } from "./model/car.js";
import { chargeOn, plugIn, type Session } from "./model/charge.js";
import { BATTERY, changeLane, minutesBetween, modes, napFrom, nextThing, startDrive, step, type Drive, type Happening, type Mode } from "./model/drive.js";
import { measure, roundly, same, unread, type Readings } from "./model/readings.js";
import { along, roadOf, socketAt, type Road } from "./model/road.js";

export const OUTSIDE = { day: 14, night: 7 };
/** Asleep, so many seconds go by in one, for at least so long and hardly ever longer than that: it has to be a sight, and not a wait. */
const NAP = { quick: 26, least: 2.6, most: 6.5 };
/** At a charger a minute is a second. At a wall by a front door a night is a moment. */
const waiting = (power: number) => 60 * Math.max(1, 150 / power);

let road: Road = roadOf("pell");
let drive: Drive = startDrive(road, {});
let session: Session | null = null;
/** Whether it has said that it's full enough. */
let settled = false;
let readings: Readings | null = null;
let words = { text: "", id: 0 };
let awake = false;
/** Of the address: everything goes faster, for a test that can't wait. */
let hurry = 1;
/** Where whoever's asleep is woken, how much quicker the road goes by until then, and since when. */
let nap: { to: number; from: number; quick: number; since: number } | null = null;
/** How far shut the eyes are, from 0 to 1. */
let lids = 0;
/** Its own clock, and how far that has run ahead of everyone else's, in seconds. */
let clock = 0;
let skipped = 0;
let keptAt = 0;
let engine: { hum: Hum; kind: string } | null = null;

const readers = new Set<() => void>();
type OnFrame = (seconds: number, took: number) => boolean | void;
const frames = new Set<OnFrame>();
const painters = new Set<() => void>();
let frame = 0;
let last = 0;
/** How long a frame has been taking lately, in seconds. A slow machine is told by it. */
let pace = 0.016;

/** These can't wait. The figures come eight times a second, which is as fast as anyone reads. */
const urgent = ["auto", "moving", "napping", "over", "parked", "flat", "charging", "under"] as const;
let published = 0;
const read = () => measure({ car: getCar(), drive, road, session, clock, skipped, napping: nap !== null });
export function publish(now = Infinity) {
  const next = read();
  if (readings && (same(next, readings) || (now - published < 125 && urgent.every((key) => next[key] === readings![key])))) return;
  published = now === Infinity ? performance.now() : now;
  readings = next;
  readers.forEach((reader) => reader());
}
const onReadings = (reader: () => void) => {
  readers.add(reader);
  return () => void readers.delete(reader);
};
export const useReadings = (): Readings => useSyncExternalStore(onReadings, () => (readings ??= read()), () => unread);

/** Something worth saying: written on the glass for a moment, and read out. */
export function say(text: string) {
  words = { text, id: words.id + 1 };
  readers.forEach((reader) => reader());
}
const nothing = { text: "", id: 0 };
export const useWords = () => useSyncExternalStore(onReadings, () => words, () => nothing);

const sayings: Record<Happening, () => string | null> = {
  lane: () => null,
  turn: () => null,
  bend: () => "Too fast for the bend. It eased off for you.",
  close: () => "Close to the one in front. It’s holding back.",
  aside: () => "They’ve pulled in for you. Give them a wave.",
  slow: () => null,
  arrived: () => (Math.abs(road.charger.metres - drive.at) < 6 ? `${road.charger.name}. Plug it in, and stretch your legs.` : `${road.route.name === "Nowhere in particular" ? "Home again. That was nowhere in particular" : `You’re in ${road.route.name}`}.`),
  flat: () => "That’s the battery empty. It happens to the best of us.",
};
const heard = new Map<Happening, number>();
function listen(now: number) {
  for (const each of drive.said.splice(0)) {
    // Whoever takes every bend like that has understood by now.
    if (now - (heard.get(each) ?? -Infinity) < (each === "bend" ? 20000 : 6000)) continue;
    heard.set(each, now);
    const text = sayings[each]();
    if (text) say(text);
    if (each === "bend" || each === "close") sound("warn", { volume: 0.5 });
    if (each !== "arrived" && each !== "flat") continue;
    sound(each === "flat" ? "off" : "good");
    drive.auto = false;
    nap = null;
    keep();
  }
}

/** The last turn it was told about. */
let told = "";
/** What comes next, said while there's still time to do something about it. */
function guide() {
  const next = nextThing(drive, road);
  if (nap || next.what !== "turn" || next.metres > 400 || next.metres < 40 || told === next.onto || drive.speed < 3) return;
  told = next.onto;
  say(`In ${roundly(next.metres)} metres, ${next.way.startsWith("bear") ? "" : "turn "}${next.way} onto ${next.onto}.`);
}

/** Writes down where it is and what's left. */
export function keep() {
  keptAt = drive.at;
  setCar({ at: drive.at, energy: drive.energy });
}

/** Whether the car itself has anything left to do. */
const going = () => drive.speed > 0 || drive.auto || drive.pedal > 0 || drive.asked > 0.01;

function tick(now: number) {
  // One frame that took forever is a tab that was away, and it's soon forgotten. More of them is the machine.
  const took = Math.min(1.2, (now - last) / 1000);
  pace += (took - pace) * 0.1;
  // The car goes by the clock, on a slow machine too. What only follows it takes smaller steps.
  const passed = Math.min(0.3, Math.max(0.001, took));
  const seconds = Math.min(0.064, passed);
  last = now;
  const car = getCar();
  if (going() && !car.plugged) {
    // It goes by quicker as the eyes shut, and is itself again the moment they open.
    const times = (nap ? 1 + (nap.quick - 1) * lids ** 2 : 1) * hurry;
    let left = passed * times;
    skipped += passed * (times - 1);
    const extra = comfort(car, OUTSIDE.day);
    clock += left;
    while (left > 1e-6) {
      const slice = Math.min(1 / 40, left);
      step(drive, road, car.mode, slice, extra);
      left -= slice;
      if (nap && (drive.at > nap.to || drive.speed === 0)) {
        rouse();
        break;
      }
    }
    listen(now);
    guide();
    if (Math.abs(drive.at - keptAt) > 250) keep();
  } else if (car.plugged && session) {
    const { price, power } = socketAt(road, drive.at) ?? road.charger;
    const goes = passed * waiting(power) * hurry;
    session = chargeOn(session, power, price, car.limit, goes);
    drive.energy = session.energy;
    drive.power = -session.power;
    clock += goes;
    skipped += goes - passed;
    if (session.power > 0) settled = false;
    else if (!settled) {
      settled = true;
      say(`${Math.round((session.energy / BATTERY) * 100)} %, and ready when you are.`);
      sound("good");
      const { added, seconds: spent, cost } = session;
      setCar({ energy: session.energy, bill: { added, seconds: spent, cost } });
    }
  }
  // Shut in half a second, and open again in less.
  const shut = lids;
  lids = Math.min(1, Math.max(0, lids + seconds * (nap ? 1.9 : -2.5)));
  hearIt(car.mode);
  let more = going() || Boolean(car.plugged && session && session.power > 0) || lids !== shut;
  for (const each of frames) if (each(seconds, took)) more = true;
  publish(more ? now : undefined);
  frame = more ? requestAnimationFrame(tick) : 0;
  if (!more) keepIfMoved();
}
/** Awake again, and how long that was. */
function rouse() {
  if (!nap) return;
  const minutes = Math.round((clock - nap.from) / 60);
  nap = null;
  sound("good", { volume: 0.6 });
  say(minutes > 1 ? `Rise and shine. That was ${minutes} minutes.` : "Rise and shine.");
  publish();
}
const keepIfMoved = () => void (Math.abs(drive.at - keptAt) > 1 && keep());

/** The wheels, and in Storm the motors. */
function hearIt(mode: string) {
  const kind = mode === "storm" ? "engine" : "wind";
  if (drive.speed < 1 || engine?.kind !== kind) {
    engine?.hum.stop();
    engine = null;
  }
  if (drive.speed < 1) return;
  engine ??= { hum: hum(kind), kind };
  engine.hum.set(mode === "storm" ? Math.min(1, drive.speed / 55 + Math.max(0, drive.power) / 900) : Math.min(0.8, drive.speed / (mode === "glide" ? 90 : 60)));
}

export const world = {
  get drive() { return drive; },
  get road() { return road; },
  get session() { return session; },
  get napping() { return nap !== null; },
  get lids() { return lids; },
  get clock() { return clock; },
  get awake() { return awake; },
  get pace() { return pace; },
  /** Gets things going, if they aren't. */
  wake() {
    if (frame || typeof window === "undefined") return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  },
  /** Calls it on every frame there is. It says whether it needs another. */
  onFrame(each: OnFrame) {
    frames.add(each);
    world.wake();
    return () => void frames.delete(each);
  },
  /** Calls it when the colours are others: another mode, another light, another time of day. */
  onPaint(painter: () => void) {
    painters.add(painter);
    return () => void painters.delete(painter);
  },
  /** Everything that's drawn is drawn again at once, in the colours there are now. */
  repaint() {
    painters.forEach((painter) => painter());
    if (!frame) for (const each of frames) each(0, 0);
  },
  /** Takes the car out of the garage, as it was left. */
  open({ fast = false, at, speed, auto }: { fast?: boolean; at?: number; speed?: number; auto?: boolean } = {}) {
    const car = getCar();
    hurry = fast ? 12 : 1;
    road = roadOf(car.route);
    told = "";
    drive = startDrive(road, { at: at ?? car.at, energy: car.energy, mode: car.mode });
    aim();
    if (speed) {
      drive.speed = speed / 3.6;
      drive.auto = Boolean(auto);
      // As if it had been going a while.
      for (let moment = 0; moment < 40; moment++) step(drive, road, car.mode, 1 / 40);
      drive.at = at ?? car.at;
    }
    nap = null;
    lids = 0;
    keptAt = drive.at;
    session = car.plugged ? { ...plugIn(car.energy), ...(car.bill ?? {}), power: 0 } : null;
    settled = car.bill !== null;
    awake = true;
    publish();
    world.wake();
  },
  /** Puts it away. */
  close() {
    cancelAnimationFrame(frame);
    frame = 0;
    engine?.hum.stop();
    engine = null;
    drive.pedal = drive.brake = 0;
    drive.auto = false;
    if (awake) keep();
    awake = false;
    frames.clear();
  },
  press(pedal: number) {
    if (pedal > 0 && !ready()) return;
    drive.pedal = pedal;
    if (pedal > 0) takeOver();
    world.wake();
  },
  brake(much: number) {
    drive.brake = much;
    if (much > 0) takeOver();
    world.wake();
  },
  self(on: boolean) {
    if (on && !ready()) return;
    if (on && drive.stop - drive.at < 3) aim(true);
    drive.auto = on;
    drive.pedal = drive.brake = 0;
    if (!on) nap = null;
    if (on) met();
    sound(on ? "on" : "off");
    say(on ? "It’s driving. Hands where you like." : "Over to you.");
    publish();
    world.wake();
  },
  /** Shuts its eyes until a little before the next thing that happens. */
  nap() {
    if (nap || !ready()) return;
    if (!drive.auto) world.self(true);
    const to = napFrom(drive, road);
    if (to === null) return say("Nearly there. Stay up.");
    const long = minutesBetween(road, drive.at, to) * 60;
    nap = { to, from: clock, quick: Math.max(long / NAP.most, Math.min(NAP.quick, long / NAP.least)), since: performance.now() };
    sound("off", { volume: 0.6, pitch: -4 });
    say("Good night. It’ll wake you in time.");
    publish();
    world.wake();
  },
  /** Whoever presses twice meant the first one. */
  wakeUp() {
    if (nap && performance.now() - nap.since > 600) rouse();
  },
  /** How it drives has changed, and so has how far that will get it. */
  changed(from: Mode, to: Mode) {
    drive.usage += (modes[to].usual - modes[from].usual) * 0.6;
    world.wake();
  },
  lane(way: 1 | -1) {
    if (drive.speed < 3) return;
    const done = changeLane(drive, road, way);
    say(done === "done" ? `Moving ${way < 0 ? "left" : "right"}.` : done === "taken" ? "There’s someone there." : "There’s no lane that side.");
    sound(done === "done" ? "tick" : "bad", { volume: 0.5 });
  },
  /** Another place to go, from the beginning of the way there. */
  go(route: string, at = 0) {
    setCar({ route, at, plugged: false });
    road = roadOf(route);
    const { energy, usage } = drive;
    told = "";
    drive = startDrive(road, { at, energy, mode: getCar().mode });
    drive.usage = usage;
    session = null;
    keptAt = at;
    aim();
    publish();
    world.wake();
  },
  plug(on: boolean) {
    if (on && !socketAt(road, drive.at)) return;
    setCar({ plugged: on, ...(on && { bill: null }) });
    session = on ? plugIn(drive.energy) : null;
    settled = false;
    if (!on) {
      drive.power = 0;
      aim();
      keep();
    }
    // Whatever it was saying about plugging it in is done.
    words = { text: "", id: words.id };
    sound(on ? "on" : "off");
    publish();
    world.wake();
  },
  /** A van comes out with some in a box. */
  rescue() {
    drive.energy = Math.max(drive.energy, BATTERY * 0.1);
    keep();
    say("Here’s 10 %. The driver says hello, and to charge sooner next time.");
    sound("good");
    publish();
    world.wake();
  },
  aim,
};
const met = () => void (getCar().met || setCar({ met: true }));
function takeOver() {
  if (drive.auto) say("Over to you.");
  drive.auto = false;
  nap = null;
  met();
}
/** Whether it can go at all. If not, it says why. */
function ready() {
  const car = getCar();
  const why = car.plugged ? "It’s still plugged in." : car.locked ? "It’s locked. Unlock it, and it’ll go." : openStill(car.open) ? `${openStill(car.open)} It won’t go like that.` : drive.energy <= 0 ? "There’s nothing in the battery." : null;
  if (!why) return true;
  sound("bad");
  say(why);
  return false;
}
/** Whether charging on the way was wanted when it last made up its mind. */
let wanted = false;
/** Where it stops next: the charger, if it's wanted and still ahead, and otherwise the end. */
function aim(past = false) {
  const { metres } = road.charger;
  wanted = getCar().stops;
  drive.stop = wanted && drive.at < metres - (past ? 30 : 4) && !past ? metres : road.long;
}
onCar(() => {
  const car = getCar();
  if (!awake || car.route !== road.route.id) return;
  // It makes up its mind again when that's what was asked, and not because someone turned a knob with the charger in sight.
  const { metres } = road.charger;
  if (car.stops !== wanted && (drive.speed > 0 || drive.at < metres - 4)) drive.stop = car.stops && drive.at < metres - 60 ? metres : road.long;
  wanted = car.stops;
  publish();
  world.wake();
});
/** The slope and the like, for whoever draws a picture of it. */
export const slopeNow = () => along(road.slope, drive.at);

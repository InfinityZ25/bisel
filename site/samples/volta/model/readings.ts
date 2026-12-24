/* What's written down about the drive, rounded as anyone would say it. */
import type { Car } from "./car.js";
import type { Session } from "./charge.js";
import { BATTERY, leftAfter, minutesBetween, napFrom, nextThing, rangeOf, type Drive } from "./drive.js";
import { along, legAt, socketAt, type Road } from "./road.js";
import { ownWall, type Socket } from "./routes.js";

export type Readings = {
  speed: number;
  power: number;
  auto: boolean;
  moving: boolean;
  napping: boolean;
  /** Whether there's far enough to go for anyone to nod off. */
  drowsy: boolean;
  /** In a tunnel. */
  under: boolean;
  /** Kilometres, and per cent. */
  range: number;
  full: number;
  usage: number;
  limit: number;
  over: boolean;
  /** Which side the other lane is on, where there is one and it's yours to choose. */
  beside: "left" | "right" | null;
  road: string;
  next: { what: "turn" | "stop"; metres: number; way: string; onto: string };
  /** Kilometres and minutes to the end, and per cent there. */
  left: number;
  minutes: number;
  there: number;
  /** Kilometres to the charger, or -1 when it's behind. */
  toCharger: number;
  parked: "charger" | "end" | "road" | null;
  flat: boolean;
  charging: boolean;
  session: { power: number; minutes: number; added: number; cost: number } | null;
  /** Minutes since it set off, on its own clock, and how many of them nobody was awake for. */
  clock: number;
  skipped: number;
  /** What it can be plugged into where it stands. */
  socket: Socket | null;
  used: number;
  back: number;
};

/** Nearer, it's counted in smaller steps, as anyone would say it. */
export const roundly = (metres: number) => (metres < 30 ? 0 : metres < 300 ? Math.round(metres / 10) * 10 : metres < 1000 ? Math.round(metres / 50) * 50 : metres < 10000 ? Math.round(metres / 100) * 100 : Math.round(metres / 1000) * 1000);
export function measure({ car, drive, road, session, clock, skipped = 0, napping }: { car: Car; drive: Drive; road: Road; session: Session | null; /** In seconds. */ clock: number; skipped?: number; napping: boolean }): Readings {
  const next = nextThing(drive, road);
  const metres = road.long - drive.at;
  const { leg } = legAt(road, drive.at);
  const speed = Math.round(drive.speed * 3.6);
  const ahead = road.charger.metres - drive.at;
  return {
    speed,
    power: Math.round(drive.power),
    auto: drive.auto,
    moving: drive.speed > 0,
    napping,
    drowsy: napFrom(drive, road) !== null,
    // The eye is a few metres behind, and it takes a moment to get used to either.
    under: road.tunnels.some(([from, to]) => drive.at > from + 4 && drive.at < to + 2),
    range: Math.floor(rangeOf(drive)),
    full: Math.round((drive.energy / BATTERY) * 100),
    usage: Math.round(drive.usage),
    limit: leg.limit,
    over: speed > leg.limit + 4,
    beside: drive.speed > 3 && !drive.auto && along(road.lanes, drive.at + 30) > 1.6 ? (drive.lane ? "left" : "right") : null,
    road: leg.road,
    next: { what: next.what, metres: roundly(next.metres), way: next.what === "turn" ? next.way : "stop", onto: next.what === "turn" ? next.onto : drive.stop < road.long ? road.charger.name : road.route.name },
    left: metres < 10000 ? Math.round(metres / 100) / 10 : Math.round(metres / 1000),
    minutes: Math.ceil(minutesBetween(road, drive.at, road.long)),
    there: Math.round(leftAfter(drive, metres) * 100),
    toCharger: ahead > -6 ? Math.max(0, Math.round(ahead / 100) / 10) : -1,
    parked: drive.speed > 0 ? null : Math.abs(ahead) < 6 ? "charger" : metres < 5 ? "end" : "road",
    flat: drive.energy <= 0,
    charging: Boolean(car.plugged && session && session.power > 0),
    session: session && car.plugged ? { power: Math.round(session.power), minutes: Math.floor(session.seconds / 60), added: Math.round(session.added * 10) / 10, cost: Math.round(session.cost * 100) / 100 } : null,
    clock: Math.floor(clock / 60),
    skipped: Math.round(skipped / 60),
    socket: drive.speed > 0 ? null : socketAt(road, drive.at),
    used: Math.round(drive.used * 10) / 10,
    back: Math.round(drive.back * 10) / 10,
  };
}
export const same = (one: object, other: object): boolean => (Object.keys(one) as (keyof object)[]).every((key) => one[key] === other[key] || (typeof one[key] === "object" && one[key] && other[key] ? same(one[key], other[key]) : false));

/** Before the car has been taken out: what the page says as it comes. */
export const unread: Readings = { speed: 0, power: 0, auto: false, moving: false, napping: false, drowsy: true, under: false, range: 49, full: 14, usage: 171, limit: 50, over: false, beside: null, road: "Kiln Lane", next: { what: "turn", metres: 900, way: "right", onto: "Orrin Road" }, left: 33, minutes: 28, there: 4, toCharger: 11.1, parked: "road", flat: false, charging: false, session: null, clock: 0, skipped: 0, socket: ownWall, used: 0, back: 0 };

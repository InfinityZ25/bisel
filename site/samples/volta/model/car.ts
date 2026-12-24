/* What the car remembers when it's switched off: where it is, how it's set, what's open. Kept in this browser, and read back with some suspicion. */
import { BATTERY, modes, type Mode } from "./drive.js";
import { routes } from "./routes.js";

export const parts = ["frontLeft", "frontRight", "rearLeft", "rearRight", "bonnet", "boot", "port"] as const;
export type Part = (typeof parts)[number];
export const partNames: Record<Part, string> = { frontLeft: "Front left door", frontRight: "Front right door", rearLeft: "Rear left door", rearRight: "Rear right door", bonnet: "Bonnet", boot: "Boot", port: "Charging port" };
/** Where a stream of air goes: across the cabin from left to right, and down it from the glass to the seats, both from 0 to 1. */
export type Aim = { x: number; y: number };
export type Pair<T> = [left: T, right: T];

export type Car = {
  /** Where it's going, how far along it is in metres, and what's in the battery in kWh. */
  route: string;
  at: number;
  energy: number;
  /** Whether it stops to charge on the way. */
  stops: boolean;
  mode: Mode;
  /** Whoever has it has pulled away once, and needn't be told how. */
  met: boolean;
  /** The light along the glass: null is the car's own colour. */
  light: { hue: number | null; strength: number; dances: boolean };
  air: { on: boolean; much: number; aims: Pair<Aim>; degrees: Pair<number> };
  seats: Pair<number>;
  open: Part[];
  locked: boolean;
  lamps: boolean;
  plugged: boolean;
  /** How full it should get, from 0.5 to 1. */
  limit: number;
  /** What the last stop came to. */
  bill: { added: number; seconds: number; cost: number } | null;
  track: number;
};

export const fresh: Car = {
  route: "pell",
  at: 0,
  energy: 8.4,
  stops: true,
  mode: "tour",
  met: false,
  light: { hue: null, strength: 0.7, dances: true },
  air: { on: true, much: 0.45, aims: [{ x: 0.27, y: 0.62 }, { x: 0.73, y: 0.62 }], degrees: [21, 21] },
  seats: [1, 0],
  open: [],
  locked: false,
  lamps: true,
  plugged: false,
  limit: 0.8,
  bill: null,
  track: 0,
};

const VERSION = 1;
type Loose = Record<string, unknown>;
const isObject = (value: unknown): value is Loose => typeof value === "object" && value !== null && !Array.isArray(value);
const number = (value: unknown, low: number, high: number, instead: number) => (typeof value === "number" && Number.isFinite(value) ? Math.min(high, Math.max(low, value)) : instead);
const yes = (value: unknown, instead: boolean) => (typeof value === "boolean" ? value : instead);
const two = <T>(value: unknown, read: (value: unknown, instead: T) => T, [left, right]: Pair<T>): Pair<T> => (Array.isArray(value) ? [read(value[0], left), read(value[1], right)] : [left, right]);

/** The car as it was kept, with anything that makes no sense as it comes from the works. */
export function readCar(text: string | null): Car {
  let kept: unknown;
  try {
    kept = JSON.parse(text ?? "");
  } catch {
    return fresh;
  }
  if (!isObject(kept) || kept.version !== VERSION) return fresh;
  const route = routes.find(({ id }) => id === (kept as Loose).route) ?? routes[0];
  const long = route.legs.reduce((sum, leg) => sum + leg.long * 1000, 0);
  const light = isObject(kept.light) ? kept.light : {};
  const air = isObject(kept.air) ? kept.air : {};
  const bill = isObject(kept.bill) ? kept.bill : null;
  const aim = (value: unknown, instead: Aim): Aim => (isObject(value) ? { x: number(value.x, 0, 1, instead.x), y: number(value.y, 0, 1, instead.y) } : instead);
  const mode = kept.mode as Mode;
  return {
    route: route.id,
    at: number(kept.at, 0, long, 0),
    energy: number(kept.energy, 0, BATTERY, fresh.energy),
    stops: yes(kept.stops, fresh.stops),
    mode: Object.hasOwn(modes, String(mode)) ? mode : fresh.mode,
    met: yes(kept.met, false),
    light: { hue: light.hue === null ? null : typeof light.hue === "number" ? number(light.hue, 0, 359, 0) : null, strength: number(light.strength, 0, 1, fresh.light.strength), dances: yes(light.dances, true) },
    air: { on: yes(air.on, true), much: number(air.much, 0.05, 1, fresh.air.much), aims: two(air.aims, aim, fresh.air.aims), degrees: two(air.degrees, (value, instead) => Math.round(number(value, 16, 28, instead) * 2) / 2, fresh.air.degrees) },
    seats: two(kept.seats, (value, instead) => Math.round(number(value, 0, 3, instead)), fresh.seats),
    open: Array.isArray(kept.open) ? parts.filter((part) => (kept as { open: unknown[] }).open.includes(part)) : [],
    locked: yes(kept.locked, false),
    lamps: yes(kept.lamps, true),
    plugged: yes(kept.plugged, false),
    limit: number(kept.limit, 0.5, 1, fresh.limit),
    bill: bill ? { added: number(bill.added, 0, BATTERY, 0), seconds: number(bill.seconds, 0, 360000, 0), cost: number(bill.cost, 0, 1000, 0) } : null,
    track: Math.round(number(kept.track, 0, 5, 0)),
  };
}
export const writeCar = (car: Car) => JSON.stringify({ version: VERSION, ...car });

/** Why something can't be opened just now, or null when it can. */
export const whyNot = (car: Car, part: Part, moving: boolean): string | null =>
  moving && part !== "port" ? "Not while it’s moving." : moving ? "The port stays shut on the road." : car.locked ? "It’s locked. Unlock it first." : null;
const list = (words: string[]) => (words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0]);
/** What has to be shut before it goes anywhere, as a sentence, or null. */
export function openStill(open: Part[]): string | null {
  if (!open.length) return null;
  const names = open.map((part) => partNames[part].toLowerCase());
  return `The ${list(names)} ${open.length > 1 ? "are" : "is"} open.`;
}
/** What keeping people comfortable takes, in kW, with so many degrees outside. */
export const comfort = ({ air, seats }: Pick<Car, "air" | "seats">, outside: number) =>
  0.35 + (air.on ? air.much * 0.5 + (Math.abs(air.degrees[0] - outside) + Math.abs(air.degrees[1] - outside)) * 0.045 : 0) + (seats[0] + seats[1]) * 0.06;

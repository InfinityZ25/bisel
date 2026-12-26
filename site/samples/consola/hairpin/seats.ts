/*
 * Who sits in front of it, and what each of them drives with. A keyboard is two:
 * one has the arrows and the other the letters. Whoever touches a pad that's
 * nobody's sits down with it.
 */
import { players, type PlayerId } from "../people.js";

/** One half of the keyboard or the other, the machine itself under a finger, or a pad by its number. */
export type Device = "arrows" | "letters" | "finger" | number;
export type Seat = { who: PlayerId; on: Device; /** They took it themselves. One that was only put there gives way to whoever does. */ sure: boolean };
/** As many as live here, and as many as there are cars. */
export const MOST = players.length;

/** What there is to drive with, the best first. Two who share a keyboard sit as their keys do, and whoever has it next to a pad has the arrows. */
export const devicesOf = (pads: readonly number[], finger: boolean): Device[] => [...pads, ...(finger ? (["finger"] as const) : pads.length ? (["arrows", "letters"] as const) : (["letters", "arrows"] as const))];
const free = (seats: readonly Seat[]) => players.find(({ id }) => !seats.some(({ who }) => who === id))!.id;

/** Whoever is playing with what they have in their hands, and one more with the next best there is. */
export function begin(me: PlayerId, devices: readonly Device[], own?: Device): Seat[] {
  const on = own !== undefined && devices.includes(own) ? own : devices[0];
  if (on === undefined) return [];
  const first: Seat = { who: me, on, sure: own === on };
  const other = devices.find((each) => each !== on);
  return other === undefined ? [first] : [first, { who: free([first]), on: other, sure: false }];
}
/** Somebody sits down with this. A pad goes to the first who was only put there, and half a keyboard to the last. If it's all full, or it's somebody's, nothing happens. */
export function sit(seats: readonly Seat[], on: Device): Seat[] {
  const own = seats.find((each) => each.on === on);
  if (own && (own.sure || typeof on !== "number")) return seats.map((each) => (each === own ? { ...each, sure: true } : each));
  const put = seats.filter(({ sure }) => !sure);
  const given = put.at(typeof on === "number" ? 0 : -1);
  if (!given) return seats.length < MOST ? [...seats, { who: free(seats), on, sure: true }] : [...seats];
  return seats.map((each) => (each === given ? { ...each, on, sure: true } : each === own ? { ...each, on: given.on } : each));
}
/** One more, with the next thing that's nobody's. */
export function more(seats: readonly Seat[], devices: readonly Device[]): Seat[] {
  const on = devices.find((each) => !seats.some((seat) => seat.on === each));
  return on === undefined || seats.length >= MOST ? [...seats] : [...seats, { who: free(seats), on, sure: true }];
}
export const stand = (seats: readonly Seat[], on: Device): Seat[] => seats.filter((each) => each.on !== on);
/** They'd rather be the next one that nobody is. With everybody there already they change places with whoever sits beside them. */
export function other(seats: readonly Seat[], on: Device, by: 1 | -1 = 1): Seat[] {
  const at = seats.findIndex((seat) => seat.on === on);
  if (at < 0) return [...seats];
  const put = (who: PlayerId) => seats.map((seat, index) => (index === at ? { ...seat, who } : seat));
  const from = players.findIndex(({ id }) => id === seats[at].who);
  for (let far = 1; far < players.length; far++) {
    const { id } = players[(from + far * by + players.length * far) % players.length];
    if (!seats.some(({ who }) => who === id)) return put(id);
  }
  const beside = (at + by + seats.length) % seats.length;
  return put(seats[beside].who).map((seat, index) => (index === beside ? { ...seat, who: seats[at].who } : seat));
}
/** Whoever's pad has gone while they were still choosing goes with it, and two is the least there is if there's anything to sit down with. */
export function settle(seats: readonly Seat[], me: PlayerId, devices: readonly Device[], own?: Device): Seat[] {
  const all = seats.filter(({ on }) => typeof on !== "number" || devices.includes(on));
  if (!all.length) return begin(me, devices, own);
  // Whoever hasn't taken anything yet has the best of what's left.
  const left = devices.filter((each) => !all.some((seat) => seat.sure && seat.on === each));
  const kept = all.map((seat) => (seat.sure ? seat : { ...seat, on: left.shift() ?? seat.on }));
  const on = devices.find((each) => !kept.some((seat) => seat.on === each));
  return kept.length > 1 || on === undefined ? kept : [...kept, { who: free(kept), on, sure: false }];
}
/** A pad that has gone, and another that's somebody's from now on. */
export const hand = (seats: readonly Seat[], from: Device, to: Device): Seat[] => seats.map((seat) => (seat.on === from ? { ...seat, on: to, sure: true } : seat));

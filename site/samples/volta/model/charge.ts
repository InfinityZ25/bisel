/* What a battery takes, minute by minute: everything it's offered while it's empty, and less and less as it fills. */
import { BATTERY } from "./drive.js";

/** What it takes at most, in kW, from 0 to 1 full. */
export function takes(share: number): number {
  const curve = [[0, 120], [0.08, 215], [0.35, 200], [0.55, 145], [0.8, 70], [0.95, 18], [1, 3]];
  const above = curve.findIndex(([at]) => at >= share);
  if (above <= 0) return curve[Math.max(0, above)][1];
  const [[low, from], [high, to]] = [curve[above - 1], curve[above]];
  return from + ((to - from) * (share - low)) / (high - low);
}
export type Session = { /** kWh in the battery, and put in since it was plugged in. */ energy: number; added: number; seconds: number; cost: number; power: number };
export const plugIn = (energy: number): Session => ({ energy, added: 0, seconds: 0, cost: 0, power: 0 });

/** So many seconds later, on a charger that gives `offered` kW at `price` a kWh, up to `limit` of the battery. */
export function chargeOn(session: Session, offered: number, price: number, limit: number, seconds: number): Session {
  let { energy, added, seconds: spent, power } = session;
  for (let left = seconds; left > 1e-9; left -= 5) {
    const long = Math.min(5, left);
    power = Math.min(offered, takes(energy / BATTERY));
    const more = Math.min((power * long) / 3600, Math.max(0, limit * BATTERY - energy));
    if (more <= 0) return { energy, added, seconds: spent, cost: added * price, power: 0 };
    energy += more;
    added += more;
    spent += long;
  }
  return { energy, added, seconds: spent, cost: added * price, power };
}
/** Minutes until it's as full as it was asked to be. */
export function minutesTo(energy: number, offered: number, limit: number): number {
  // A slow socket is looked at in longer steps: nothing about it changes sooner.
  const step = Math.max(20, 2400 / offered);
  let [now, seconds] = [energy, 0];
  while (now < limit * BATTERY - 0.01 && seconds < 36000 * 3) {
    now += (Math.min(offered, takes(now / BATTERY)) * step) / 3600;
    seconds += step;
  }
  return seconds / 60;
}
/** As anyone would say it: 40 min, or 5 h 20. */
export const spell = (minutes: number) => (minutes < 60 ? `${Math.round(minutes)} min` : `${Math.floor(minutes / 60)} h ${String(Math.round(minutes % 60)).padStart(2, "0")}`);

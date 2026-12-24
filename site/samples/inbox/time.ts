/* Dates as this inbox says them. All of them are read as they're written, wherever the reader is. */
import { NOW } from "./data.js";

const at = (iso: string) => new Date(`${iso}Z`);
const DAY = 86_400_000;
const midnight = (iso: string) => at(`${iso.slice(0, 10)}T00:00`).getTime();
const daysAgo = (iso: string) => Math.round((midnight(NOW) - midnight(iso)) / DAY);
const say = (iso: string, locale: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" }).format(at(iso));

export const hour = (iso: string, locale: string) => say(iso, locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
/** Over the messages of one day. */
export function dayName(iso: string, locale: string) {
  const ago = daysAgo(iso);
  return ago === 0 ? "Today" : ago === 1 ? "Yesterday" : say(iso, locale, { weekday: "long", day: "numeric", month: "long" });
}
/** At the end of a row, as short as it can be. */
export function brief(iso: string, locale: string) {
  const ago = daysAgo(iso);
  return ago === 0 ? hour(iso, locale) : ago === 1 ? "Yesterday" : ago > 0 && ago < 7 ? say(iso, locale, { weekday: "short" }) : say(iso, locale, { day: "numeric", month: "short" });
}
/** When something comes back: "Fri 08:00", "8 Mar". */
export function back(iso: string, locale: string) {
  const ahead = -daysAgo(iso);
  return ahead === 0 ? hour(iso, locale) : ahead === 1 ? "Tomorrow" : ahead < 7 ? say(iso, locale, { weekday: "long" }) : say(iso, locale, { day: "numeric", month: "long" });
}
/** The times offered first. */
export const laters = [
  { name: "This afternoon", until: "2027-02-02T14:00" },
  { name: "Tomorrow morning", until: "2027-02-03T08:00" },
  { name: "Friday, with the timber", until: "2027-02-05T08:00" },
  { name: "Next week", until: "2027-02-08T08:00" },
];
export const laterDay = (iso: string, locale: string) => `${say(iso, locale, { weekday: "short" })} ${hour(iso, locale)}`;

let opened = 0;
/** The time in the workshop: it starts at 10:24 and goes on from there. Only for things that happen, never for drawing. */
export function clock() {
  opened ||= Date.now();
  return new Date(at(NOW).getTime() + Date.now() - opened).toISOString().slice(0, 16);
}

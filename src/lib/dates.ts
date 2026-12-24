/*
 * Calendar days as "YYYY-MM-DD" strings. A day has no hour and no time zone, so
 * nothing here ever builds a local Date from one: that is how the 1st becomes
 * the 31st for half of the world.
 */

import { dateFormat, perLocale } from "./intl.js";

export type DateString = string;

const pad = (value: number) => String(value).padStart(2, "0");
export const toISO = (year: number, month: number, day: number): DateString => `${String(year).padStart(4, "0")}-${pad(month)}-${pad(day)}`;
const utc = (iso: DateString) => new Date(`${iso}T00:00:00Z`);

/** A day in its three parts. The month counts from 1. */
export function splitISO(iso: DateString): { year: number; month: number; day: number } {
  const [year, month, day] = iso.split("-").map(Number);
  return { year, month, day };
}

export function isDate(text: string | null | undefined): text is DateString {
  if (!text || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = utc(text);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text;
}

/** Today where the person is. */
export function today(): DateString {
  const now = new Date();
  return toISO(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

/** So many days later, or earlier with a minus: addDays("2027-02-26", 5) is "2027-03-03". */
export function addDays(iso: DateString, days: number): DateString {
  const date = utc(iso);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** The same day some months on, or the last of that month when it's shorter. */
export function addMonths(iso: DateString, months: number): DateString {
  const { year, month, day } = splitISO(iso);
  const index = year * 12 + month - 1 + months;
  const toYear = Math.floor(index / 12);
  const toMonth = index - toYear * 12 + 1;
  return toISO(toYear, toMonth, Math.min(day, daysInMonth(toYear, toMonth)));
}

export const daysInMonth = (year: number, month: number) => new Date(Date.UTC(year, month, 0)).getUTCDate();
/** 0 is Sunday. */
export const weekday = (iso: DateString) => utc(iso).getUTCDay();

/** The first day of the week: Sunday in the US, Monday in most of the world. */
export const weekStart = perLocale((locale): number => {
  try {
    const info = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?: () => { firstDay: number }; weekInfo?: { firstDay: number } };
    const first = (info.getWeekInfo?.() ?? info.weekInfo)?.firstDay;
    if (first) return first % 7;
  } catch {
    // An unknown locale falls through to the common answer.
  }
  return /^(en(-US)?|en-CA|pt-BR|ja|he|ko)$/i.test(locale) ? 0 : 1;
});

/** Months counted one after another, so the next is always one more. */
export const monthIndex = (iso: DateString): number => {
  const { year, month } = splitISO(iso);
  return year * 12 + month - 1;
};
/** The first day of a month counted that way. */
export const monthStart = (index: number): DateString => toISO(Math.floor(index / 12), index - Math.floor(index / 12) * 12 + 1, 1);
/** How many days on: 1 from today to tomorrow. */
export const daysBetween = (from: DateString, to: DateString): number => Math.round((utc(to).getTime() - utc(from).getTime()) / 86_400_000);
export const clampDate = (iso: DateString, min?: DateString, max?: DateString): DateString => (min && iso < min ? min : max && iso > max ? max : iso);

/** Six weeks of days covering a month. */
export function monthGrid(year: number, month: number, startsOn: number): DateString[] {
  const first = toISO(year, month, 1);
  const lead = (weekday(first) - startsOn + 7) % 7;
  return Array.from({ length: 42 }, (_, index) => addDays(first, index - lead));
}

/** The weeks a month is shown in: five, or six when it reaches that far. */
export function monthWeeks(index: number, startsOn: number): DateString[][] {
  const { year, month } = splitISO(monthStart(index));
  const days = monthGrid(year, month, startsOn);
  const count = splitISO(days[35]).month === month ? 6 : 5;
  return Array.from({ length: count }, (_, week) => days.slice(week * 7, week * 7 + 7));
}

const format = (locale: string, options: Intl.DateTimeFormatOptions) => dateFormat(locale, { ...options, timeZone: "UTC" });

/** A day as a language writes it: "19 Feb 2027". The third is what Intl takes, and nothing depends on the time zone. */
export function formatDate(iso: DateString, locale: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }): string {
  return format(locale, options).format(utc(iso));
}

/** "3 – 7 Feb 2027": what the two have in common is said once. The spaces are ours: a server and a browser may not agree on them. */
export function formatRange(from: DateString, to: DateString, locale: string, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }): string {
  return from === to ? formatDate(from, locale, options) : format(locale, options).formatRange(utc(from), utc(to)).replace(/\s*–\s*/, " – ");
}

type Part = "day" | "month" | "year";
/** The order and separator a locale writes dates in: month/day/year, day/month/year or year-month-day. */
export const dateOrder = perLocale((locale): { order: Part[]; separator: string } => {
  const parts = dateFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).formatToParts(utc("2026-11-22"));
  return {
    order: parts.map((part) => part.type).filter((type): type is Part => type === "day" || type === "month" || type === "year"),
    separator: parts.find((part) => part.type === "literal")?.value.trim() || "/",
  };
});

export function typedDate(iso: DateString, locale: string): string {
  const { order, separator } = dateOrder(locale);
  const parts = splitISO(iso);
  return order.map((part) => (part === "year" ? String(parts.year) : pad(parts[part]))).join(separator);
}

/** Reads a typed date: 3/4/26, 03042026, 3-4 (this year), or an ISO date. Null when it isn't a real day. */
export function parseDate(text: string, locale: string, reference: DateString = today()): DateString | null {
  const typed = text.trim();
  if (isDate(text.trim())) return text.trim();
  const { order } = dateOrder(locale);
  let numbers = typed.split(/[^\d]+/).filter(Boolean);
  if (numbers.length === 1 && /^(\d{6}|\d{8})$/.test(numbers[0])) {
    const wide = numbers[0].length === 8;
    let at = 0;
    numbers = order.map((part) => {
      const size = part === "year" && wide ? 4 : 2;
      at += size;
      return typed.replace(/\D/g, "").slice(at - size, at);
    });
  }
  const year = splitISO(reference).year;
  const parts: Partial<Record<Part, number>> = {};
  if (numbers.length === 2) order.filter((part) => part !== "year").forEach((part, index) => { parts[part] = Number(numbers[index]); });
  else if (numbers.length === 3) order.forEach((part, index) => { parts[part] = Number(numbers[index]); });
  else return null;
  let full = parts.year ?? year;
  if (numbers.length === 3 && numbers[order.indexOf("year")].length <= 2) full += Math.floor(year / 100) * 100;
  const iso = toISO(full, parts.month ?? 0, parts.day ?? 0);
  return isDate(iso) ? iso : null;
}

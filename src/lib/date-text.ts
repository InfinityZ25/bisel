import { dateOrder, formatDate, parseDate, typedDate, type DateString } from "./dates.js";

/** Puts the separators in while the digits are typed: 0304 → 03/04/. */
export function maskDate(next: string, previous: string, locale: string): string {
  const { order, separator } = dateOrder(locale);
  if (next.length < previous.length || /[^\d]/.test(next.replaceAll(separator, "")) || (next.includes(separator) && !next.startsWith(previous))) return next;
  if (next.includes(separator) && next.split(separator).slice(0, -1).some((part, index) => part.length !== (order[index] === "year" ? 4 : 2))) return next;
  let digits = next.replace(/\D/g, "").slice(0, 8);
  let out = "";
  for (const [index, part] of order.entries()) {
    const size = part === "year" ? 4 : 2;
    out += digits.slice(0, size);
    if (digits.length >= size && index < 2) out += separator;
    digits = digits.slice(size);
    if (!digits) break;
  }
  return out;
}

/** What an empty field shows: dd/mm/yyyy, in the reader's order. A date there would look like one that's been chosen. The letters are those of day, month and year. */
export function dateShape(locale: string, letters: string): string {
  const { order, separator } = dateOrder(locale);
  return order.map((part) => (part === "year" ? letters[2].repeat(4) : letters[part === "day" ? 0 : 1].repeat(2))).join(separator);
}

export type DateLimits = { min?: DateString; max?: DateString; /** Days that can't be chosen: weekends, holidays. */ isDisabled?: (date: DateString) => boolean };
type DateWords = { dateClosed: string; dateFrom: (date: string) => string; dateUntil: (date: string) => string; invalidDate: string };
/** What's wrong with a typed date, or nothing. */
export function dateProblem(day: DateString | null, { min, max, isDisabled }: DateLimits, locale: string, t: DateWords): string {
  if (!day) return t.invalidDate;
  if (min && day < min) return t.dateFrom(formatDate(min, locale));
  if (max && day > max) return t.dateUntil(formatDate(max, locale));
  return isDisabled?.(day) ? t.dateClosed : "";
}

/** A field's text once its date, or the reader's language, has changed. What isn't a date yet stays as typed. */
export function rewriteDate(text: string, date: DateString | null, before: DateString | null, locale: string, written: string): string {
  if (parseDate(text, written) !== date) return date === before ? text : date ? typedDate(date, locale) : "";
  return date && locale !== written ? typedDate(date, locale) : text;
}

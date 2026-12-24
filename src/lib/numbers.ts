import { numberFormat, perLocale } from "./intl.js";

/** How a locale writes decimals and thousands: "," and "." in Spanish, the reverse in English. */
export const separators = perLocale((locale): { decimal: string; group: string } => {
  const parts = numberFormat(locale).formatToParts(1234567.8);
  return {
    decimal: parts.find((part) => part.type === "decimal")?.value ?? ".",
    group: parts.find((part) => part.type === "group")?.value ?? ",",
  };
});

/**
 * Reads an amount the way someone types it: currency signs and spaces are
 * dropped, and both separators are understood. With two kinds, the last is the
 * decimal one. With one, the locale decides, except that a separator followed by
 * anything but three digits can only be a decimal. Returns null for anything
 * that isn't a number.
 */
export function parseAmount(text: string, locale = "en"): number | null {
  const typed = text.replace(/[\s\u00a0\u202f'’$€£]/g, "").replace(/^\((.*)\)$/, "-$1").replace(/^[−–]/, "-");
  if (!/^[-+]?[\d.,]*\d[\d.,]*$/.test(typed)) return null;
  const { decimal } = separators(locale);
  const lastComma = typed.lastIndexOf(",");
  const lastDot = typed.lastIndexOf(".");
  let point = "";
  if (lastComma >= 0 && lastDot >= 0) point = lastComma > lastDot ? "," : ".";
  else if (lastComma >= 0 || lastDot >= 0) {
    const used = lastComma >= 0 ? "," : ".";
    const pieces = typed.split(used);
    if (pieces.length === 2 && (used === decimal || pieces[1].length !== 3)) point = used;
    else if (pieces.slice(1).some((piece) => piece.length !== 3)) return null;
  }
  const at = point ? typed.lastIndexOf(point) : -1;
  if (point && typed.indexOf(point) !== at) return null;
  const whole = (at >= 0 ? typed.slice(0, at) : typed).replace(/[.,]/g, "");
  const value = Number(at >= 0 ? `${whole}.${typed.slice(at + 1)}` : whole);
  return Number.isFinite(value) ? value : null;
}

/** An amount with its locale's separators and a fixed number of decimals. */
export function formatAmount(value: number, locale = "en", decimals = 2): string {
  return numberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value);
}

/** The amount that formatAmount writes: rounded the same way, and to the same decimals. */
export function roundAmount(value: number, decimals = 2): number {
  return Number(numberFormat("en", { maximumFractionDigits: decimals, useGrouping: false }).format(value)) || 0;
}

/** A figure as it's written, shortened: £15,000 is £15K. One written shorter already stays as it is. */
export function shorten(text: string, value: number, locale = "en"): string {
  return text.replace(/\d(?:[\d.,'’\s]*\d)?/, (figure) => (figure.replace(/\D/g, "").startsWith(String(Math.round(Math.abs(value)))) ? formatCompact(Math.abs(value), locale) : figure));
}

/** 1,240 → "1.2K": for a chart's axis, where the exact figure is a hover away. */
export function formatCompact(value: number, locale = "en"): string {
  return numberFormat(locale, { notation: "compact", maximumFractionDigits: 1 }).format(value);
}

const UNITS = ["B", "KB", "MB", "GB", "TB"];
/** The size of a file as people read it: formatBytes(2480000) is "2.5 MB". */
export function formatBytes(bytes: number, locale = "en"): string {
  const step = bytes < 1 ? 0 : Math.min(UNITS.length - 1, Math.floor(Math.log10(bytes) / 3));
  const value = bytes / 1000 ** step;
  return `${numberFormat(locale, { maximumFractionDigits: step < 2 ? 0 : 1 }).format(value)} ${UNITS[step]}`;
}

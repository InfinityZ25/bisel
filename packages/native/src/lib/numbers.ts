/*
 * Figures, written and read. One of Intl's own is a hundred times dearer to make
 * than to use, so each is made once and kept. The rest is the web's, from
 * src/lib/numbers.ts.
 */

const made = new Map<string, Intl.NumberFormat>();
/** How a language writes a figure. */
export function numberFormat(locale: string, options: Intl.NumberFormatOptions = {}): Intl.NumberFormat {
  const key = `${locale} ${JSON.stringify(options)}`;
  let format = made.get(key);
  if (!format) made.set(key, (format = new Intl.NumberFormat(locale, options)));
  return format;
}

/** What a language puts between a figure and its decimals. Asked of a figure, because not every phone takes one apart. */
const pointOf = (locale: string) => numberFormat(locale, { minimumFractionDigits: 1 }).format(0.5).replace(/\d/g, "");

/**
 * Reads an amount the way someone types it: currency signs and spaces are
 * dropped, and both separators are understood. With two kinds, the last is the
 * decimal one. With one, the language decides, except that a separator followed
 * by anything but three digits can only be a decimal. Null for anything that
 * isn't a number.
 */
export function parseAmount(text: string, locale = "en"): number | null {
  const typed = text.replace(/[\s\u00a0\u202f'’$€£]/g, "").replace(/^\((.*)\)$/, "-$1").replace(/^[−–]/, "-");
  if (!/^[-+]?[\d.,]*\d[\d.,]*$/.test(typed)) return null;
  const [comma, dot] = [typed.lastIndexOf(","), typed.lastIndexOf(".")];
  let point = "";
  if (comma >= 0 && dot >= 0) point = comma > dot ? "," : ".";
  else if (comma >= 0 || dot >= 0) {
    const used = comma >= 0 ? "," : ".";
    const pieces = typed.split(used);
    if (pieces.length === 2 && (used === pointOf(locale) || pieces[1]!.length !== 3)) point = used;
    else if (pieces.slice(1).some((piece) => piece.length !== 3)) return null;
  }
  const at = point ? typed.lastIndexOf(point) : -1;
  if (point && typed.indexOf(point) !== at) return null;
  const whole = (at >= 0 ? typed.slice(0, at) : typed).replace(/[.,]/g, "");
  const value = Number(at >= 0 ? `${whole}.${typed.slice(at + 1)}` : whole);
  return Number.isFinite(value) ? value : null;
}

/** An amount as its language writes it, with a fixed number of decimals. */
export const formatAmount = (value: number, locale = "en", decimals = 2): string => numberFormat(locale, { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(value);

/** The amount that formatAmount writes: rounded the same way, and to the same decimals. */
export const roundAmount = (value: number, decimals = 2): number => Number(numberFormat("en", { maximumFractionDigits: decimals, useGrouping: false }).format(value)) || 0;

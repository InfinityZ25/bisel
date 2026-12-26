/* The keys of it: three rows and a long one, laid out as those under the hands are, if the browser says how that is. */
import type { Way } from "../../../parts/pad/way.js";

export type Rows = readonly (readonly string[])[];
const codes = ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"].map((row) => [...row].map((letter) => `Key${letter}`));
// Where other keyboards have a letter and an English one doesn't.
codes[0].push("BracketLeft");
codes[1].push("Semicolon", "Quote");
codes[2].push("Comma", "Period", "Slash");
/** As many as go side by side under two thumbs. */
export const ACROSS = 10;

/** `letterAt` is what a place on the keyboard has on it. Unless all of the alphabet is there, it's an English one. */
export function rowsFor(letterAt?: (code: string) => string | undefined): Rows {
  const read = (of: (code: string) => string | undefined) => codes.map((row) => row.map((code) => of(code)?.toLowerCase() ?? "").filter((letter) => /^[a-z]$/.test(letter)));
  let rows = read(letterAt ?? (() => undefined));
  if (new Set(rows.flat()).size !== 26 || rows.some((row) => row.length > ACROSS)) rows = read((code) => code.slice(3));
  // What isn't a letter fills them up from below, as far to the right as it can get.
  const marks = [",", ".", "?", "’"];
  for (const row of [...rows].reverse()) row.push(...marks.splice(0, ACROSS - row.length));
  return [...rows, [" "]];
}

/** The key that has it on it. */
export const keyFor = (char: string) => (char === "\n" ? " " : char === "'" ? "’" : char.toLowerCase());
export const isCapital = (char: string) => char !== char.toLowerCase();
export const nameOf = (key: string) => ({ " ": "Space", ",": "Comma", ".": "Full stop", "?": "Question mark", "’": "Apostrophe" })[key] ?? key.toUpperCase();

/** How far in a row begins, in keys: none of them is right under the one above. */
export const INSET = [0, 0.25, 0.75];
/** The key next to one, that way. null past the last. */
export function beside(rows: Rows, from: string, way: Way): string | null {
  const row = rows.findIndex((each) => each.includes(from));
  const at = rows[row]?.indexOf(from) ?? -1;
  if (at < 0) return null;
  if (way === "left" || way === "right") return rows[row][at + (way === "left" ? -1 : 1)] ?? null;
  const next = rows[row + (way === "up" ? -1 : 1)];
  if (!next) return null;
  if (next.length === 1) return next[0];
  // Up from the long one it's to the middle of the last row.
  const middle = rows[row].length === 1 ? ACROSS / 2 : at + INSET[row];
  const over = middle - INSET[rows.indexOf(next)];
  // Half way between two it's the right one on the way down and the left one on the way up, so that there and back is the same key.
  const to = way === "down" ? Math.round(over) : Math.ceil(over - 0.5);
  return next[Math.min(next.length - 1, Math.max(0, to))];
}

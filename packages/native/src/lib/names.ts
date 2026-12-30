import { isValidElement, type ReactNode } from "react";

/** Two letters for an avatar: first and last name, or the first two of a single one. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  if (!words.length) return "?";
  const letters = words.length === 1 ? [...words[0]!].slice(0, 2) : [[...words[0]!][0], [...words[words.length - 1]!][0]];
  return letters.join("").toLocaleUpperCase();
}

/** The colours a Tag can have, by name. */
export const tagColors = ["gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red"] as const;
export type TagColor = (typeof tagColors)[number];

/** Always the same colour for the same word, so a tag looks alike wherever it shows. It's the web's sum, so it's also the same in both. */
export function tagColorFor(name: string): TagColor {
  let hash = 0;
  for (const letter of name.trim().toLocaleLowerCase()) hash = (hash * 31 + letter.codePointAt(0)!) >>> 0;
  return tagColors[1 + (hash % (tagColors.length - 1))]!;
}

/** Matches "jose" with "José": what someone types rarely carries the accents. */
export function fold(text: string): string {
  const lower = text.toLowerCase();
  // Most words have none, and then there's nothing to take apart.
  return /^[\0-\x7f]*$/.test(lower) ? lower : lower.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

const folded = new WeakMap<object, { text: string; plain: string }>();
/** Says which things to list for what's typed: every word of it must appear somewhere, in any order, accents and case aside. */
export function finder<Thing extends object>(typed: string, textOf: (thing: Thing) => string): (thing: Thing) => boolean {
  const words = fold(typed).split(/\s+/).filter(Boolean);
  return (thing) => {
    const text = textOf(thing);
    let known = folded.get(thing);
    // The next letter goes through the same things.
    if (known?.text !== text) folded.set(thing, (known = { text, plain: fold(text) }));
    return words.every((word) => known!.plain.includes(word));
  };
}

/** Whether there's anything to draw. `{late && <Badge>…</Badge>}` is false when there isn't, and mustn't leave a gap. */
export const isThere = (node: ReactNode) => node !== undefined && node !== null && typeof node !== "boolean" && node !== "";

/** What some children say when they're nothing but words and figures, and null when there's anything else among them. */
export function wordsOf(node: ReactNode): string | null {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (node === undefined || node === null || typeof node === "boolean") return "";
  if (isValidElement(node) || !Array.isArray(node)) return null;
  const said = node.map(wordsOf);
  return said.includes(null) ? null : said.join("");
}

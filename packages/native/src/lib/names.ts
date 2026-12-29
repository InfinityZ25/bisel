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

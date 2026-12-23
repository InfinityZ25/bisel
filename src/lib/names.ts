/** Two letters for an avatar: first and last name, or the first two of a single one. */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word));
  if (!words.length) return "?";
  const letters = words.length === 1 ? [...words[0]].slice(0, 2) : [[...words[0]][0], [...words[words.length - 1]][0]];
  return letters.join("").toLocaleUpperCase();
}

export const tagColors = ["gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red"] as const;
export type TagColor = (typeof tagColors)[number];

/** Always the same colour for the same word, so a tag looks alike wherever it shows. */
export function tagColorFor(name: string): TagColor {
  let hash = 0;
  for (const letter of name.trim().toLocaleLowerCase()) hash = (hash * 31 + letter.codePointAt(0)!) >>> 0;
  return tagColors[1 + (hash % (tagColors.length - 1))];
}

/** Matches "jose" with "José": what someone types rarely carries the accents. */
export function fold(text: string): string {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLocaleLowerCase();
}

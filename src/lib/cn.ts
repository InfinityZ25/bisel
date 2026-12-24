type ClassValue = string | number | null | undefined | false | ClassValue[];

/**
 * Joins class names, leaving out what isn't one. It never has to choose: a
 * class of the reader's wins over Bisel's by its layer, and no two of Bisel's
 * set the same thing (scripts/strict.ts).
 */
export function cn(...values: ClassValue[]): string {
  let out = "";
  for (const value of values) {
    const text = Array.isArray(value) ? cn(...value) : value;
    if (text) out += (out && " ") + text;
  }
  return out;
}

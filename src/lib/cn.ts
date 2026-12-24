import { merge } from "./merge.js";

type ClassValue = string | number | null | undefined | false | ClassValue[];

function flat(values: ClassValue[]): string {
  let out = "";
  for (const value of values) {
    const text = Array.isArray(value) ? flat(value) : value;
    if (text) out += (out && " ") + text;
  }
  return out;
}

/** A page asks for the same few hundred again and again. */
let known = new Map<string, string>();

/** Joins class names; when two set the same thing, the last one wins. */
export function cn(...values: ClassValue[]): string {
  const names = flat(values);
  let merged = known.get(names);
  if (merged === undefined) {
    if (known.size > 2000) known = new Map();
    known.set(names, (merged = merge(names)));
  }
  return merged;
}

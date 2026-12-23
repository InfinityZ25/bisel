import { extendTailwindMerge } from "tailwind-merge";

type ClassValue = string | number | null | undefined | false | ClassValue[];

const merge = extendTailwindMerge<"material" | "press" | "ring-focus">({
  extend: {
    theme: {
      text: ["micro", "caption", "small", "body", "title", "heading", "display", "control"],
      radius: ["control", "area", "mark", "item", "float", "card", "dialog", "well"],
      shadow: ["card", "well", "float"],
      spacing: ["control-sm", "control-md", "control-lg"],
      ease: ["settle", "move", "drawer", "spring"],
    },
    classGroups: {
      material: ["raised", "raised-fill", "well", "lifted", "floating-surface", "field-control", "frosted"],
      press: ["press", "press-wide"],
      "ring-focus": ["focus-ring", "focus-ring-inset"],
    },
  },
});

function flat(values: ClassValue[]): string {
  let out = "";
  for (const value of values) {
    const text = Array.isArray(value) ? flat(value) : value;
    if (text) out += (out && " ") + text;
  }
  return out;
}

/** Joins class names; when two set the same thing, the last one wins. */
export function cn(...values: ClassValue[]): string {
  return merge(flat(values));
}

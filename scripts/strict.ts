/*
 * Stands in for cn when the site is built with BISEL_STRICT=1, as it is for the
 * browser tests. Two of Bisel's own classes that set the same thing would be
 * settled by the order of the stylesheet, which nobody chose, so it stops there.
 * Where one component means to dress another differently, it says so with over:.
 */
import { extendTailwindMerge } from "tailwind-merge";
import names from "virtual:bisel-names";

import { cn as join } from "../src/lib/cn.js";

export const tailwind = {
  extend: {
    theme: {
      text: ["micro", "caption", "small", "body", "title", "heading", "display", "field"],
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
};
const merge = extendTailwindMerge<"material" | "press" | "ring-focus">(tailwind);
const said = new Map(Object.entries(names).map(([name, short]) => [short, name]));
const checked = new Set<string>();

export function cn(...values: Parameters<typeof join>): string {
  const all = join(...values);
  if (checked.has(all)) return all;
  checked.add(all);
  const words = [...new Set(all.split(/\s+/))];
  for (const own of [words.flatMap((word) => said.get(word) ?? []), words.filter((word) => !said.has(word))]) {
    const left = new Set(merge(own.join(" ")).split(" "));
    const lost = own.filter((word) => word && !left.has(word));
    if (!lost.length) continue;
    const fight = new Error(`These classes fight: ${lost.join(" ")}, among ${own.join(" ")}`);
    // React draws again what threw, and by then it's been checked. On a quick machine nobody would hear of it.
    globalThis.reportError?.(fight);
    throw fight;
  }
  return all;
}

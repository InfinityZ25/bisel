import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { extendTailwindMerge } from "tailwind-merge";
import { __unstable__loadDesignSystem as loadDesignSystem } from "tailwindcss";
import { describe, expect, it } from "vitest";

import { cn } from "../src/lib/cn.js";
import { merge } from "../src/lib/merge.js";

const theirs = extendTailwindMerge<"material" | "press" | "ring-focus">({
  cacheSize: 0,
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

const prefixes = "p m w h text bg border border-t rounded rounded-tl shadow ring outline stroke fill from font leading tracking inset top flex grid-cols translate-x scale rotate transition duration ease delay opacity z gap decoration divide divide-x space-x content object origin mask mask-t-from mask-linear aspect basis columns size max-w blur drop-shadow text-shadow inset-shadow animate cursor list line-clamp underline-offset order col col-span row-start scroll-mt will-change accent caret border-spacing indent align".split(" ");
const bracketed = "[13px] [1.5rem] [calc(1px+2%)] [#fff] [#1ca5e0] [oklch(0.5_0.1_20)] [rgb(0_0_0/50%)] [length:var(--a)] [color:var(--a)] (--a) (length:--a) (color:--a) [url(/a.png)] [0_1px_2px_black] [inset_0_0_3px_red] [50%_20%] [position:10px] [size:10px] [var(--a)] [100cqi] [5] [min(10px,2vw)] [0] [linear-gradient(red,blue)]".split(" ");
const ours = "text-micro text-caption text-small text-body text-title text-heading text-control rounded-control rounded-card rounded-t-card shadow-card shadow-float h-control-md size-control-sm ease-settle raised raised-fill well lifted floating-surface field-control frosted press press-wide focus-ring focus-ring-inset text-ink text-accent-ink bg-surface bg-accent/50 border-line text-body/6 text-ink/50 w-1/2 [mask:none] [--a:1]".split(" ");
/** Names that look like Tailwind's and aren't: they're somebody's own, and stay. */
const own = "items-list p-card flex-wrapper table-wrapper content-area block-title top-bar grid-item float-label list-group my-button m-button container-fluid btn card scroll-area inline-code order-summary select-all-rows size-guide filter-bar animate-in z-index caption-text align-title clear-fix break-point column leading-icon min-height sticky-header".split(" ");

/** Every class Tailwind knows, one of each kind: the colours are all alike, and so are the numbers. */
async function names() {
  const design = await loadDesignSystem('@import "tailwindcss";', {
    base: resolve(import.meta.dirname, ".."),
    loadStylesheet: async (id, base) => {
      const path = id === "tailwindcss" ? resolve(import.meta.dirname, "../node_modules/tailwindcss/index.css") : resolve(base, id);
      return { base: dirname(path), path, content: readFileSync(path, "utf8") };
    },
  });
  const kinds = new Map<string, string>();
  for (const [name] of design.getClassList()) kinds.set(name.replace(/^-/, "").replace(/-[a-z]+-\d+$/, (end) => (/-(?:red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe)-/.test(end) ? "-colour" : end)).replace(/\d[\d./]*(%?)$/, "#$1"), name);
  return [...kinds.values(), ...prefixes.flatMap((prefix) => bracketed.map((value) => `${prefix}-${value}`)), ...ours, ...own];
}

describe("merge", () => {
  it("drops what tailwind-merge drops, for every class of Tailwind's", async () => {
    // A font called [color:…] isn't one.
    const all = (await names()).filter((name) => !/^font-[[(](?:length|color|position|size):/.test(name));
    expect(all.length).toBeGreaterThan(3000);
    // Each with those that begin like it, and with a few of the rest, not the same few twice.
    const begin = (name: string) => name.replace(/^-/, "").split(/[-[(]/)[0];
    const alike = new Map<string, string[]>();
    for (const name of all) alike.set(begin(name), [...(alike.get(begin(name)) ?? []), name]);
    const different: string[] = [];
    all.forEach((name, at) => {
      const others = [...alike.get(begin(name))!.filter((_, index, { length }) => length < 60 || (index + at) % 6 === 0), ...all.filter((_, index) => (index + at * 7) % 97 === 0)];
      for (const other of others) if (merge(`${other} ${name}`) !== theirs(`${other} ${name}`)) different.push(`${other} ${name}`);
    });
    expect(different).toEqual([]);
  });

  it("reads variants, marks and slashes as tailwind-merge does", () => {
    for (const names of [
      "hover:p-2 p-4 hover:p-3", "hover:focus:p-2 focus:hover:p-3", "before:hover:p-2 hover:before:p-3", "p-2! p-4", "p-2! p-4!", "!p-2 p-4!", "md:[&_svg]:size-4 md:[&_svg]:size-5", "[&>*]:p-1 [&>a]:p-2",
      "text-body/6 leading-7", "leading-7 text-body/6", "leading-7 text-body", "bg-ink/50 bg-ink", "-mt-2 mt-3", "mt-3 -mt-2", "data-[state=open]:px-2 px-3 data-[state=open]:p-1", "p-2 px-3 p-1", "px-3 pl-1 px-2", "inset-0 top-1 inset-x-2",
      "w-4 h-5 size-6", "size-6 w-4", "[mask:none] [mask:url(#a)]", "[--a:1] [--b:2] [--a:3]", "supports-[display:grid]:grid supports-[display:grid]:flex", "  p-1   p-2 ", "", "truncate overflow-visible", "overflow-visible truncate",
      "*:p-1 hover:*:p-2 *:hover:p-3", "not-in-data-thumb:raised raised not-in-data-thumb:well", "touch:h-10 h-7 touch:h-12", "sr-only p-4 not-sr-only", "rounded-t-card rounded-tl-none rounded-card", "border-x-2 border-l-4 border-l-line border-2", "group-hover/row:opacity-100 opacity-0 group-hover/row:opacity-50",
    ]) expect(merge(names), names).toBe(theirs(names));
  });

  it("is given lists, and things that aren't there", () => {
    expect(cn("p-2", ["text-ink", false, ["p-3"]], null, undefined)).toBe("text-ink p-3");
  });
});

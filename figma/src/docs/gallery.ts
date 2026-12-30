/* The browser is the authority for a specimen's geometry. Its picture stays
 * at the measured aspect ratio even if a designer changes the file's type. */
import type { CatalogEntry } from "../data/types.ts";
import { type BoxSaid, column, rect, row, text, use } from "../kit/el.ts";
import { file } from "../kit/file.ts";
import { page, panel, part, wide } from "./page.ts";

interface Capture { w: number; h: number; bytes: string }
interface Demo {
  title: string;
  caption: string;
  views: Record<"light" | "dark", Capture> | null;
  parts: Record<string, string[]>;
  colours: string[];
}
export interface Guide { slug: string; demos: Demo[] }

function compare(views: NonNullable<Demo["views"]>) {
  const scale = Math.min(1, 544 / Math.max(views.light.w, views.dark.w));
  const height = Math.max(240, Math.max(views.light.h, views.dark.h) * scale + 64);
  return row({ name: "Web reference", w: "fill", gap: 24 },
    ...(["light", "dark"] as const).map((scheme) => {
      const { w, h, bytes } = views[scheme];
      return panel({ name: scheme, scheme, pad: 20, h: height },
        rect({ name: "Browser capture", w: w * scale, h: h * scale, fill: { image: bytes } }));
    }),
  );
}

// Keep shortcuts legible on machines without a symbol font.
const readable = (words: string) => words.replace(/⌘/g, "Command ").replace(/← →/g, "Left or Right").replace(/←/g, "Left").replace(/→/g, "Right");

const rule: BoxSaid = { w: "fill", gap: 24, pad: [14, 0], stroke: "line", strokeW: [1, 0, 0, 0] };

export function gallery(entry: CatalogEntry, demos: Demo[]) {
  const address = `component.jcedeno.us/components/${entry.slug}`;
  const names = [...new Set(demos.flatMap((demo) => demo.colours))].filter((name) => file.colours.has(name));
  return page(
    use(".Header", { Group: entry.group, Title: entry.name, About: readable(entry.about), Address: address }, { w: "fill" }),
    wide("Light and dark", "Captured in the browser. Sizes below are in CSS pixels at the original scale.", compare(demos[0]!.views!)),
    ...demos.map(({ title, caption, parts }) => part(readable(title), undefined,
      caption ? text(readable(caption), { w: "fill", size: "body", color: "ink-2" }) : null,
      ...Object.entries(parts).map(([name, [size, ...details]]) => row({ ...rule, name },
        text(name, { w: 220, weight: "control" }),
        text(size!, { w: 160, figures: true }),
        text(details.join("   ·   ") || "Width × height", { w: "fill", color: "ink-2", size: "small" }))),
    )),
    names.length ? part("Colour roles", "These swatches follow the variables in this file.",
      row({ name: "Swatches", w: "fill", wrap: true, lines: 16, gap: 16 }, ...names.map((name) =>
        row({ name, w: 292, gap: 10 }, ...(["light", "dark"] as const).map((scheme) =>
          column({ scheme, name: scheme, w: 36, h: 36, fill: name, stroke: "line", radius: "item" })),
          text(name, { size: "small", w: "fill" }))))) : null,
    entry.keys?.length ? part("Keyboard", undefined, ...entry.keys.map(([key, action]) =>
      row({ ...rule, name: key }, text(readable(key), { w: 220, weight: "control" }), text(readable(action), { w: "fill", color: "ink-2" })))) : null,
    part("In the library", "Open the live examples to try each interaction.",
      text(entry.exports.join("   ·   "), { w: "fill", weight: "control" }),
      text(address, { link: `https://${address}`, color: "accent-ink", underline: true })),
  );
}

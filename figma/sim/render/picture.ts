/*
 * A picture of a node, and a comparison: where the browser puts each layer,
 * against where the simulator says it is.
 */
import { createRequire } from "node:module";
import type { Browser } from "playwright";
import { type Doc, type N, kidsOf, where } from "../document.ts";
import { settle, topOf } from "../layout.ts";
import { pageBox } from "../nodes.ts";
import { type Look, page as pageOf } from "./html.ts";

const root = createRequire(new URL("../../../package.json", import.meta.url));

let browser: Promise<Browser> | null = null;

/** One browser for everybody, started when it's first needed. It's the one Bisel's own tests use. */
function started() {
  browser ??= (root("playwright") as typeof import("playwright")).chromium.launch({
    // Without this, letters on Linux stand on whole pixels and every word is a little too wide.
    args: ["--font-render-hinting=none", "--disable-lcd-text"],
  });
  return browser;
}

export async function close() {
  const was = browser;
  browser = null;
  await (await was)?.close();
}

export interface Shot extends Look {
  scale?: number;
  type?: "png" | "jpeg";
  /** "dark", or a mode by the name of its collection: { Theme: "Dark" }. */
  mode?: string | Record<string, string>;
  /** Compares every layer with where the browser put it. */
  compare?: boolean;
}

export interface Difference {
  node: string;
  id: string;
  ours: number[];
  browser: number[];
}

/**
 * Has every collection with a mode of that name use it, wherever the file
 * doesn't say. Gives back how to undo it.
 */
export function ask(doc: Doc, mode: Shot["mode"]) {
  const before = new Map(doc.asked);
  const wanted = (name: string) => (typeof mode === "string" ? mode : mode?.[name]);
  let found = false;
  for (const collection of doc.collections.values()) {
    const name = wanted(collection.name);
    const chosen = name && collection.modes.find((m) => m.name.toLowerCase() === name.toLowerCase());
    if (!chosen) continue;
    doc.asked.set(collection.id, chosen.modeId);
    found = true;
  }
  if (mode && !found) throw new Error(`No collection has a mode called ${typeof mode === "string" ? mode : JSON.stringify(mode)}. There are: ${[...doc.collections.values()].map((c) => `${c.name} (${c.modes.map((m) => m.name).join(", ")})`).join("; ") || "none"}`);
  doc.epoch++;
  return () => {
    doc.asked = before;
    doc.epoch++;
  };
}

export function html(node: N, { mode, ...look }: Shot = {}) {
  const undo = ask(node.doc, mode);
  try {
    return pageOf(node, look);
  } finally {
    undo();
  }
}

/** As sharp as it's asked for, or as a browser can: sixteen thousand pixels along a side, and no more than fits in memory. */
function sharpness(html: string, scale: number) {
  const [, w, h] = /id="stage" style="position:relative;width:([\d.]+)px;height:([\d.]+)px/.exec(html)!.map(Number) as [number, number, number];
  return Math.min(scale, 16_000 / Math.max(w, h), Math.sqrt(100e6 / (w * h)));
}

export async function picture(node: N, { scale = 1, type = "png", mode, compare = false, ...look }: Shot = {}) {
  const undo = ask(node.doc, mode);
  let text: string;
  let boxes = new Map<string, number[]>();
  try {
    text = pageOf(node, look);
    if (compare) boxes = measured(node);
  } finally {
    undo();
  }
  const context = await (await started()).newContext({ deviceScaleFactor: (scale = sharpness(text, scale)), viewport: { width: 800, height: 600 } });
  try {
    const page = await context.newPage();
    await page.setContent(text);
    await page.evaluate(() => document.fonts.ready.then(() => undefined));
    const stage = page.locator("#stage");
    const image = await stage.screenshot({ type, omitBackground: type === "png", animations: "disabled" });
    const differences: Difference[] = [];
    if (compare) {
      const theirs = await page.evaluate(() => {
        const base = document.querySelector("#stage > div")!.getBoundingClientRect();
        return [...document.querySelectorAll<HTMLElement>("[data-id]")].map((el) => {
          const r = el.getBoundingClientRect();
          return [el.dataset.id!, r.x - base.x, r.y - base.y, r.width, r.height] as const;
        });
      });
      for (const [id, ...box] of theirs) {
        const ours = boxes.get(id);
        if (!ours || ours.every((n, i) => Math.abs(n - box[i]!) <= 0.6)) continue;
        const it = node.doc.nodes.get(id)!;
        // Once a layer is off, so is all that's in it: only the first is worth telling.
        differences.push({ node: where(it), id, ours: ours.map(tenth), browser: box.map(tenth) });
      }
    }
    return { image, html: text, scale, differences: outermost(node.doc, differences) };
  } finally {
    await context.close();
  }
}

const tenth = (n: number) => Math.round(n * 10) / 10;

function outermost(doc: Doc, list: Difference[]) {
  const ids = new Set(list.map(({ id }) => id));
  return list.filter(({ id }) => {
    for (let at = doc.nodes.get(id)!.parent; at; at = at.parent) if (ids.has(at.id)) return false;
    return true;
  });
}

/** Where every layer is, from the corner of what's drawn. */
function measured(node: N) {
  const out = new Map<string, number[]>();
  const tops = node.type === "PAGE" ? kidsOf(node) : [node];
  tops.forEach((top) => settle(topOf(top)));
  const all = tops.map((top) => pageBox(top));
  const [l, t] = [Math.min(...all.map((b) => b.x)), Math.min(...all.map((b) => b.y))];
  const walk = (at: N) => {
    const box = pageBox(at);
    out.set(at.id, [box.x - l, box.y - t, box.width, box.height]);
    kidsOf(at).forEach(walk);
  };
  tops.forEach(walk);
  return out;
}

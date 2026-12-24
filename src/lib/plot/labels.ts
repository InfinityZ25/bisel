import { still } from "../flip.js";
import { reword } from "../reword.js";
import { askWrite } from "./frame.js";

/*
 * Words that stand beside a drawing and move with it: figures of a scale, names
 * at the ends of lines. They're text on the page and not on the canvas, so they
 * can be read by a browser, enlarged and coloured by the reader; and they're
 * kept outside React, which would be asked to draw them sixty times a second.
 */

export type Label = {
  /** Who it is: the same one keeps its element, and glides instead of being made again. */
  key: string;
  text: string;
  /** Where, in pixels from the top left corner of what holds them. */
  x: number;
  y: number;
  /** Which part of the words is there. */
  align?: "start" | "middle" | "end";
  /** Its colour, when it isn't what's set around it. */
  color?: string;
  /** Beside its words, a stroke of this colour: the line they belong to. */
  mark?: string;
  /** Anything a style wants to know: data-kind. */
  kind?: string;
  /** A second thing it says, quieter and after the first: a figure after a name. A style says whether beside it or under it. */
  after?: string;
};

export type Labels = {
  /** Shows these and no others. Those that come and go fade, unless `quiet`. */
  set: (labels: readonly Label[], quiet?: boolean) => void;
  /** Where one that's on its way out belongs by now, so it leaves with the drawing and not over it. */
  leaving: (place: (key: string) => { x: number; y: number } | null) => void;
  clear: () => void;
};

const shift = { start: "", middle: " translateX(-50%)", end: " translateX(-100%)" };
type Shown = { element: HTMLElement; text: string; after: string; x: number; y: number; at: string; look: string; align: NonNullable<Label["align"]>; gone: ReturnType<typeof setTimeout> | null };

/** Labels in an element, which has to be positioned. What it holds already, by data-key, is taken over: that's how they can be in the page before it wakes. */
export function createLabels(host: HTMLElement): Labels {
  const shown = new Map<string, Shown>();
  /** Those that aren't needed wait here. An element that comes into the page or leaves it has the browser look at every :has() there is. */
  const spare: HTMLElement[] = [];
  for (const element of host.querySelectorAll<HTMLElement>(":scope > [data-key]")) shown.set(element.dataset.key!, { element, text: element.textContent, after: element.dataset.after ?? "", x: Number.NaN, y: Number.NaN, at: "", look: "", align: (element.dataset.align as Shown["align"]) ?? "start", gone: null });
  const place = (one: Shown, x: number, y: number) => {
    // Most of them stand still, and writing down where costs more than seeing that.
    if (one.x === x && one.y === y) return;
    one.x = x;
    one.y = y;
    const at = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)${shift[one.align]}`;
    if (at !== one.at) one.element.style.transform = one.at = at;
  };
  const write = (next: readonly Label[], quiet: boolean) => {
    const now = new Set<string>();
    for (const { key, text, x, y, align = "start", color = "", mark = "", kind = "", after = "" } of next) {
      now.add(key);
      let one = shown.get(key);
      if (!one) {
        const element = spare.pop() ?? document.createElement("div");
        shown.set(key, (one = { element, text: element.textContent, after: "", x: Number.NaN, y: Number.NaN, at: "", look: "", align, gone: null }));
        element.toggleAttribute("data-enter", !quiet);
        delete element.dataset.leave;
        delete element.dataset.after;
        element.style.display = "";
        if (!element.isConnected) {
          element.className = "bisel-label";
          host.append(element);
        }
      } else if (one.gone) {
        clearTimeout(one.gone);
        one.gone = null;
        delete one.element.dataset.leave;
      }
      if (one.align !== align) {
        one.align = align;
        one.x = Number.NaN;
      }
      if (one.text !== text) reword(one.element, (one.text = text));
      if (one.after !== after) {
        if (after) one.element.dataset.after = after;
        else delete one.element.dataset.after;
        one.after = after;
      }
      const look = `${color}|${mark}|${kind}|${align}`;
      if (one.look !== look) {
        one.look = look;
        one.element.style.color = color;
        one.element.style.setProperty("--mark", mark);
        one.element.toggleAttribute("data-mark", Boolean(mark));
        one.element.dataset.kind = kind;
        one.element.dataset.align = align;
      }
      // The page may have put it in per cents, before anybody knew how wide it would be.
      if (one.element.style.left) one.element.style.left = one.element.style.top = "";
      place(one, x, y);
    }
    for (const [key, one] of shown) {
      if (now.has(key) || one.gone) continue;
      const remove = () => {
        one.element.style.display = "none";
        spare.push(one.element);
        shown.delete(key);
      };
      if (quiet) remove();
      else {
        one.element.dataset.leave = "";
        one.gone = setTimeout(remove, 160);
      }
    }
  };
  return {
    set: (next, quiet = still()) => askWrite(() => write(next, quiet)),
    leaving: (where) => askWrite(() => {
      for (const [key, one] of shown) {
        const to = one.gone && where(key);
        if (to) place(one, to.x, to.y);
      }
    }),
    clear() {
      for (const one of shown.values()) {
        if (one.gone) clearTimeout(one.gone);
        one.element.remove();
      }
      spare.splice(0).forEach((element) => element.remove());
      shown.clear();
    },
  };
}

const safe = (text: string) => text.replace(/[&<>"]/g, (letter) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[letter]!);
/** The same labels as text for the server, placed in per cents of a size nobody knows yet. createLabels takes them over. */
export function labelsHtml(labels: readonly (Pick<Label, "key" | "text" | "align" | "kind" | "after"> & { left: string; top: string })[]): string {
  return labels.map(({ key, text, align = "start", kind = "", after, left, top }) => `<div class="bisel-label" data-key="${safe(key)}"${after ? ` data-after="${safe(after)}"` : ""} data-align="${align}" data-kind="${safe(kind)}" style="left:${left};top:${top}${align === "start" ? "" : `;transform:${shift[align].trim()}`}">${safe(text)}</div>`).join("");
}

export type Word = {
  key: string;
  /** What it belongs to, in pixels along, and how wide its words are. */
  at: number;
  width: number;
  /** Of two that would touch, the weightier stays. Of two that weigh the same, the first. */
  weight?: number;
  /** As far as it may slide to stay in view: the end of the stretch it names. */
  until?: number;
};
/** Where words have gone: `x` is where they begin, or where they end when they're `before` what they belong to. */
export type Placed = { x: number; lane: number; before: boolean };
/**
 * Words along a line that keep out of each other's way: each in the first of
 * a few lanes where it touches nobody, sliding in from an edge if what it names
 * goes past it, and before its place where there's no room after it. Those that find no room are left out, and come when one gets
 * closer.
 */
export function placeWords(all: readonly Word[], size: number, { lanes = 2, gap = 10 }: { lanes?: number; gap?: number } = {}): Map<string, Placed> {
  const taken: { from: number; to: number }[][] = Array.from({ length: lanes }, () => []);
  const placed = new Map<string, Placed>();
  const order = all.map((word, index) => ({ word, index })).sort((one, other) => (other.word.weight ?? 0) - (one.word.weight ?? 0) || one.index - other.index);
  for (const { word } of order) {
    const { key, at, width, until = at } = word;
    // Out of view, or in it but with no room for the words.
    if (until < 0 || at > size || width > size) continue;
    let x = Math.max(0, at);
    // A stretch takes its words along until its own end pushes them out.
    if (until > at) x = Math.min(x, Math.max(at, until - width));
    if (x + width < 0) continue;
    const before = x + width > size;
    if (before) x = Math.min(Math.max(at, 0) + 7, size) - width;
    if (x < 0) continue;
    const lane = taken.findIndex((others) => others.every((other) => x + width + gap <= other.from || x >= other.to + gap));
    if (lane < 0) continue;
    taken[lane].push({ from: x, to: x + width });
    placed.set(key, { x: before ? x + width : x, lane, before });
  }
  return placed;
}

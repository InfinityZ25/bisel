/* The rows of the list, as things on the screen. */
import { springEasing } from "@bisel/react";

import { still } from "./hand.js";

/** Towards the folders, or the other way: into later. */
export type Way = "start" | "end";
const sign = (way: Way) => (way === "start" ? -1 : 1);

export const listScroller = () => document.querySelector<HTMLElement>("[data-list]");
export const rowOf = (id: string) => listScroller()?.querySelector<HTMLElement>(`[data-row="${CSS.escape(id)}"]:not([data-leaving])`) ?? null;
const showRow = (id: string) => rowOf(id)?.scrollIntoView({ block: "nearest" });
export const focusRow = (id: string) => {
  rowOf(id)?.querySelector<HTMLElement>("[data-open]")?.focus({ preventScroll: true });
  showRow(id);
};
let next = 0;
let writing = false;
/** Whoever goes on to write before the row has had the focus keeps it, or their words would be taken for keys. */
export const goneToWrite = () => {
  writing = true;
};
/** Once the list has been drawn with it. Only the last one asked for: an earlier key's row would scroll the list away from it. */
export const focusRowSoon = (id: string) => {
  cancelAnimationFrame(next);
  writing = false;
  next = requestAnimationFrame(() => (writing ? showRow(id) : focusRow(id)));
};

const inSight = (row: HTMLElement, scroller: HTMLElement) => {
  const [box, view] = [row.getBoundingClientRect(), scroller.getBoundingClientRect()];
  return box.bottom > view.top && box.top < view.bottom;
};

/** Rows about to go are carried off the way of what happened to them, while the list closes up behind. */
export function carryOff(ids: string[], way: Way) {
  const scroller = listScroller();
  const layer = scroller?.querySelector<HTMLElement>("[data-layer]");
  if (!scroller || !layer || still()) return;
  for (const id of ids) {
    const row = rowOf(id);
    if (!row || !inSight(row, scroller)) continue;
    const [box, from] = [row.getBoundingClientRect(), layer.getBoundingClientRect()];
    const copy = row.cloneNode(true) as HTMLElement;
    copy.querySelectorAll("[id]").forEach((node) => node.removeAttribute("id"));
    copy.removeAttribute("data-row");
    const holder = document.createElement("ul");
    holder.append(copy);
    holder.inert = true;
    holder.setAttribute("aria-hidden", "true");
    Object.assign(holder.style, { position: "absolute", top: `${box.top - from.top}px`, left: `${box.left - from.left}px`, width: `${box.width}px`, height: `${box.height}px`, pointerEvents: "none" });
    layer.append(holder);
    // The list fades out what it loses where it stood. This one isn't there any more.
    row.style.visibility = "hidden";
    const leave = holder.animate([{ translate: "0 0", opacity: 1 }, { opacity: 1, offset: 0.4 }, { translate: `${sign(way) * 100}% 0`, opacity: 0 }], { duration: 300, easing: "cubic-bezier(0.32, 0.72, 0, 1)", fill: "forwards" });
    const done = () => holder.remove();
    leave.finished.then(done, done);
  }
}

const returning = new Map<string, Way>();
/** Those that were taken back come in from where they went. Said before the list changes, done once it has. */
export const willReturn = (ids: string[], way: Way) => ids.forEach((id) => returning.set(id, way));
export function bringBack() {
  for (const [id, way] of returning) if (!still()) rowOf(id)?.animate([{ translate: `${sign(way) * 60}% 0` }, { translate: "0 0" }], { duration: 440, easing: springEasing });
  returning.clear();
}

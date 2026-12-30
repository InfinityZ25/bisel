/* Callouts and redlines, from where the layers really are and what was said of them. Nobody types a position or a number. */
import type { Part } from "../kit/define.ts";
import { type Box, type El, type Seen, type Text, ellipse, line, rect, text, use } from "../kit/el.ts";
import { file } from "../kit/file.ts";
import { dressOf } from "../kit/look.ts";
import { unfold } from "../kit/mount.ts";

const DOT = 22;

/** A number for each part, on the side it's told, with a line to the layer. */
export function callouts(seen: Seen, parts: Part[]): El[] {
  const whole = seen.find("Specimen")!;
  const placed = parts.map((part, i) => {
    const area = part.layer === "." ? whole : seen.find(`Specimen/${part.layer}`);
    if (!area) throw new Error(`The anatomy points at “${part.layer}”, and there's no layer called that in the drawing`);
    // Beside words, and into anything else.
    const words = part.layer !== "." && seen.said(`Specimen/${part.layer}`)?.el.kind === "text";
    return { part, words, n: i + 1, area, side: part.side ?? "bottom", cx: area.x + area.w / 2, cy: area.y + area.h / 2 };
  });
  const out: El[] = [];
  for (const side of ["top", "bottom", "left", "right"] as const) {
    const flat = side === "top" || side === "bottom";
    const own = placed.filter((one) => one.side === side).sort((a, b) => (flat ? a.cx - b.cx : a.cy - b.cy));
    // Numbers keep their distance, and the lines lean where they have to.
    let last = -Infinity;
    for (const one of own) {
      const along = Math.max(flat ? one.cx : one.cy, last + DOT + 14);
      last = along;
      const far = 34;
      const [x, y] = side === "top" ? [along, whole.y - far] : side === "bottom" ? [along, whole.y + whole.h + far] : side === "left" ? [whole.x - far, along] : [whole.x + whole.w + far, along];
      // To its edge, or a little into something large.
      const [dx, dy] = one.words ? [-8, 0] : [Math.min(8, one.area.w / 4), Math.min(8, one.area.h / 4)];
      const [ex, ey] = side === "top" ? [one.cx, one.area.y + dy] : side === "bottom" ? [one.cx, one.area.y + one.area.h - dy] : side === "left" ? [one.area.x + dx, one.cy] : [one.area.x + one.area.w - dx, one.cy];
      out.push(
        line([x, y], [ex, ey], { name: `Line ${one.n}`, stroke: "ink", strokeW: 1 }),
        ellipse({ name: `End ${one.n}`, w: 7, h: 7, at: [ex - 3.5, ey - 3.5], fill: "surface", stroke: "ink", strokeW: 1.5 }),
        use(".Number", { Number: String(one.n) }, { name: `Number ${one.n}`, at: [x - DOT / 2, y - DOT / 2] }),
      );
    }
  }
  return out;
}

const sides = (pad: Box["pad"]): (number | string)[] => (Array.isArray(pad) ? (pad.length === 2 ? [pad[0], pad[1], pad[0], pad[1]] : pad) : [pad ?? 0, pad ?? 0, pad ?? 0, pad ?? 0]);
const px = (value: number | string | undefined) => (typeof value === "string" ? (file.numbers.get(value)?.value ?? 0) : (value ?? 0));
/** To half a pixel, and what's large to a whole one: a line of words that's drawn larger isn't quite as many times as tall. */
const show = (n: number) => String(n > 24 ? Math.round(n) : Math.round(n * 2) / 2);

/** What's inside of it, and between: a tint over each, and its number under it. */
export function redlines(seen: Seen): El[] {
  const one = seen.said("Specimen");
  if (!one || one.el.kind !== "box") return [];
  const { el, area, zoom, kids } = one;
  const out: El[] = [];
  const tint = (name: string, x: number, y: number, w: number, h: number) => {
    if (w > 0.5 && h > 0.5) out.push(rect({ name, at: [x, y], w, h, fill: { colour: "highlight", share: 0.28 } }));
  };
  const under = (value: number, x: number) => {
    out.push(line([x, area.y + area.h + 4], [x, area.y + area.h + 14], { name: "Line", stroke: "highlight", strokeW: 1 }), text(show(value), { name: `${show(value)}`, size: "caption", weight: "title", color: "highlight-ink", align: "center", w: 40, at: [x - 20, area.y + area.h + 16] }));
  };
  const beside = (value: number, y: number) => {
    out.push(line([area.x + area.w + 4, y], [area.x + area.w + 14, y], { name: "Line", stroke: "highlight", strokeW: 1 }), text(show(value), { name: `${show(value)}`, size: "caption", weight: "title", color: "highlight-ink", at: [area.x + area.w + 20, y - 9] }));
  };
  const [top, right, bottom, left] = sides(el.pad).map((value) => px(value) * zoom) as [number, number, number, number];
  const across = el.flow === "row";
  if (across) {
    // From one edge to the first thing, and from the last to the other.
    if (left) {
      tint("Side", area.x, area.y, left, area.h);
      under(left / zoom, area.x + left / 2);
    }
    if (right) {
      tint("Side", area.x + area.w - right, area.y, right, area.h);
      under(right / zoom, area.x + area.w - right / 2);
    }
  } else {
    if (left) {
      tint("Side", area.x, area.y + top, left, area.h - top - bottom);
      under(left / zoom, area.x + left / 2);
    }
    if (right) tint("Side", area.x + area.w - right, area.y + top, right, area.h - top - bottom);
    if (top) {
      tint("Top", area.x, area.y, area.w, top);
      beside(top / zoom, area.y + top / 2);
    }
    if (bottom) {
      tint("Bottom", area.x, area.y + area.h - bottom, area.w, bottom);
      beside(bottom / zoom, area.y + area.h - bottom / 2);
    }
  }
  const flowing = kids.filter((kid) => !("at" in kid.el && kid.el.at));
  flowing.slice(1).forEach((kid, i) => {
    const before = flowing[i]!.area;
    if (across) {
      const [from, to] = [before.x + before.w, kid.area.x];
      if (to - from < 0.5 || el.justify === "between") return;
      tint("Gap", from, area.y + top, to - from, area.h - top - bottom);
      under((to - from) / zoom, (from + to) / 2);
    } else {
      const [from, to] = [before.y + before.h, kid.area.y];
      if (to - from < 0.5) return;
      tint("Gap", area.x + left, from, area.w - left - right, to - from);
      beside((to - from) / zoom, (from + to) / 2);
    }
  });
  // How tall it is, on the left.
  const x = area.x - 18;
  out.push(
    line([x, area.y], [x, area.y + area.h], { name: "Height", stroke: "highlight", strokeW: 1, cap: "NONE" }),
    line([x - 4, area.y], [x + 4, area.y], { name: "Height, top", stroke: "highlight", strokeW: 1, cap: "NONE" }),
    line([x - 4, area.y + area.h], [x + 4, area.y + area.h], { name: "Height, bottom", stroke: "highlight", strokeW: 1, cap: "NONE" }),
    text(show(area.h / zoom), { name: "Height, in pixels", size: "caption", weight: "title", color: "highlight-ink", align: "end", w: 44, at: [x - 52, area.y + area.h / 2 - 9] }),
  );
  return out;
}

export type Fact = [what: string, value: string, token: string];

/** The same as a list, with what each is called. */
export function facts(el: El): Fact[] {
  const root = el.kind === "use" ? unfold(el) : el.kind === "box" ? el : null;
  if (!root) return [];
  const out: Fact[] = [];
  const add = (what: string, value: Box["gap"] | Box["w"], folder: string) => {
    if (value === undefined || value === "hug" || value === "fill" || px(value) === 0) return;
    out.push([what, show(px(value)), typeof value === "string" ? value : file.numbers.has(`${folder}/${value}`) ? `${folder}/${value}` : ""]);
  };
  add("Height", root.h ?? root.minH, "control");
  // A component's own width is only where it starts from.
  if (el.kind !== "use") add("Width", root.w, "control");
  const [top, right, bottom, left] = sides(root.pad) as [number, number, number, number];
  if (left === right) add("Left and right", left, "space");
  else {
    add("Left", left, "space");
    add("Right", right, "space");
  }
  if (top === bottom) add("Above and below", top, "space");
  else {
    add("Above", top, "space");
    add("Below", bottom, "space");
  }
  if (root.justify !== "between" && root.kids.length > 1) add("Between", root.gap, "space");
  const radius = root.radius ?? (root.depth ? dressOf(root.depth).radius : undefined);
  if (radius && !Array.isArray(radius)) {
    const name = typeof radius === "string" ? `corner/${radius}` : "";
    const value = name ? px(name) : px(radius);
    out.push(["Corners", value > 500 ? "Round" : show(value), name]);
  }
  const words = walk(root).find((one): one is Text => one.kind === "text");
  if (words) {
    const style = file.texts.get(words.mono ? `code/${words.size ?? "body"}` : `${words.size ?? "body"}/${words.weight ?? "own"}`);
    if (style) out.push(["Words", `${style.fontSize} on ${style.lineHeight.unit === "PIXELS" ? style.lineHeight.value : "auto"}`, style.name]);
  }
  const drawn = walk(root).find((one) => one.kind === "icon");
  if (drawn?.kind === "icon") out.push(["Icon", show(drawn.size ?? 16), `icon/${drawn.size ?? 16}`]);
  return out;
}
export const walk = (el: El): El[] => [el, ...("kids" in el ? el.kids.flatMap(walk) : [])];

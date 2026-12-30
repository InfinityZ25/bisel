/*
 * An SVG, turned into layers. Figma makes a frame of it, a group for each <g>
 * that says something, and a vector for each shape, all with constraints that
 * scale, so an icon grows with its frame. [guide: Icons — import the SVG]
 *
 * What this doesn't read, it says so: text, images, filters, masks and clips.
 */
import { type Rgba, colour } from "./colours.ts";
import { type Doc, N } from "./document.ts";
import { no, notSimulated } from "./errors.ts";
import { IDENTITY, type Matrix, type Piece, bounds, ellipse, pieces, rectangle, times, transformed, written } from "./paths.ts";
import { insert, wrap } from "./tree.ts";

interface Tag {
  name: string;
  has: Record<string, string>;
  kids: Tag[];
}

const failed = () => no("Failed to convert SVG file");

/** A reader of XML that knows as much of it as an SVG has. */
function parse(text: string): Tag {
  const top: Tag = { name: "", has: {}, kids: [] };
  const open: Tag[] = [top];
  const token = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[[\s\S]*?\]\]>|<!DOCTYPE[^>]*>|<\/\s*([\w:.-]+)\s*>|<([\w:.-]+)((?:\s+[\w:.-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|<|[^<]+/g;
  for (const found of text.matchAll(token)) {
    const [all, close, name, attributes, empty] = found;
    if (all === "<") failed();
    if (close) {
      if (open.length < 2 || open.pop()!.name !== close) failed();
    } else if (name) {
      const has: Record<string, string> = {};
      for (const [, key, a, b] of attributes!.matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) has[key!] = (a ?? b ?? "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
      const tag = { name, has, kids: [] };
      open.at(-1)!.kids.push(tag);
      if (!empty) open.push(tag);
    }
  }
  if (open.length !== 1) failed();
  return top.kids.find((tag) => tag.name === "svg") ?? failed();
}

/** What's handed down from a tag to those in it. */
const HANDED = ["fill", "stroke", "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-miterlimit", "stroke-dasharray", "fill-rule", "fill-opacity", "stroke-opacity", "color", "clip-rule"];
type Look = Record<string, string>;

function lookOf(tag: Tag, from: Look): Look {
  const out: Look = { ...from };
  const own: Look = { ...tag.has };
  for (const part of (tag.has.style ?? "").split(";")) {
    const [key, ...value] = part.split(":");
    if (key?.trim() && value.length) own[key.trim()] = value.join(":").trim();
  }
  for (const key of HANDED) if (own[key] !== undefined && own[key] !== "inherit") out[key] = own[key]!;
  out.opacity = own.opacity ?? "1";
  out.display = own.display ?? "";
  return out;
}

function matrixOf(text: string | undefined): Matrix {
  let out: Matrix = IDENTITY;
  for (const [, how, list] of (text ?? "").matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
    const n = list!.split(/[\s,]+/).filter(Boolean).map(Number);
    const a = ((n[0] ?? 0) * Math.PI) / 180;
    let next: Matrix;
    if (how === "translate") next = [1, 0, 0, 1, n[0]!, n[1] ?? 0];
    else if (how === "scale") next = [n[0]!, 0, 0, n[1] ?? n[0]!, 0, 0];
    else if (how === "matrix") next = n as unknown as Matrix;
    else if (how === "skewX") next = [1, 0, Math.tan(a), 1, 0, 0];
    else if (how === "skewY") next = [1, Math.tan(a), 0, 1, 0, 0];
    else if (how === "rotate") {
      const turn: Matrix = [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0];
      next = n.length > 1 ? times(times([1, 0, 0, 1, n[1]!, n[2]!], turn), [1, 0, 0, 1, -n[1]!, -n[2]!]) : turn;
    } else return notSimulated(`transform ${how} in an SVG`);
    out = times(out, next);
  }
  return out;
}

const num = (text: string | undefined, or = 0) => (text === undefined ? or : parseFloat(text) || 0);

function shapeOf(tag: Tag): Piece[] | null {
  const { has } = tag;
  switch (tag.name) {
    case "path":
      return pieces(has.d ?? "");
    case "rect": {
      const [w, h] = [num(has.width), num(has.height)];
      const r = Math.min(num(has.rx ?? has.ry), w / 2, h / 2);
      return rectangle(w, h, [r, r, r, r], num(has.x), num(has.y));
    }
    case "circle":
    case "ellipse": {
      const [rx, ry] = tag.name === "circle" ? [num(has.r), num(has.r)] : [num(has.rx), num(has.ry)];
      return transformed(ellipse(rx * 2, ry * 2), [1, 0, 0, 1, num(has.cx) - rx, num(has.cy) - ry]);
    }
    case "line":
      return [
        { c: "M", p: [num(has.x1), num(has.y1)] },
        { c: "L", p: [num(has.x2), num(has.y2)] },
      ];
    case "polyline":
    case "polygon": {
      const n = (has.points ?? "").split(/[\s,]+/).filter(Boolean).map(Number);
      const out: Piece[] = [];
      for (let i = 0; i + 1 < n.length; i += 2) out.push({ c: i ? "L" : "M", p: [n[i]!, n[i + 1]!] });
      if (tag.name === "polygon") out.push({ c: "Z", p: [] });
      return out;
    }
    default:
      return null;
  }
}

/** Never drawn themselves. */
const ASIDE = new Set(["defs", "title", "desc", "metadata", "linearGradient", "radialGradient", "style", "symbol"]);
const UNREAD = new Set(["text", "image", "mask", "clipPath", "filter", "use", "foreignObject", "pattern", "marker"]);

export function fromSvg(doc: Doc, text: string): N {
  if (typeof text !== "string") no('Property "svg" failed validation: Expected string');
  const svg = parse(text);
  const ids = new Map<string, Tag>();
  const index = (tag: Tag) => {
    if (tag.has.id) ids.set(tag.has.id, tag);
    tag.kids.forEach(index);
  };
  index(svg);
  const box = (svg.has.viewBox ?? "").split(/[\s,]+/).filter(Boolean).map(Number);
  const [w, h] = [num(svg.has.width, box[2] ?? 100), num(svg.has.height, box[3] ?? 100)];
  if (!svg.has.width || !svg.has.height) doc.note("svg-size", "An SVG without a width and a height is as big as its viewBox");
  const fit: Matrix = box.length === 4 && box[2] && box[3] ? [Math.min(w / box[2], h / box[3]), 0, 0, Math.min(w / box[2], h / box[3]), 0, 0] : IDENTITY;
  if (box.length === 4 && box[2] && box[3]) {
    fit[4] = (w - box[2] * fit[0]) / 2 - box[0]! * fit[0];
    fit[5] = (h - box[3] * fit[3]) / 2 - box[1]! * fit[3];
  }
  const frame = new N(doc, "FRAME");
  frame.w = w;
  frame.h = h;
  frame.set("name", { v: svg.has.id ?? "Frame" });
  frame.set("fills", { v: [] });
  insert(doc.current, doc.current.kids.length, frame);

  const paint = (said: string, look: Look, opacity: number, ruler: { x: number; y: number; width: number; height: number }, m: Matrix): Record<string, unknown>[] => {
    if (said === "none") return [];
    const url = /^url\(\s*['"]?#([^)'"]+)/.exec(said)?.[1];
    if (url) return gradient(ids.get(url) ?? failed(), ids, opacity, ruler, m);
    const found: Rgba | null = said === "currentColor" ? (colour(look.color ?? "black") ?? null) : colour(said);
    if (!found) return notSimulated(`the colour ${said} in an SVG`);
    return [{ type: "SOLID", visible: true, opacity: found.a * opacity, blendMode: "NORMAL", color: { r: found.r, g: found.g, b: found.b }, boundVariables: {} }];
  };

  const walk = (tag: Tag, into: N, from: Look, m: Matrix) => {
    for (const kid of tag.kids) {
      if (ASIDE.has(kid.name)) continue;
      if (UNREAD.has(kid.name)) notSimulated(`<${kid.name}> in an SVG`);
      if (kid.has["clip-path"] || kid.has.mask || kid.has.filter) notSimulated("clips, masks and filters in an SVG");
      const look = lookOf(kid, from);
      if (look.display === "none") continue;
      const own = times(m, matrixOf(kid.has.transform));
      if (kid.name === "g" || kid.name === "a" || kid.name === "svg") {
        const before = into.kids.length;
        walk(kid, into, look, own);
        const made = into.kids.slice(before);
        if (made.length && (kid.has.id || look.opacity !== "1")) {
          const group = wrap("GROUP", made, into);
          group.set("name", { v: kid.has.id ?? "Group" });
          if (look.opacity !== "1") group.set("opacity", { v: num(look.opacity) });
        }
        continue;
      }
      const shape = shapeOf(kid);
      if (!shape) return notSimulated(`<${kid.name}> in an SVG`);
      if (!shape.length) continue;
      const list = transformed(shape, own);
      const at = bounds([list]);
      const scale = Math.sqrt(Math.abs(own[0] * own[3] - own[1] * own[2]));
      const node = new N(doc, "VECTOR");
      const moved = transformed(list, [1, 0, 0, 1, -at.x, -at.y]);
      const evenodd = look["fill-rule"] === "evenodd";
      const fills = paint(look.fill ?? "black", look, num(look["fill-opacity"], 1), bounds([shape]), IDENTITY);
      node.set("vectorPaths", { v: [{ windingRule: fills.length ? (evenodd ? "EVENODD" : "NONZERO") : "NONE", data: written(moved) }] });
      node.set("name", { v: kid.has.id ?? "Vector" });
      node.set("fills", { v: fills });
      const strokes = paint(look.stroke ?? "none", look, num(look["stroke-opacity"], 1), bounds([shape]), IDENTITY);
      node.set("strokes", { v: strokes });
      node.set("strokeWeight", { v: num(look["stroke-width"], 1) * scale });
      node.set("strokeCap", { v: { round: "ROUND", square: "SQUARE" }[look["stroke-linecap"] ?? ""] ?? "NONE" });
      node.set("strokeJoin", { v: { round: "ROUND", bevel: "BEVEL" }[look["stroke-linejoin"] ?? ""] ?? "MITER" });
      if (look["stroke-dasharray"] && look["stroke-dasharray"] !== "none") node.set("dashPattern", { v: look["stroke-dasharray"].split(/[\s,]+/).map((n) => Number(n) * scale) });
      if (look.opacity !== "1") node.set("opacity", { v: num(look.opacity) });
      node.set("constraints", { v: { horizontal: "SCALE", vertical: "SCALE" } });
      node.w = at.width;
      node.h = at.height;
      node.x = at.x;
      node.y = at.y;
      insert(into, into.kids.length, node);
    }
  };
  walk(svg, frame, lookOf(svg, { color: "black" }), times(fit, matrixOf(svg.has.transform)));
  return frame;
}

function gradient(tag: Tag, ids: Map<string, Tag>, opacity: number, box: { x: number; y: number; width: number; height: number }, _m: Matrix): Record<string, unknown>[] {
  const linear = tag.name === "linearGradient";
  if (!linear && tag.name !== "radialGradient") return notSimulated(`<${tag.name}> as a paint in an SVG`);
  const link = (tag.has.href ?? tag.has["xlink:href"])?.slice(1);
  const from = link ? ids.get(link) : undefined;
  const has = { ...from?.has, ...tag.has };
  const stops = (tag.kids.length ? tag : (from ?? tag)).kids.filter((kid) => kid.name === "stop");
  const onPage = has.gradientUnits === "userSpaceOnUse";
  const at = (text: string | undefined, or: number, axis: "x" | "y" | "r") => {
    const n = text === undefined ? or : text.endsWith("%") ? parseFloat(text) / 100 : Number(text);
    if (!onPage) return n;
    return axis === "x" ? (n - box.x) / (box.width || 1) : axis === "y" ? (n - box.y) / (box.height || 1) : n / (box.width || 1);
  };
  let to: Matrix;
  if (linear) {
    const [x1, y1, x2, y2] = [at(has.x1, 0, "x"), at(has.y1, 0, "y"), at(has.x2, 1, "x"), at(has.y2, 0, "y")];
    to = [x2 - x1, y2 - y1, -(y2 - y1), x2 - x1, x1 + (y2 - y1) / 2, y1 - (x2 - x1) / 2];
  } else {
    const [cx, cy, r] = [at(has.cx, 0.5, "x"), at(has.cy, 0.5, "y"), at(has.r, 0.5, "r")];
    const ry = onPage ? (r * (box.width || 1)) / (box.height || 1) : r;
    to = [2 * r, 0, 0, 2 * ry, cx - r, cy - ry];
  }
  if (has.gradientTransform) {
    if (onPage) return notSimulated("gradientTransform in user space in an SVG");
    to = times(matrixOf(has.gradientTransform), to);
  }
  // Figma's goes the other way: from the shape to the gradient.
  const d = to[0] * to[3] - to[1] * to[2] || 1e-9;
  const gradientTransform = [
    [to[3] / d, -to[2] / d, (to[2] * to[5] - to[3] * to[4]) / d],
    [-to[1] / d, to[0] / d, (to[1] * to[4] - to[0] * to[5]) / d],
  ];
  const gradientStops = stops.map((stop) => {
    const look: Look = { ...stop.has };
    for (const part of (stop.has.style ?? "").split(";")) {
      const [key, value] = part.split(":");
      if (key && value) look[key.trim()] = value.trim();
    }
    const c = colour(look["stop-color"] ?? "black") ?? { r: 0, g: 0, b: 0, a: 1 };
    const offset = look.offset ?? "0";
    return { position: Math.min(1, Math.max(0, offset.endsWith("%") ? parseFloat(offset) / 100 : Number(offset))), color: { ...c, a: c.a * num(look["stop-opacity"], 1) }, boundVariables: {} };
  });
  return [{ type: linear ? "GRADIENT_LINEAR" : "GRADIENT_RADIAL", visible: true, opacity, blendMode: "NORMAL", gradientTransform, gradientStops }];
}

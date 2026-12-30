/*
 * Draws a node as HTML: auto layout as flex, grids as grids, shadows as
 * shadows. The browser lays it all out by itself, so a picture is also a
 * second opinion on layout.ts: picture.ts compares the two.
 *
 * Every element has the id of its node in data-id.
 */
import { css } from "../colours.ts";
import { type N, CORNERS, SIDES, effectsOf, hasCorners, hasFill, hasSides, isFramed, isSeen, kept, kidsOf, nameOf, paintsFor, paintsOf, read } from "../document.ts";
import { fontFiles } from "../fonts.ts";
import { spreadLost } from "../inspect.ts";
import { type Axis, cells, columnsIn, crossGapOf, flowKids, flowOf, flows, isAbsolute, isGroup, lineCount, rowsIn, settle, sizing, turnedBox } from "../layout.ts";
import { shapeOfNode } from "../nodes.ts";
import { type Piece, rectangle, transformed, written } from "../paths.ts";
import { faceOf, lineOf, listOf, paragraphs, runsOf, say, spacingOf, typeset, wordsOf } from "../text.ts";
import { fillsOf } from "../texts.ts";
import { readFileSync } from "node:fs";

type Paint = Record<string, unknown>;
type Effect = Record<string, unknown>;
interface Colour {
  r: number;
  g: number;
  b: number;
  a?: number;
}

const px = (n: number) => `${Math.round(n * 1000) / 1000 || 0}px`;
const plain = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * A Figma blur of a radius falls off like a Gaussian of 0.43 times it, for
 * shadows and for blurs. CSS counts a shadow's blur as twice the Gaussian, and
 * blur() as the Gaussian itself. [pencil: scene-graph/blur, measured in Figma]
 */
const SPREAD_OUT = 0.43;

const MIX: Record<string, string> = { PASS_THROUGH: "normal", NORMAL: "normal", LINEAR_BURN: "color-burn", LINEAR_DODGE: "plus-lighter" };
const mixOf = (mode: unknown) => MIX[String(mode)] ?? String(mode).toLowerCase().replace(/_/g, "-");

// --- Paints ---

let count = 0;

const stopsOf = (paint: Paint) => (paint.gradientStops as { position: number; color: Required<Colour> }[]).map((stop) => ({ at: stop.position, color: stop.color }));

/** The other way round: from the gradient to the shape. */
function back(m: [number, number, number][]) {
  const [[a, c, e], [b, d, f]] = m as [[number, number, number], [number, number, number]];
  const det = a * d - b * c || 1e-9;
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

/** A gradient as something inside an <svg>, over the box of whatever has it. */
function svgGradient(paint: Paint, id: string) {
  const stops = stopsOf(paint)
    .map(({ at, color }) => `<stop offset="${at}" stop-color="${css(color)}" stop-opacity="${color.a ?? 1}"/>`)
    .join("");
  const m = back(paint.gradientTransform as [number, number, number][]).join(" ");
  if (paint.type === "GRADIENT_LINEAR") return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="0" gradientTransform="matrix(${m})">${stops}</linearGradient>`;
  return `<radialGradient id="${id}" cx=".5" cy=".5" r=".5" gradientTransform="matrix(${m})">${stops}</radialGradient>`;
}

/** What goes in `background`. */
function background(node: N, paint: Paint): string {
  if (paint.type === "SOLID") return css(paint.color as Colour);
  if (paint.type === "IMAGE") {
    const image = node.doc.images.get(String(paint.imageHash));
    if (!image) return "repeating-conic-gradient(#ddd 0 25%,#fff 0 50%) 0 0/16px 16px";
    const url = `url(data:${image.type};base64,${Buffer.from(image.bytes).toString("base64")})`;
    if (paint.scaleMode === "FIT") return `${url} center/contain no-repeat`;
    if (paint.scaleMode === "TILE") {
      const by = (paint.scalingFactor as number) ?? 1;
      return `${url} 0 0/${px(image.width * by)} ${px(image.height * by)}`;
    }
    if (paint.scaleMode === "CROP") {
      const [[a, , e], [, d, f]] = paint.imageTransform as [[number, number, number], [number, number, number]];
      return `${url} ${a >= 1 ? 0 : (e / (1 - a)) * 100}% ${d >= 1 ? 0 : (f / (1 - d)) * 100}%/${100 / a}% ${100 / d}% no-repeat`;
    }
    return `${url} center/cover no-repeat`;
  }
  if (paint.type === "GRADIENT_ANGULAR") {
    const [a, b, c, d, e, f] = back(paint.gradientTransform as [number, number, number][]) as [number, number, number, number, number, number];
    const at = (x: number, y: number) => [a * x + c * y + e, b * x + d * y + f] as const;
    const [cx, cy] = at(0.5, 0.5);
    const [ex, ey] = at(1, 0.5);
    const turn = (Math.atan2((ey - cy) * node.h, (ex - cx) * node.w) * 180) / Math.PI + 90;
    const stops = stopsOf(paint).map(({ at: where, color }) => `${css(color, color.a)} ${where * 100}%`);
    return `conic-gradient(from ${turn}deg at ${cx * 100}% ${cy * 100}%,${stops.join(",")})`;
  }
  if (paint.type === "GRADIENT_DIAMOND") node.doc.note("drawn-near", "A diamond gradient is drawn as a round one", node);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1" preserveAspectRatio="none">${svgGradient(paint, "g")}<rect width="1" height="1" fill="url(#g)"/></svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}") 0 0/100% 100%`;
}

const faint = (paint: Paint) => `${(paint.opacity as number) < 1 ? `opacity:${paint.opacity};` : ""}${paint.blendMode && paint.blendMode !== "NORMAL" ? `mix-blend-mode:${mixOf(paint.blendMode)};` : ""}`;

// --- Shapes ---

const cornersOf = (node: N) => (hasCorners(node.type) ? (CORNERS.map((key) => read(node, key)) as number[]) : [0, 0, 0, 0]);

/**
 * Smoothed corners. Figma's start further out and bend less: a CSS superellipse
 * that starts as far out and passes the diagonal where the round one did.
 */
function roundness(node: N, corners: number[], grow = 0) {
  if (corners.every((r) => !r)) return "";
  const smooth = (read(node, "cornerSmoothing") as number) ?? 0;
  const most = Math.min(node.w, node.h) / 2;
  const by = corners.map((r) => (r ? Math.max(0, r + grow) : 0));
  if (!smooth) return `border-radius:${by.map(px).join(" ")};`;
  const n = -1 / Math.log2(1 - (1 - Math.SQRT1_2) / (1 + smooth));
  return `border-radius:${by.map((r) => px(Math.min(most + grow, r * (1 + smooth)))).join(" ")};corner-shape:superellipse(${Math.log2(n).toFixed(3)});`;
}

const asPath = (list: Piece[]) => written(list);

/** A box is drawn by CSS, and everything else as an outline. */
const isBox = (node: N) => isFramed(node.type) || node.type === "RECTANGLE" || node.type === "SECTION" || (node.type === "ELLIPSE" && isWhole(node));
const isWhole = (node: N) => {
  const { startingAngle, endingAngle, innerRadius } = read(node, "arcData") as { startingAngle: number; endingAngle: number; innerRadius: number };
  return Math.abs(endingAngle - startingAngle) >= 2 * Math.PI - 1e-3 && !innerRadius;
};

/** The outline of a boolean's parts, each where it is. */
function partsOf(node: N): { d: string; rule: string }[] {
  if (node.type !== "BOOLEAN_OPERATION") return shapeOfNode(node).map(({ windingRule, list }) => ({ d: asPath(list), rule: windingRule }));
  return kidsOf(node)
    .filter((kid) => read(kid, "visible") !== false)
    .map((kid) => {
      const a = (-kid.turn * Math.PI) / 180;
      const at = (x: number, y: number): [number, number, number, number, number, number] => [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), x, y];
      const inner = kid.type === "BOOLEAN_OPERATION" ? kidsOf(kid).flatMap((k) => shapeOfNode(k).map((s) => transformed(s.list, [1, 0, 0, 1, k.x - kid.x, k.y - kid.y]))) : shapeOfNode(kid).map((s) => s.list);
      return { d: inner.map((list) => asPath(transformed(list, at(kid.x - node.x, kid.y - node.y)))).join(" "), rule: "NONZERO" };
    });
}

function strokeAttributes(node: N, wide: number) {
  const dash = read(node, "dashPattern") as number[];
  const cap = { ROUND: "round", SQUARE: "square" }[String(read(node, "strokeCap"))] ?? "butt";
  const join = { ROUND: "round", BEVEL: "bevel" }[String(read(node, "strokeJoin"))] ?? "miter";
  return `fill="none" stroke-width="${wide}" stroke-linecap="${cap}" stroke-linejoin="${join}" stroke-miterlimit="${read(node, "strokeMiterLimit")}"${dash.length ? ` stroke-dasharray="${dash.join(" ")}"` : ""}`;
}

/** An <svg> laid over the node, for what CSS has no shape for. */
function drawing(node: N): string {
  const parts = partsOf(node);
  const id = `s${++count}`;
  const defs: string[] = [];
  const inside: string[] = [];
  const how = node.type === "BOOLEAN_OPERATION" ? String(read(node, "booleanOperation")) : "";
  const paintOf = (paint: Paint) => {
    if (paint.type === "SOLID") return css(paint.color as Colour);
    if (paint.type === "GRADIENT_LINEAR" || paint.type === "GRADIENT_RADIAL") {
      const g = `g${++count}`;
      defs.push(svgGradient(paint, g));
      return `url(#${g})`;
    }
    node.doc.note("drawn-near", `A ${String(paint.type).toLowerCase()} paint on a ${node.type.toLowerCase()} is drawn as grey`, node);
    return "#bbb";
  };
  let clip = "";
  let shapes = parts;
  if (how === "SUBTRACT") {
    defs.push(`<mask id="${id}m" maskUnits="userSpaceOnUse" x="-9999" y="-9999" width="19998" height="19998"><rect x="-9999" y="-9999" width="19998" height="19998" fill="#fff"/>${parts.slice(1).map((p) => `<path d="${p.d}"/>`).join("")}</mask>`);
    clip = ` mask="url(#${id}m)"`;
    shapes = parts.slice(0, 1);
  } else if (how === "INTERSECT") {
    parts.slice(1).forEach((p, i) => defs.push(`<clipPath id="${id}c${i}"${i ? ` clip-path="url(#${id}c${i - 1})"` : ""}><path d="${p.d}"/></clipPath>`));
    if (parts.length > 1) clip = ` clip-path="url(#${id}c${parts.length - 2})"`;
    shapes = parts.slice(0, 1);
  } else if (how === "EXCLUDE") shapes = [{ d: parts.map((p) => p.d).join(" "), rule: "EVENODD" }];
  for (const paint of paintsOf(node, "fills").filter(isSeen)) {
    const fill = paintOf(paint);
    for (const { d, rule } of shapes) if (rule !== "NONE") inside.push(`<path d="${d}" fill="${fill}"${rule === "EVENODD" ? ' fill-rule="evenodd"' : ""} style="${faint(paint)}"/>`);
  }
  const wide = read(node, "strokeWeight") as number;
  const align = String(read(node, "strokeAlign"));
  for (const paint of wide ? paintsOf(node, "strokes").filter(isSeen) : []) {
    const colour = paintOf(paint);
    if (how === "UNION" && parts.length > 1) node.doc.note("drawn-near", "The stroke of a union is drawn round each of its parts", node);
    shapes.forEach(({ d, rule }, i) => {
      const open = rule === "NONE" || node.type === "LINE" || !/Z/.test(d);
      if (align === "CENTER" || open) inside.push(`<path d="${d}" stroke="${colour}" ${strokeAttributes(node, wide)} style="${faint(paint)}"/>`);
      else if (align === "INSIDE") {
        defs.push(`<clipPath id="${id}i${i}"><path d="${d}"/></clipPath>`);
        inside.push(`<path d="${d}" stroke="${colour}" clip-path="url(#${id}i${i})" ${strokeAttributes(node, wide * 2)} style="${faint(paint)}"/>`);
      } else {
        defs.push(`<mask id="${id}o${i}" maskUnits="userSpaceOnUse" x="-9999" y="-9999" width="19998" height="19998"><rect x="-9999" y="-9999" width="19998" height="19998" fill="#fff"/><path d="${d}"/></mask>`);
        inside.push(`<path d="${d}" stroke="${colour}" mask="url(#${id}o${i})" ${strokeAttributes(node, wide * 2)} style="${faint(paint)}"/>`);
      }
    });
  }
  return `<svg class="v" width="${Math.max(1, node.w)}" height="${Math.max(1, node.h)}">${defs.length ? `<defs>${defs.join("")}</defs>` : ""}<g${clip}>${inside.join("")}</g></svg>`;
}

// --- Edges ---

/** Strokes of a box. They lie over what it holds, as Figma draws them. */
function edges(node: N, corners: number[]): string {
  const paints = paintsOf(node, "strokes").filter(isSeen);
  if (!paints.length) return "";
  const sides = hasSides(node.type) ? (SIDES.map((key) => read(node, key)) as number[]) : [0, 0, 0, 0].fill(read(node, "strokeWeight") as number);
  if (sides.every((w) => !w)) return "";
  const align = String(read(node, "strokeAlign"));
  const out = align === "OUTSIDE" ? 1 : align === "CENTER" ? 0.5 : 0;
  const inset = `inset:${sides.map((w) => px(-w * out)).join(" ")};`;
  const grow = Math.max(...sides) * out;
  const dash = read(node, "dashPattern") as number[];
  const round = node.type === "ELLIPSE" ? "border-radius:50%;" : roundness(node, corners, grow);
  return paints
    .map((paint) => {
      if (dash.length) {
        const wide = Math.max(...sides);
        const off = align === "INSIDE" ? wide / 2 : align === "OUTSIDE" ? -wide / 2 : 0;
        const box = node.type === "ELLIPSE" ? shapeOfNode(node)[0]!.list : rectangle(Math.max(0, node.w - off * 2), Math.max(0, node.h - off * 2), corners.map((r) => (r ? Math.max(0, r - off) : 0)) as [number, number, number, number], off, off);
        return `<svg class="v" width="${Math.max(1, node.w)}" height="${Math.max(1, node.h)}"><path d="${asPath(box)}" stroke="${paint.type === "SOLID" ? css(paint.color as Colour) : "#888"}" ${strokeAttributes(node, wide)} style="${faint(paint)}"/></svg>`;
      }
      if (paint.type === "SOLID") return `<i style="${inset}${round}border:solid ${css(paint.color as Colour)};border-width:${sides.map(px).join(" ")};${faint(paint)}"></i>`;
      // A gradient round the edge: all of it, less the middle.
      return `<i style="${inset}${round}padding:${sides.map(px).join(" ")};background:${background(node, paint).replace(/"/g, "'")};mask:linear-gradient(#000 0 0) content-box exclude,linear-gradient(#000 0 0);${faint(paint)}"></i>`;
    })
    .join("");
}

// --- Effects ---

const colourOf = (effect: Effect) => {
  const c = effect.color as Colour;
  return css(c, c.a ?? 1);
};

interface Drawn {
  /** On the node itself. */
  own: string;
  /** Behind its fill. */
  behind: string;
  /** On its fill, under its stroke: a shape's inner shadows. */
  fill: string;
  /** Over everything in it: a frame's. */
  over: string;
}

function drawn(node: N, corners: number[]): Drawn {
  const out: Drawn = { own: "", behind: "", fill: "", over: "" };
  const list = effectsOf(node).filter((effect) => effect.visible !== false);
  if (!list.length) return out;
  const filters: string[] = [];
  const cast: string[] = [];
  const inner: string[] = [];
  const boxed = isBox(node) && node.type !== "SECTION" && (hasFill(node) || node.type === "RECTANGLE" || node.type === "ELLIPSE");
  const spreads = !spreadLost(node);
  const round = node.type === "ELLIPSE" ? "border-radius:50%;" : roundness(node, corners);
  for (const effect of list) {
    const blur = ((effect.radius as number) ?? 0) * SPREAD_OUT;
    const { x, y } = (effect.offset as { x: number; y: number }) ?? { x: 0, y: 0 };
    const spread = spreads ? ((effect.spread as number) ?? 0) : 0;
    switch (effect.type) {
      case "DROP_SHADOW":
        if (!boxed) filters.push(`drop-shadow(${px(x)} ${px(y)} ${px(blur)} ${colourOf(effect)})`);
        else if (effect.showShadowBehindNode || (effect.blendMode !== "NORMAL" && effect.blendMode !== "PASS_THROUGH")) {
          // Seen through the node as well, so it's a box of its own.
          const r = node.type === "ELLIPSE" ? "border-radius:50%;" : roundness(node, corners, spread);
          out.behind = `<i style="inset:${px(-spread)};translate:${px(x)} ${px(y)};background:${colourOf(effect)};${r}filter:blur(${px(blur)});mix-blend-mode:${mixOf(effect.blendMode)};${effect.showShadowBehindNode ? "" : "opacity:1;"}"></i>${out.behind}`;
        } else cast.unshift(`${px(x)} ${px(y)} ${px(blur * 2)} ${px(spread)} ${colourOf(effect)}`);
        break;
      case "INNER_SHADOW":
        if (!isBox(node)) {
          node.doc.note("not-drawn", `An inner shadow on a ${node.type.toLowerCase()} isn't drawn here`, node);
          break;
        }
        if (isFramed(node.type) && !hasFill(node)) {
          node.doc.note("not-drawn", "A frame without a fill gives its inner shadow to what it holds, which isn't drawn here", node);
          break;
        }
        inner.unshift(`inset ${px(x)} ${px(y)} ${px(blur * 2)} ${px(spread)} ${colourOf(effect)}`);
        break;
      case "LAYER_BLUR":
        if (effect.blurType === "PROGRESSIVE") node.doc.note("drawn-near", "A progressive blur is drawn even", node);
        filters.push(`blur(${px(blur)})`);
        break;
      case "BACKGROUND_BLUR":
        if (effect.blurType === "PROGRESSIVE") node.doc.note("drawn-near", "A progressive blur is drawn even", node);
        out.behind += `<i style="backdrop-filter:blur(${px(blur)});${round}"></i>`;
        break;
      case "GLASS": {
        // Its frost and the light on its edge. Nothing is bent. [typings: GlassEffect]
        node.doc.note("drawn-near", "Glass is drawn frosted, with light along its edge, and without bending what's behind it", node);
        const a = ((effect.lightAngle as number) * Math.PI) / 180;
        const [lx, ly] = [Math.cos(a), Math.sin(a)];
        const strong = effect.lightIntensity as number;
        out.behind += `<i style="backdrop-filter:blur(${px(blur)}) saturate(1.2);${round}"></i>`;
        out.over += `<i style="${round}box-shadow:inset ${px(lx * 1.5)} ${px(ly * 1.5)} 1px -0.5px rgb(255 255 255 / ${strong}),inset ${px(-lx * 1.5)} ${px(-ly * 1.5)} 1px -0.5px rgb(255 255 255 / ${strong * 0.6}),inset 0 0 ${px((effect.depth as number) / 2)} rgb(255 255 255 / ${strong * 0.15})"></i>`;
        break;
      }
      case "NOISE": {
        const size = 0.9 / Math.max(0.2, effect.noiseSize as number);
        const c = effect.color as Colour;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><filter id="n" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency="${size}" numOctaves="2" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 ${c.r} 0 0 0 0 ${c.g} 0 0 0 0 ${c.b} 0 0 0 ${8 * (effect.density as number) + 4} ${-4 - 2 * (1 - (effect.density as number))}"/></filter><rect width="256" height="256" filter="url(#n)"/></svg>`;
        node.doc.note("drawn-near", "Noise is drawn with other grains than Figma's", node);
        out.over += `<i style="${round}background:url('data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, "%27")}');opacity:${(c.a ?? 1) * ((effect.opacity as number) ?? 1)};mix-blend-mode:${mixOf(effect.blendMode)}"></i>`;
        break;
      }
      case "TEXTURE":
        node.doc.note("not-drawn", "Texture isn't drawn", node);
        break;
    }
  }
  if (cast.length) out.own += `box-shadow:${cast.join(",")};`;
  if (filters.length) out.own += `filter:${filters.join(" ")};`;
  if (inner.length) {
    if (isFramed(node.type)) out.over += `<i style="${round}box-shadow:${inner.join(",")}"></i>`;
    else out.fill = `box-shadow:${inner.join(",")};`;
  }
  return out;
}

// --- Words ---

const FAMILY = (family: string) => (/mono/i.test(family) ? "Geist Mono" : "Geist");

function words(node: N): string {
  const text = wordsOf(node);
  const runs = runsOf(node);
  const free = read(node, "textAutoResize") === "WIDTH_AND_HEIGHT";
  const set = typeset(node, free && typeset(node, null).width <= node.w + 0.01 ? null : node.w);
  const cut = read(node, "textTruncation") === "ENDING";
  const most = cut ? ((read(node, "maxLines") as number | null) ?? (read(node, "textAutoResize") === "NONE" ? Math.max(1, Math.floor((node.h + 0.5) / (set.lines[0]?.height ?? 1))) : null)) : null;
  const wrap = free && set.lines.length === paragraphs(text).length ? "pre" : "pre-wrap";
  let number = 0;
  const list = paragraphs(text).map(([start, end], p, all) => {
    const { look } = runs.find((run) => start < run.end) ?? runs.at(-1)!;
    const { type, indent } = listOf(node, look);
    number = type === "ORDERED" ? number + 1 : 0;
    let from = 0;
    const spans = runs
      .map((run) => {
        const [a, b] = [Math.max(from, start), Math.min(run.end, end)];
        from = run.end;
        return a < b || (start === end && a === b && run.end >= end) ? span(node, run.look, text.slice(a, b)) : "";
      })
      .join("");
    const gap = p < all.length - 1 ? (say(node, look, type === "NONE" ? "paragraphSpacing" : "listSpacing") as number) : 0;
    const wrapStyle = { BALANCE: "text-wrap:balance;", PRETTY: "text-wrap:pretty;" }[String(say(node, look, "textWrapStyle"))] ?? "";
    // In its own font as well: a line is as tall as its letters and the paragraph's together.
    const style = `font:${fontOf(node, look)};min-height:${px(lineOf(node, look))};${gap ? `margin-bottom:${px(gap)};` : ""}${indent ? `padding-left:${px(indent)};` : ""}${type === "NONE" && (say(node, look, "paragraphIndent") as number) ? `text-indent:${px(say(node, look, "paragraphIndent") as number)};` : ""}${wrapStyle}`;
    const ink = fillsOf(node, look).filter(isSeen).at(-1) as Paint | undefined;
    const mark = type === "NONE" ? "" : `<b style="width:${px(indent)};color:${ink?.type === "SOLID" ? css(ink.color as Colour, ink.opacity as number) : "inherit"}">${type === "ORDERED" ? `${number}.` : "•"}</b>`;
    return `<p style="${style}">${mark}${spans}</p>`;
  });
  const align = { CENTER: "center", RIGHT: "right", JUSTIFIED: "justify" }[String(read(node, "textAlignHorizontal"))];
  const down = { CENTER: "center", BOTTOM: "flex-end" }[String(read(node, "textAlignVertical"))];
  const style = `white-space:${most === 1 && cut ? "nowrap" : wrap};${align ? `text-align:${align};` : ""}`;
  const clamp = most && cut ? (most === 1 ? "overflow:hidden;" : `display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${most};overflow:hidden;`) : "";
  const trim = kept(node, "leadingTrim").v === "CAP_HEIGHT" ? "text-box:trim-both cap alphabetic;" : "";
  // The dots take the colour of the words they're after.
  const ink = cut ? fillsOf(node, runs.at(-1)!.look).filter(isSeen).at(-1) : undefined;
  const dots = ink?.type === "SOLID" ? `color:${css(ink.color as Colour, ink.opacity as number)};font:${fontOf(node, runs.at(-1)!.look)};` : "";
  return `<div class="t${most === 1 && cut ? " o" : ""}" style="${dots}${style}${down ? `align-self:${down};` : ""}${clamp}${trim}">${list.join("")}</div>`;
}

function fontOf(node: N, look: Parameters<typeof say>[1]) {
  const face = faceOf(node, look);
  return `${face.italic ? "italic " : ""}${face.weight} ${px(say(node, look, "fontSize") as number)}/${px(lineOf(node, look))} '${FAMILY(face.family)}'`;
}

function span(node: N, look: Parameters<typeof say>[1], text: string) {
  const spacing = spacingOf(node, look);
  const paints = fillsOf(node, look).filter(isSeen) as Paint[];
  const css_: string[] = [`font:${fontOf(node, look)}`];
  if (spacing) css_.push(`letter-spacing:${px(spacing)}`);
  const how = String(say(node, look, "textCase"));
  if (how !== "ORIGINAL") css_.push({ UPPER: "text-transform:uppercase", LOWER: "text-transform:lowercase", TITLE: "text-transform:capitalize", SMALL_CAPS: "font-variant-caps:small-caps", SMALL_CAPS_FORCED: "font-variant-caps:all-small-caps" }[how]!);
  const line = String(say(node, look, "textDecoration"));
  if (line !== "NONE") {
    css_.push(`text-decoration:${line === "UNDERLINE" ? "underline" : "line-through"}`);
    // The line may be of another colour, as heavy and as far as it's told. [typings: TextNode.textDecorationColor]
    const colour = (say(node, look, "textDecorationColor") as { value: unknown } | null)?.value;
    if (colour && typeof colour === "object") {
      const [shown] = paintsFor(node, [colour as Paint]);
      css_.push(`text-decoration-color:${css(shown!.color as Colour, shown!.opacity as number)}`);
    }
    for (const [field, said] of [["textDecorationThickness", "text-decoration-thickness"], ["textDecorationOffset", "text-underline-offset"]] as const) {
      const much = say(node, look, field) as { unit: string; value?: number } | null;
      if (much?.value !== undefined) css_.push(`${said}:${much.unit === "PIXELS" ? px(much.value) : `${much.value / 100}em`}`);
    }
  }
  const last = paints.at(-1);
  if (!last) css_.push("color:transparent");
  else if (last.type === "SOLID") css_.push(`color:${css(last.color as Colour, last.opacity as number)}`);
  else css_.push(`color:transparent;background:${background(node, last).replace(/"/g, "'")};-webkit-background-clip:text;background-clip:text`);
  const stroke = paintsOf(node, "strokes").filter(isSeen).at(-1);
  if (stroke?.type === "SOLID") css_.push(`-webkit-text-stroke:${px((read(node, "strokeWeight") as number) * (read(node, "strokeAlign") === "OUTSIDE" ? 2 : 1))} ${css(stroke.color as Colour, stroke.opacity as number)};paint-order:stroke fill`);
  return `<span style="${css_.join(";")}">${plain(text) || "&#8203;"}</span>`;
}

// --- Boxes in boxes ---

const JUSTIFY: Record<string, string> = { MIN: "flex-start", CENTER: "center", MAX: "flex-end", SPACE_BETWEEN: "space-between", SPACE_EVENLY: "space-evenly", SPACE_AROUND: "space-around", BASELINE: "baseline" };

/** The part of a node that holds others, and lays them out. */
function holder(node: N): string {
  const flow = flowOf(node);
  if (flow === "NONE") return "";
  const strokes = read(node, "strokesIncludedInLayout") && read(node, "strokeAlign") === "INSIDE" && paintsOf(node, "strokes").some(isSeen) ? (SIDES.map((key) => read(node, key)) as number[]) : [0, 0, 0, 0];
  const pad = ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"].map((key, i) => px((read(node, key) as number) + strokes[i]!)).join(" ");
  if (flow === "GRID") {
    const held = new Map<string, boolean>();
    for (const { kid, row, column, rows, columns } of cells(node)) {
      if (columns === 1 && sizing(kid, "H") !== "FILL") held.set(`c${column}`, true);
      if (rows === 1 && sizing(kid, "V") !== "FILL") held.set(`r${row}`, true);
    }
    const track = (axis: Axis) => (t: { type: string; value?: number }, i: number) => {
      const hugs = sizing(node, axis) === "HUG";
      if (t.type === "FIXED") return px(t.value ?? 0);
      if (t.type === "HUG" || hugs) return hugs || held.get(`${axis === "H" ? "c" : "r"}${i}`) ? "max-content" : "minmax(0,1fr)";
      return `minmax(0,${t.value ?? 1}fr)`;
    };
    return `display:grid;padding:${pad};gap:${px(read(node, "gridRowGap") as number)} ${px(read(node, "gridColumnGap") as number)};grid-template-columns:${columnsIn(node).map(track("H")).join(" ")};grid-template-rows:${rowsIn(node).map(track("V")).join(" ")};`;
  }
  const how = String(read(node, "primaryAxisAlignItems"));
  const gap = how.startsWith("SPACE") ? 0 : Math.max(0, read(node, "itemSpacing") as number);
  // One line that may wrap isn't quite one line in CSS: it's as tall as what's in it, and not as the row.
  const wraps = read(node, "layoutWrap") === "WRAP" && lineCount(node) > 1;
  const across = JUSTIFY[String(read(node, "counterAxisAlignItems"))]!;
  const cross = Math.max(0, crossGapOf(node));
  const lines = wraps ? `flex-wrap:wrap;align-content:${read(node, "counterAxisAlignContent") === "SPACE_BETWEEN" ? "space-between" : across};` : "";
  return `display:flex;flex-direction:${flow === "VERTICAL" ? "column" : "row"};${lines}gap:${flow === "VERTICAL" ? `${px(gap)} ${px(cross)}` : `${px(cross)} ${px(gap)}`};padding:${pad};justify-content:${JUSTIFY[how]};align-items:${across};`;
}

/** How a node is as big as it is, said to the browser. */
function sized(node: N, inFlow: boolean): string {
  const parent = node.parent!;
  if (!inFlow) return `width:${px(node.w)};height:${px(node.h)};`;
  const flow = flowOf(parent);
  const out: string[] = [];
  for (const axis of ["H", "V"] as const) {
    const how = sizing(node, axis);
    const [size, name] = axis === "H" ? [node.w, "width"] : [node.h, "height"];
    const [least, most] = axis === "H" ? [read(node, "minWidth"), read(node, "maxWidth")] : [read(node, "minHeight"), read(node, "maxHeight")];
    const along = (flow === "VERTICAL") === (axis === "V");
    const hugged = sizing(parent, axis) === "HUG";
    // Nothing gives way in Figma: what doesn't fit sticks out.
    if (along && flow !== "GRID" && !(how === "FILL" && !hugged)) out.push("flex:none;");
    if (how === "FIXED" || (how === "FILL" && hugged && flow !== "GRID")) {
      // What fills something that hugs is as big as we say, and stands at the start, as it would if it had been stretched.
      out.push(`${name}:${px(size)};${how === "FILL" && !along ? "align-self:flex-start;" : ""}`);
    }
    else if (how === "HUG") {
      // Words are as wide as we say, in whole pixels, as Figma's are.
      if (node.type === "TEXT") out.push(axis === "H" ? `width:${px(size)};` : read(node, "textAutoResize") === "WIDTH_AND_HEIGHT" ? `height:${px(size)};` : runsOf(node).some((run) => lineOf(node, run.look) % 1) ? `min-height:${px(size)};` : "");
      // With nothing in it to hug it keeps the size it has.
      else if (!flowKids(node).length) out.push(`${name}:${px(size)};`);
      else out.push(axis === "H" ? "width:max-content;" : "");
    } else if (flow === "GRID") out.push(axis === "H" ? "justify-self:stretch;" : "align-self:stretch;");
    else if (along) out.push(`flex:1 1 0;`);
    else out.push("align-self:stretch;");
    const floor = Math.max((least as number | null) ?? 0, how === "FILL" ? 1 : 0);
    if (floor) out.push(`min-${name}:${px(floor)};`);
    if (most !== null) out.push(`max-${name}:${px(most as number)};`);
  }
  return out.join("");
}

function place(node: N, inFlow: boolean, index: number, last: number): string {
  const parent = node.parent!;
  if (!inFlow) return "";
  const out: string[] = [];
  const flow = flowOf(parent);
  if (flow === "GRID") {
    const cell = cells(parent).find(({ kid }) => kid === node)!;
    const at = (how: unknown) => ({ CENTER: "center", MAX: "end" })[String(how)] ?? "start";
    out.push(`grid-area:${cell.row + 1}/${cell.column + 1}/span ${cell.rows}/span ${cell.columns};`);
    if (sizing(node, "H") !== "FILL") out.push(`justify-self:${at(read(node, "gridChildHorizontalAlign"))};`);
    if (sizing(node, "V") !== "FILL") out.push(`align-self:${at(read(node, "gridChildVerticalAlign"))};`);
  } else {
    // CSS has no gap under nothing, and Figma has: each comes over the one before.
    const gap = read(parent, "itemSpacing") as number;
    if (gap < 0 && index && !String(read(parent, "primaryAxisAlignItems")).startsWith("SPACE")) out.push(`margin-${flow === "VERTICAL" ? "top" : "left"}:${px(gap)};`);
  }
  if (read(parent, "itemReverseZIndex")) out.push(`z-index:${last - index};`);
  return out.join("");
}

/** What the browser is told about one node, with everything in it. */
export function draw(node: N, inFlow = false, index = 0, last = 0, origin = { x: 0, y: 0 }): string {
  settle(node);
  if (node.type === "SLICE") return "";
  const parent = node.parent;
  const turned = node.turn ? turnedBox(node) : null;
  const corners = cornersOf(node);
  const effects = drawn(node, corners);
  const style: string[] = [];
  if (inFlow && !turned) style.push(sized(node, true), place(node, true, index, last));
  else {
    style.push(sized(node, false));
    if (parent && !inFlow) style.push(`position:absolute;left:${px(node.x - origin.x)};top:${px(node.y - origin.y)};`);
  }
  if (turned) {
    style.push(`transform:rotate(${-node.turn}deg);transform-origin:0 0;`);
    if (inFlow) style.push(`position:absolute;left:${px(-turned.x)};top:${px(-turned.y)};`);
  }
  if (isBox(node)) style.push(node.type === "ELLIPSE" ? "border-radius:50%;" : roundness(node, corners));
  const opacity = read(node, "opacity") as number;
  if (opacity < 1) style.push(`opacity:${Math.round(opacity * 1e4) / 1e4};`);
  const mix = read(node, "blendMode");
  if (mix !== "PASS_THROUGH") style.push(mix === "NORMAL" ? "isolation:isolate;" : `mix-blend-mode:${mixOf(mix)};`);
  style.push(effects.own);

  let inner = effects.behind;
  if (isBox(node)) {
    const paints = paintsOf(node, "fills").filter(isSeen);
    paints.forEach((paint, i) => (inner += `<i class="f" style="background:${background(node, paint).replace(/"/g, "'")};${faint(paint)}${i === paints.length - 1 ? effects.fill : ""}"></i>`));
  }
  if (node.type === "TEXT") inner += words(node);
  else if (isBox(node) && (isFramed(node.type) || node.type === "SECTION")) {
    const clips = isFramed(node.type) && read(node, "clipsContent");
    inner += `<div class="c${clips ? " k" : ""}" style="${holder(node)}">${inside(node)}</div>`;
  } else if (node.type === "GROUP") inner += `<div class="c">${inside(node)}</div>`;
  else if (!isBox(node)) inner += drawing(node);
  if (isBox(node)) inner += edges(node, corners);
  inner += effects.over;
  const html = `<div class="n" data-id="${node.id}" data-name="${plain(nameOf(node))}" style="${style.join("")}">${inner}</div>`;
  if (!turned || !inFlow) return html;
  return `<div style="position:relative;flex:none;width:${px(turned.width)};height:${px(turned.height)};${place(node, true, index, last)}">${html}</div>`;
}

/** What a node holds, in order, with masks over whatever comes after them. */
function inside(node: N): string {
  const flowing = flows(node);
  const kids = kidsOf(node).filter((kid) => read(kid, "visible") !== false);
  const origin = isGroup(node) ? { x: node.x, y: node.y } : { x: 0, y: 0 };
  const count = kids.filter((kid) => !isAbsolute(kid)).length;
  let out = "";
  let open = 0;
  let index = 0;
  for (const kid of kids) {
    if (read(kid, "isMask") && !flowing) {
      const shapes = isBox(kid) || !isGroup(kid) ? shapeOfNode(kid) : [];
      if (!shapes.length || kid.type === "TEXT") node.doc.note("not-drawn", `A ${kid.type.toLowerCase()} used as a mask isn't drawn as one`, kid);
      const d = shapes.map(({ list }) => asPath(transformed(list, [1, 0, 0, 1, kid.x - origin.x, kid.y - origin.y]))).join(" ");
      out += `<div class="m" style="clip-path:path('${d}')">`;
      open++;
      continue;
    }
    const flow = flowing && !isAbsolute(kid);
    out += draw(kid, flow, flow ? index++ : 0, count, origin);
  }
  return out + "</div>".repeat(open);
}

// --- The page round it ---

const STYLE = `*{box-sizing:border-box}html{-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision}body{margin:0;font-synthesis:none}
.n{position:relative;display:grid;grid-template:minmax(0,1fr)/minmax(0,1fr)}.n>.c,.n>.t{grid-area:1/1}
i{position:absolute;inset:0;display:block;pointer-events:none}.f{border-radius:inherit;corner-shape:inherit}
.c{position:relative;min-width:0;min-height:0;border-radius:inherit;corner-shape:inherit}.k{overflow:hidden}.m{position:absolute;inset:0}
.v{position:absolute;left:0;top:0;overflow:visible;pointer-events:none}
.t{min-width:0;font-kerning:normal}.t p{margin:0;overflow-wrap:anywhere;position:relative}.o p{overflow:hidden;text-overflow:ellipsis}.t b{position:absolute;left:0;font-weight:inherit;text-align:right;padding-right:.5em}
.l{position:absolute;font:500 11px/16px Geist;white-space:pre;overflow:hidden;text-overflow:ellipsis;translate:0 -20px}`;

const fontFace = new Map<string, string>();

/** The fonts inside the page, so it can be opened anywhere. Only the ones it uses. */
function fontsFor(html: string) {
  let out = "";
  for (const [family, source] of [
    ["Geist", "@fontsource-variable/geist"],
    ["Geist Mono", "@fontsource-variable/geist-mono"],
  ] as const) {
    if (family === "Geist Mono" && !html.includes("'Geist Mono'")) continue;
    for (const italic of [false, true]) {
      if (italic && !html.includes("font:italic")) continue;
      for (const { part, path } of fontFiles(source, italic)) {
        if (part !== "latin" && !RANGES[part]?.test(html)) continue;
        const key = path;
        if (!fontFace.has(key)) fontFace.set(key, readFileSync(path).toString("base64"));
        out += `@font-face{font-family:'${family}';font-style:${italic ? "italic" : "normal"};font-weight:100 900;src:url(data:font/woff2;base64,${fontFace.get(key)}) format("woff2");${part === "latin" ? "" : `unicode-range:${SAID[part]};`}}\n`;
      }
    }
  }
  return out;
}
const RANGES: Record<string, RegExp> = { "latin-ext": /[\u0100-\u02ff\u1e00-\u1eff\u2c60-\u2c7f]/, cyrillic: /[\u0400-\u04ff]/, "cyrillic-ext": /[\u0460-\u052f\u1c80-\u1c8a]/, vietnamese: /[\u1ea0-\u1ef9\u0102\u0103\u01a0\u01a1\u01af\u01b0\u20ab]/, symbols2: /[\u2000-\u2bff]/ };
const SAID: Record<string, string> = { "latin-ext": "U+0100-02FF,U+1E00-1E9F,U+2C60-2C7F", cyrillic: "U+0400-045F,U+0490-0491,U+04B0-04B1", "cyrillic-ext": "U+0460-048F,U+0492-04AF,U+04B2-052F", vietnamese: "U+0102-0103,U+01A0-01A1,U+01AF-01B0,U+1EA0-1EF9,U+20AB", symbols2: "U+2190-21FF,U+2300-23FF,U+2500-27BF" };

export interface Look {
  /** Names over what lies on the page, as in Figma. */
  labels?: boolean;
  /** Room round it, in pixels. */
  margin?: number;
  /** What it lies on. The page's own colour for a page, and nothing for a node. */
  ground?: string;
}

/** A page of HTML with the node on it, that needs nothing else. */
export function page(node: N, { labels = node.type === "PAGE", margin = node.type === "PAGE" ? 64 : 0, ground }: Look = {}): string {
  count = 0;
  let inner: string;
  let size: { width: number; height: number };
  if (node.type === "PAGE") {
    const tops = kidsOf(node).filter((kid) => read(kid, "visible") !== false);
    tops.forEach(settle);
    const boxes = tops.map((kid) => {
      const box = turnedBox(kid);
      return { x: kid.x + box.x, y: kid.y + box.y, r: kid.x + box.x + box.width, b: kid.y + box.y + box.height };
    });
    const [l, t] = [Math.min(0, ...boxes.map((b) => b.x)), Math.min(0, ...boxes.map((b) => b.y))].map((n, i) => (boxes.length ? Math.min(...boxes.map((b) => (i ? b.y : b.x))) : n)) as [number, number];
    size = { width: Math.max(1, ...boxes.map((b) => b.r - l)), height: Math.max(1, ...boxes.map((b) => b.b - t)) };
    const paper = groundOf(node);
    ground ??= paper;
    const dark = isDark(paper);
    inner = tops.map((kid) => draw(kid, false, 0, 0, { x: l, y: t }) + (labels ? `<div class="l" style="left:${px(kid.x - l)};top:${px(kid.y - t)};max-width:${px(Math.max(32, kid.w))};color:${kid.type === "COMPONENT_SET" || kid.type === "COMPONENT" ? "#9747ff" : dark ? "#ddd" : "#666"}">${plain(nameOf(kid))}</div>` : "")).join("");
  } else {
    settle(node);
    const box = turnedBox(node);
    size = { width: box.width, height: box.height };
    inner = draw(node, false, 0, 0, { x: node.x + box.x, y: node.y + box.y });
  }
  const body = `<div id="stage" style="position:relative;width:${px(size.width + margin * 2)};height:${px(size.height + margin * 2)};${ground ? `background:${ground};` : ""}"><div style="position:absolute;left:${margin}px;top:${margin}px;width:${px(size.width)};height:${px(size.height)}">${inner}</div></div>`;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>${plain(nameOf(node))}</title><style>${fontsFor(body)}${STYLE}</style><body>${body}</body></html>`;
}

function groundOf(node: N) {
  const [paint] = paintsFor(node, read(node, "backgrounds") as Paint[]);
  return paint?.type === "SOLID" ? css(paint.color as Colour, paint.opacity as number) : "#f5f5f5";
}
const isDark = (said: string) => {
  const [r, g, b] = (said.match(/\d+/g) ?? ["255", "255", "255"]).map(Number) as [number, number, number];
  return r * 0.3 + g * 0.6 + b * 0.1 < 110;
};

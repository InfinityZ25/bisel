/*
 * From a tree of what's said to Figma's layers.
 *
 * It looks for each layer before it makes one: the same kind with the same
 * name in the same place is the same layer, and is only told what has changed.
 * So a component keeps its layers, and whoever changed something in an
 * instance of it still has that after the next run.
 */
import { isRef, type Def, type PropRef } from "./define.ts";
import type { Area, Box, Dressed, El, Icon, Num, Placed, Seen, Shape, Text, Use } from "./el.ts";
import { type Scheme, breathe, count, file, missing, put, round, same } from "./file.ts";
import { type Ctx, alias, depthStyle, dressOf, effects, enlarged, faceStyle, hasStyle, number, paints, solid } from "./look.ts";
import { boundsOf, moved } from "./path.ts";
import { type Built, ensure, keyIn, mainOf, retire, valuesFor } from "./component.ts";
import { iconNamed } from "./icons.ts";

/** A layer that has to follow one of its component's properties, once there are any. */
export interface Tied {
  node: SceneNode;
  field: "characters" | "visible" | "mainComponent";
  prop: string;
}

export interface Where extends Ctx {
  /** The component that's being made, if it is one. */
  component?: ComponentNode;
  tied?: Tied[];
  /** What the properties say in a drawing that isn't an instance. */
  values?: Record<string, string | boolean>;
  slots?: Record<string, El[]>;
  /** Whose slots those are. */
  outer?: Where;
  /** What whoever uses it says of the components inside. */
  within?: Record<string, Record<string, string | boolean>>;
}

export interface Mounted {
  el: El;
  node: SceneNode;
  zoom: number;
  kids: Mounted[];
}

type Framed = FrameNode | ComponentNode | InstanceNode | SlotNode;
type Parent = FrameNode | ComponentNode | SlotNode;

/** Whether an instance would do, or it has to be drawn: larger than it is, or in the dark where a collection has one mode. */
const isLive = (where: Where) => where.zoom === 1 && (where.scheme === "light" || !!file.modes?.dark);

const said = (value: string | PropRef, where: Where) => String(isRef(value) ? (where.values?.[value.prop] ?? value.value) : value);

// --- Binding ---

function bind(node: SceneNode, field: VariableBindableNodeField, variable: Variable | null) {
  const now = (node.boundVariables as Record<string, VariableAlias | undefined> | undefined)?.[field];
  if (now?.id === variable?.id) return;
  (node as FrameNode).setBoundVariable(field, variable);
}
function measure(node: SceneNode, field: VariableBindableNodeField, value: Num, where: Where, folder?: "space" | "icon") {
  const { value: plain, variable } = number(value, where, folder);
  if (variable) bind(node, field, variable);
  else put(node as unknown as Record<string, number>, field, plain);
}

// --- What it looks like ---

async function dress(node: Framed | Exclude<SceneNode, InstanceNode>, el: Dressed & { clip?: boolean }, where: Where) {
  const it = node as FrameNode;
  const brought = el.depth ? dressOf(el.depth) : {};
  const fill = el.fill === undefined ? (brought.fill ?? null) : el.fill;
  if (fill && typeof fill === "object" && "face" in fill && where.zoom === 1) {
    const style = faceStyle(fill.face, where);
    if (it.fillStyleId !== style.id) await it.setFillStyleIdAsync(style.id);
  } else {
    if (typeof it.fillStyleId === "string" && it.fillStyleId) await it.setFillStyleIdAsync("");
    put(it, "fills", fill ? paints(fill, where) : []);
  }
  const stroke = el.stroke === undefined ? (brought.stroke ?? null) : el.stroke;
  put(it, "strokes", stroke ? paints(stroke, where) : []);
  if (stroke) {
    const wide = el.strokeW ?? brought.strokeW ?? 1;
    put(it, "strokeAlign", el.strokeAlign ?? (node.type === "VECTOR" ? "CENTER" : "INSIDE"));
    if (Array.isArray(wide)) (["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"] as const).forEach((side, i) => put(it, side, wide[i]! * where.zoom));
    else {
      const { value, variable } = number(wide, where);
      if (variable) for (const side of "strokeTopWeight" in it ? (["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"] as const) : (["strokeWeight"] as const)) bind(node, side, variable);
      else put(it, "strokeWeight", value);
    }
    const counts = el.strokeCounts ?? brought.strokeCounts ?? false;
    if (flows(node) && (counts || it.strokesIncludedInLayout)) put(it, "strokesIncludedInLayout", counts);
    if (el.dash || it.dashPattern.length) put(it, "dashPattern", (el.dash ?? []).map((n) => n * where.zoom));
  }
  const styled = el.depth && hasStyle(el.depth);
  if (styled && where.zoom === 1 && !el.shadows && !el.blur && !el.behind) {
    const style = depthStyle(el.depth!, where);
    if (it.effectStyleId !== style.id) await it.setEffectStyleIdAsync(style.id);
  } else {
    if (typeof it.effectStyleId === "string" && it.effectStyleId) await it.setEffectStyleIdAsync("");
    const blurs = [el.blur && { type: "LAYER_BLUR", blurType: "NORMAL", radius: el.blur * where.zoom, visible: true }, el.behind && { type: "BACKGROUND_BLUR", blurType: "NORMAL", radius: el.behind * where.zoom, visible: true }].filter(Boolean) as Effect[];
    put(it, "effects", [...(styled ? enlarged(el.depth!, where) : []), ...effects(el.shadows ?? [], where), ...blurs]);
  }
  const radius = el.radius ?? brought.radius;
  if ("topLeftRadius" in it) {
    const list = Array.isArray(radius) ? radius : ([radius ?? 0, radius ?? 0, radius ?? 0, radius ?? 0] as const);
    (["topLeftRadius", "topRightRadius", "bottomRightRadius", "bottomLeftRadius"] as const).forEach((corner, i) => {
      const one = list[i]!;
      measure(node, corner, typeof one === "string" && !one.includes("/") ? `corner/${one}` : one, where);
    });
  }
  if ("clipsContent" in it) {
    // Figma draws a shadow's spread only round a frame that clips.
    const spreads = it.effects.some((effect) => "spread" in effect && effect.spread);
    put(it, "clipsContent", el.clip ?? (spreads && !!fill));
  }
}

// --- Where it is and how large ---

const flows = (node: BaseNode | null) => !!node && "layoutMode" in node && node.layoutMode !== "NONE";
type Sides = readonly ["Horizontal" | "Vertical", "width" | "height", "w" | "h"];
const SIDES: Sides[] = [["Horizontal", "width", "w"], ["Vertical", "height", "h"]];

/** Its place in what holds it. The layer is in there already: Figma won't hear of filling before that. */
function place(node: SceneNode, el: Placed, where: Where, own = false) {
  const it = node as FrameNode;
  const inFlow = !own && flows(node.parent);
  if (inFlow) put(it, "layoutPositioning", el.at || el.inset !== undefined ? "ABSOLUTE" : "AUTO");
  const hugs = flows(node) || node.type === "TEXT";
  for (const [axis, side, key] of SIDES) {
    const size = el[key];
    const sizing = `layoutSizing${axis}` as "layoutSizingHorizontal";
    if (size === undefined || typeof size === "number" || (size !== "hug" && size !== "fill")) {
      // A text is as tall as its lines, and an instance as its component, unless it's said.
      if (size === undefined) {
        if (hugs && node.type !== "INSTANCE" && node.type !== "TEXT") put(it, sizing, "HUG");
        continue;
      }
      const { value, variable } = number(size, where);
      if (variable) {
        if (flows(node) || inFlow) put(it, sizing, "FIXED");
        bind(node, side, variable);
      } else if (Math.abs(node[side] - value) > 0.01 || (hugs && it[sizing] !== "FIXED")) {
        if ("resize" in node) node.resize(side === "width" ? value : node.width, side === "height" ? value : node.height);
        if (flows(node) || inFlow) put(it, sizing, "FIXED");
      }
    } else if (size === "hug") {
      if (hugs) put(it, sizing, "HUG");
    } else if (inFlow && !el.at) put(it, sizing, "FILL");
    else if (node.parent && "width" in node.parent && "resize" in node) node.resize(side === "width" ? node.parent.width : node.width, side === "height" ? node.parent.height : node.height);
  }
  if (flows(node) || inFlow) {
    for (const [key, field] of [["minW", "minWidth"], ["maxW", "maxWidth"], ["minH", "minHeight"], ["maxH", "maxHeight"]] as const) {
      const limit = el[key];
      if (limit !== undefined) measure(node, field, limit, where);
      // An instance has its component's, unless it's said.
      else if (it[field] !== null && !own && node.type !== "INSTANCE") put(it, field, null);
    }
  }
  if (!own && el.inset === undefined && (el.at || !inFlow)) {
    const [x, y] = (el.at ?? [0, 0]).map((n) => n * where.zoom) as [number, number];
    put(it, "constraints", { horizontal: el.pin?.[0] ?? "MIN", vertical: el.pin?.[1] ?? "MIN" });
    if (el.turn) {
      const a = (el.turn * Math.PI) / 180;
      const [w, h] = [node.width / 2, node.height / 2];
      put(it, "rotation", round(-el.turn));
      put(it, "x", round(x + w - w * Math.cos(a) + h * Math.sin(a)));
      put(it, "y", round(y + h - w * Math.sin(a) - h * Math.cos(a)));
    } else {
      put(it, "x", round(x));
      put(it, "y", round(y));
    }
  } else if (el.turn && !own) put(it, "rotation", round(-el.turn));
}

function shownAs(node: SceneNode, el: Placed, where: Where) {
  if (isRef(el.show)) {
    if (where.tied) where.tied.push({ node, field: "visible", prop: el.show.prop });
    put(node, "visible", Boolean(where.values?.[el.show.prop] ?? el.show.value));
  } else put(node, "visible", el.show !== false);
  const it = node as FrameNode;
  if (typeof el.opacity === "string") measure(node, "opacity", el.opacity, { ...where, zoom: 1 });
  else put(it, "opacity", (el.opacity ?? 100) / 100);
  if (el.mask || it.isMask) put(it, "isMask", !!el.mask);
  if (el.blend || (it.blendMode !== "PASS_THROUGH" && it.blendMode !== "NORMAL")) put(it, "blendMode", el.blend ?? "PASS_THROUGH");
}

// --- Each kind ---

const JUSTIFY = { start: "MIN", center: "CENTER", end: "MAX", between: "SPACE_BETWEEN" } as const;
const ALIGN = { start: "MIN", center: "CENTER", end: "MAX", baseline: "BASELINE" } as const;

/**
 * Before a new frame goes where it belongs: as large as it'll be, as far as
 * that's known. It's filled out there by itself, or everything round it would
 * be laid out again for each layer that goes in.
 */
function apart(node: FrameNode, el: Placed, where: Where) {
  const [w, h] = (["w", "h"] as const).map((key) => {
    const size = el[key];
    return size === undefined || size === "hug" ? 100 : size === "fill" ? (key === "w" ? 900 : 100) : Math.max(0.01, number(size, where).value);
  }) as [number, number];
  node.resize(w, h);
  if (!flows(node)) return;
  for (const [axis, , key] of SIDES) node[`layoutSizing${axis}`] = el[key] === undefined || el[key] === "hug" ? "HUG" : "FIXED";
}

/** A frame, or the component itself. `putIn` puts a new one in its place once it's full. */
export async function box(node: Framed, el: Box, where: Where, own = false, putIn?: () => void): Promise<Mounted> {
  const flow = el.flow === "row" ? "HORIZONTAL" : el.flow === "column" ? "VERTICAL" : "NONE";
  const it = node as FrameNode;
  let inside = where;
  if (el.scheme) {
    inside = { ...where, scheme: el.scheme };
    const { modes } = file;
    if (modes?.dark) {
      const mode = el.scheme === "dark" ? modes.dark : modes.light;
      if (it.explicitVariableModes[modes.colour.id] !== mode) it.setExplicitVariableModeForCollection(modes.colour, mode);
    }
  }
  put(it, "layoutMode", flow);
  if (flow !== "NONE") {
    if (el.wrap || it.layoutWrap === "WRAP") put(it, "layoutWrap", el.wrap ? "WRAP" : "NO_WRAP");
    const pad = el.pad ?? 0;
    const [top, right, bottom, left] = Array.isArray(pad) ? (pad.length === 2 ? [pad[0], pad[1], pad[0], pad[1]] : pad) : [pad, pad, pad, pad];
    measure(node, "paddingTop", top, where, "space");
    measure(node, "paddingRight", right, where, "space");
    measure(node, "paddingBottom", bottom, where, "space");
    measure(node, "paddingLeft", left, where, "space");
    if (el.justify !== "between") measure(node, "itemSpacing", el.gap ?? 0, where, "space");
    if (el.wrap) measure(node, "counterAxisSpacing", el.lines ?? el.gap ?? 0, where, "space");
    put(it, "primaryAxisAlignItems", JUSTIFY[el.justify ?? "start"]);
    put(it, "counterAxisAlignItems", ALIGN[el.align ?? "start"]);
  }
  await dress(node, el, inside);
  if (putIn) apart(it, el, where);
  else place(node, el, where, own);
  shownAs(node, el, where);
  const drawing = el.kind === "slot" && where.slots?.[el.name!];
  const mounted: Mounted = { el, node, zoom: where.zoom, kids: await fill(node as Parent, drawing || el.kids, drawing ? where.outer! : inside, !!el.marks) };
  if (putIn) {
    putIn();
    place(node, el, where, own);
  }
  keepIn(mounted);
  // On a page it may still change size, with whatever comes beside it.
  if (!where.component && mounted.kids.some(({ el: kid }) => "pin" in kid || "inset" in kid)) placing.push(() => keepIn(mounted));
  if (el.marks) {
    waiting.push(async () => {
      const more = el.marks!(seen(mounted)).map((one) => ({ at: [0, 0] as [number, number], ...one }));
      await fill(node as Parent, more, inside, false, el.kids.length);
    });
  }
  return mounted;
}

/** What's out of the flow goes by how large this is, so it has to wait until that's known. */
function keepIn({ node, kids }: Mounted) {
  const holder = node as FrameNode;
  for (const { el, node: kid, zoom } of kids) {
    if (el.kind === "there" || !("resize" in kid)) continue;
    if (el.inset === undefined) {
      if (el.at && el.pin && kid.type !== "VECTOR") place(kid, el, { ...daylight, zoom });
      else if (el.at && el.pin && el.kind === "shape") outline(kid as VectorNode, el.d!, el, { ...daylight, zoom });
      continue;
    }
    const [top, right, bottom, left] = Array.isArray(el.inset) ? el.inset : ([el.inset, el.inset, el.inset, el.inset] as const);
    if (flows(node)) put(kid as FrameNode, "layoutPositioning", "ABSOLUTE");
    const across = left !== null && right !== null ? Math.max(0.01, holder.width - (left + right) * zoom) : kid.width;
    const down = top !== null && bottom !== null ? Math.max(0.01, holder.height - (top + bottom) * zoom) : kid.height;
    if (Math.abs(kid.width - across) > 0.01 || Math.abs(kid.height - down) > 0.01) kid.resize(across, down);
    put(kid as FrameNode, "x", round(left !== null ? left * zoom : holder.width - across - right! * zoom));
    put(kid as FrameNode, "y", round(top !== null ? top * zoom : holder.height - down - bottom! * zoom));
    put(kid as FrameNode, "constraints", { horizontal: left === null ? "MAX" : right === null ? "MIN" : "STRETCH", vertical: top === null ? "MAX" : bottom === null ? "MIN" : "STRETCH" });
  }
}

const placing: (() => void)[] = [];
const waiting: (() => Promise<void>)[] = [];
/** Marks are put on once everything round them has its place, or they'd point at where things were. */
export async function mark() {
  for (const one of placing.splice(0)) one();
  for (const one of waiting.splice(0)) await one();
}

/** Which of the text styles, and what it says, for where it can't be used. */
function typeOf(el: Text, where: Where) {
  const size = el.size ?? "body";
  const key = el.mono ? `code/${size}` : size.includes("/") ? size : `${size}/${el.figures ? "figures" : (el.weight ?? "own")}`;
  const style = file.texts.get(key);
  if (!style) throw new Error(`There's no text style “${key}”. There are: ${[...file.texts.keys()].join(", ")}`);
  void where;
  return style;
}
export const plain = (said: Text["text"]) => (Array.isArray(said) ? said.map((run) => (typeof run === "string" ? run : run.text)).join("") : isRef(said) ? String(said.value) : said);

async function words(node: TextNode, el: Text, where: Where) {
  const style = typeOf(el, where);
  const characters = Array.isArray(el.text) ? plain(el.text) : said(el.text, where);
  if (where.zoom === 1 && !el.px) {
    if (node.textStyleId !== style.id) await node.setTextStyleIdAsync(style.id);
  } else {
    if (el.px && typeof node.textStyleId === "string" && node.textStyleId) await node.setTextStyleIdAsync("");
    const [tall, line, spacing] = el.px ?? [style.fontSize, style.lineHeight.unit === "PIXELS" ? style.lineHeight.value : null];
    put(node, "fontName", style.fontName);
    put(node, "fontSize", round(tall * where.zoom));
    put(node, "lineHeight", line === null ? style.lineHeight : { unit: "PIXELS", value: round(line * where.zoom) });
    put(node, "letterSpacing", spacing === undefined ? style.letterSpacing : { unit: "PERCENT", value: spacing });
  }
  if (node.characters !== characters) node.characters = characters;
  if (isRef(el.text) && where.tied) where.tied.push({ node, field: "characters", prop: el.text.prop });
  put(node, "fills", paints(el.color ?? "ink", where));
  if (el.shadows || el.blur || node.effects.length) put(node, "effects", [...effects(el.shadows ?? [], where), ...(el.blur ? [{ type: "LAYER_BLUR", blurType: "NORMAL", radius: el.blur * where.zoom, visible: true } as Effect] : [])]);
  put(node, "textDecoration", el.underline ? "UNDERLINE" : "NONE");
  if (typeof el.underline === "string") {
    // As the library draws a link's: a pixel, a fifth of the letters below, in a colour of its own.
    put(node, "textDecorationThickness", { unit: "PIXELS", value: where.zoom });
    put(node, "textDecorationOffset", { unit: "PERCENT", value: 20 });
    put(node, "textDecorationColor", { value: solid(el.underline, where) });
  }
  put(node, "textAlignHorizontal", ({ start: "LEFT", center: "CENTER", end: "RIGHT" } as const)[el.align ?? "start"]);
  put(node, "textAlignVertical", "CENTER");
  if (el.link && !same({ type: "URL", value: el.link }, node.hyperlink)) node.hyperlink = { type: "URL", value: el.link };
  const free = el.w === undefined || el.w === "hug";
  // Told how wide it is, it's as tall as it needs.
  if (!free && typeof el.w === "number" && Math.abs(node.width - el.w * where.zoom) > 0.01) node.resize(el.w * where.zoom, node.height);
  put(node, "textAutoResize", free ? "WIDTH_AND_HEIGHT" : "HEIGHT");
  put(node, "textTruncation", el.lines ? "ENDING" : "DISABLED");
  if (el.lines) put(node, "maxLines", el.lines);
  place(node, el, where);
  shownAs(node, el, where);
  if (!Array.isArray(el.text)) return;
  let at = 0;
  for (const run of el.text) {
    const { text: part, ...how } = typeof run === "string" ? { text: run } : run;
    const to = at + part.length;
    if (to > at) {
      if (how.color) node.setRangeFills(at, to, paints(how.color, where));
      if (how.weight || how.mono) node.setRangeFontName(at, to, how.mono ? { family: file.font.code, style: file.font.codeStyle } : { family: file.font.text, style: file.font.styles[({ text: 400, control: 500, title: 600 } as const)[how.weight!]] });
      if (how.underline) node.setRangeTextDecoration(at, to, "UNDERLINE");
      if (typeof how.underline === "string") {
        node.setRangeTextDecorationThickness(at, to, { unit: "PIXELS", value: where.zoom });
        node.setRangeTextDecorationOffset(at, to, { unit: "PERCENT", value: 20 });
        node.setRangeTextDecorationColor(at, to, { value: solid(how.underline, where) });
      }
      if (how.link) node.setRangeHyperlink(at, to, { type: "URL", value: how.link });
    }
    at = to;
  }
}

const note = (node: BaseNode, key: string) => {
  try {
    return node.getPluginData(key);
  } catch {
    return "";
  }
};
const noted = (node: BaseNode, key: string, value: string) => {
  try {
    node.setPluginData(key, value);
  } catch {
    // Without it, it's drawn again the next time.
  }
};

/** An outline, from the corner of what holds it. */
function outline(node: VectorNode, d: string, el: Placed, where: Where, inside = false) {
  const own = moved(d, where.zoom);
  const { x, y } = boundsOf(own);
  if (note(node, "d") !== own) {
    // With Z there's something inside, and without it's a line.
    node.vectorPaths = [{ windingRule: /Z/.test(own) ? "NONZERO" : "NONE", data: own }];
    noted(node, "d", own);
  }
  if (inside || el.at || !flows(node.parent)) {
    if (flows(node.parent)) put(node, "layoutPositioning", "ABSOLUTE");
    const [dx, dy] = el.at ?? [0, 0];
    put(node, "x", round(x + dx * where.zoom));
    put(node, "y", round(y + dy * where.zoom));
    put(node, "constraints", { horizontal: el.pin?.[0] ?? "MIN", vertical: el.pin?.[1] ?? "MIN" });
  }
}

async function shape(node: RectangleNode | EllipseNode | VectorNode, el: Shape, where: Where) {
  await dress(node, el, where);
  if (node.type === "VECTOR") {
    put(node, "strokeCap", el.cap ?? "ROUND");
    put(node, "strokeJoin", "ROUND");
    outline(node, el.d!, el, where);
  } else {
    if (node.type === "ELLIPSE" && el.arc) {
      const [from, to, hole] = el.arc;
      put(node, "arcData", { startingAngle: (from * Math.PI) / 180, endingAngle: (to * Math.PI) / 180, innerRadius: hole });
      if (el.cap) put(node, "strokeCap", el.cap);
    }
    place(node, el, where);
  }
  shownAs(node, el, where);
}

/** Its line, in this colour and as heavy as it is at this size. */
function lineOf(vector: VectorNode, el: Icon, size: number, where: Where) {
  put(vector, "strokes", [solid(el.color ?? "ink", where)]);
  const weight = el.strong ? "icon-line/strong" : `icon-line/${size}`;
  if (file.numbers.has(weight)) measure(vector, "strokeWeight", weight, where);
  else put(vector, "strokeWeight", round((size / 24) * 1.75 * where.zoom));
}

async function icon(node: InstanceNode | FrameNode, el: Icon, where: Where) {
  const size = el.size ?? 16;
  const name = said(el.icon, where);
  const found = iconNamed(name);
  if (node.type === "INSTANCE") {
    if (isRef(el.icon) && where.tied) where.tied.push({ node, field: "mainComponent", prop: el.icon.prop });
    const main = await node.getMainComponentAsync();
    if (main?.id !== found.component.id && !isRef(el.icon)) node.swapComponent(found.component);
    if (Math.abs(node.width - size) > 0.01) node.resize(size, size);
    const vector = node.children[0];
    if (vector?.type === "VECTOR") lineOf(vector, el, size, where);
    place(node, { ...el, w: undefined, h: undefined }, where);
    const { variable } = number(size, where, "icon");
    if (variable) {
      bind(node, "width", variable);
      bind(node, "height", variable);
    }
  } else {
    put(node, "fills", []);
    put(node, "clipsContent", false);
    place(node, { ...el, w: size, h: size }, where);
    let vector = node.children[0] as VectorNode | undefined;
    if (!vector) {
      vector = figma.createVector();
      vector.name = "Outline";
      node.appendChild(vector);
    }
    put(vector, "fills", []);
    put(vector, "strokeCap", "ROUND");
    put(vector, "strokeJoin", "ROUND");
    lineOf(vector, el, size, where);
    outline(vector, moved(found.d(), size / 24), { pin: ["SCALE", "SCALE"] }, where, true);
  }
  shownAs(node, el, where);
}

/** What was said to those that aren't there, for whoever checks it. */
export const askedOf: [name: string, props: Record<string, string | boolean>][] = [];
const unborn = (name: string) => missing(`“${name}” is asked for, and nobody has drawn it yet`);
/** A component that nobody has drawn yet: its name in its place, so the rest can be seen. */
function stand(name: string, el: Use): Box {
  unborn(name);
  askedOf.push([name, el.props]);
  return { kind: "box", flow: "row", name, w: el.w, h: el.h, at: el.at, show: el.show, pad: [6, 10], align: "center", stroke: "line-strong", dash: [4, 4], radius: "item", kids: [{ kind: "text", text: name, size: "small", color: "ink-3" }] };
}

/** What a component draws, for where an instance won't do. */
function drawingOf(def: Def, el: Use, where: Where): [Box, Where] {
  const { variant, values } = valuesFor(def, el.props);
  const refs = Object.fromEntries(Object.entries(def.properties).map(([prop, { type, value }]) => [prop, { prop, type, value }]));
  const root = def.draw(variant, refs);
  if (root.kind !== "box") throw new Error(`${def.name} has to draw a row, a column or a free box`);
  const { props: _, of: __, kind: ___, fill: slots, expose: ____, within, ...placed } = el;
  void [_, __, ___, ____];
  const set = Object.fromEntries(Object.entries(placed).filter(([, value]) => value !== undefined));
  // Whether it's there is for whoever has it in them to say.
  if (isRef(el.show)) set.show = Boolean(where.values?.[el.show.prop] ?? el.show.value);
  const opacity = el.opacity ?? root.opacity;
  return [{ ...root, ...set, name: el.name ?? def.name, ...(opacity === undefined ? {} : { opacity }) }, { scheme: where.scheme, zoom: where.zoom, values, ...(slots ? { slots } : {}), ...(within ? { within } : {}), outer: where }];
}

/** What a component draws with these properties, without what they leave out, for whoever wants to know what's in it. */
export const unfold = (el: Use): Box | null => {
  const def = file.defs.get(String(isRef(el.of) ? el.of.value : el.of));
  if (!def) return null;
  const [root, { values }] = drawingOf(def, el, daylight);
  const there = (one: El): boolean => one.kind === "there" || (isRef(one.show) ? Boolean(values?.[one.show.prop] ?? one.show.value) : one.show !== false);
  const kept = <T extends El>(one: T): T => ("kids" in one ? { ...one, kids: one.kids.filter(there).map(kept) } : one);
  return kept(root);
};

/** Has an instance say this, and nothing that it says already. */
async function tell(node: InstanceNode, built: Built, variant: Record<string, string>, values: Record<string, string | boolean>) {
  const now = node.componentProperties;
  const change: Record<string, string | boolean> = {};
  for (const [prop, value] of Object.entries(variant)) if (now[prop]?.value !== value) change[prop] = value;
  for (const [prop, value] of Object.entries(values)) {
    const key = keyIn(built, prop);
    const is = built.def.properties[prop]!.type === "INSTANCE_SWAP" ? await componentId(String(value)) : value;
    if (now[key]?.value !== is) change[key] = is;
  }
  if (Object.keys(change).length) node.setProperties(change);
}

async function instance(node: InstanceNode, def: Def, el: Use, where: Where): Promise<Mounted> {
  const built = await ensure(def);
  const { variant, values } = valuesFor(def, el.props);
  const main = await node.getMainComponentAsync();
  const wanted = mainOf(built, variant);
  if (isRef(el.of) && where.tied) where.tied.push({ node, field: "mainComponent", prop: el.of.prop });
  if (main?.id !== wanted.id && !(main && main.parent?.id === built.node.id)) node.swapComponent(wanted);
  await tell(node, built, variant, values);
  for (const [name, props] of Object.entries(el.within ?? {})) {
    const inner = node.findOne((one) => one.type === "INSTANCE" && one.name === name) as InstanceNode | null;
    const from = await inner?.getMainComponentAsync();
    const other = file.defs.get((from?.parent?.type === "COMPONENT_SET" ? from.parent.name : from?.name) ?? "");
    if (!inner || !other) throw new Error(`${def.name} has no component inside it called “${name}”`);
    const said = valuesFor(other, props);
    // Only what's said: the rest is as the component round it has it.
    const only = <T>(all: Record<string, T>) => Object.fromEntries(Object.entries(all).filter(([key]) => key in props));
    await tell(inner, await ensure(other), only(said.variant), only(said.values));
  }
  place(node, el, where);
  shownAs(node, { ...el, opacity: el.opacity ?? round(wanted.opacity * 100) }, where);
  if (el.expose && where.component && !node.isExposedInstance) node.isExposedInstance = true;
  const kids: Mounted[] = [];
  for (const [name, list] of Object.entries(el.fill ?? {})) {
    const found = node.findOne((inner) => inner.name === name && (inner.type === "SLOT" || inner.type === "FRAME")) as SlotNode | null;
    if (!found) throw new Error(`${def.name} has no slot called “${name}”`);
    if (found.type !== "SLOT") {
      missing(`This Figma has no slots, so ${def.name} shows what it comes with`);
      continue;
    }
    // What the component put there goes, and what we put there before is found again.
    for (const kid of [...found.children]) if (kid.id.startsWith("I")) kid.remove();
    kids.push(...(await fill(found, list, { scheme: where.scheme, zoom: 1 })));
  }
  return { el, node, zoom: 1, kids };
}
export async function componentId(name: string): Promise<string> {
  const def = file.defs.get(name);
  if (def) return mainOf(await ensure(def), valuesFor(def, {}).variant).id;
  // A capital is a component's, and it may not be there yet. An icon stands in for it.
  if (/^[A-Z.]/.test(name)) {
    unborn(name);
    return iconNamed("info").component.id;
  }
  return iconNamed(name).component.id;
}

// --- All of it ---

const MAKE = {
  FRAME: () => figma.createFrame(),
  TEXT: () => figma.createText(),
  RECTANGLE: () => figma.createRectangle(),
  ELLIPSE: () => figma.createEllipse(),
  VECTOR: () => figma.createVector(),
};

function nameOf(el: El): string {
  if (el.name) return el.name;
  if (el.kind === "text") return isRef(el.text) ? el.text.prop : plain(el.text).slice(0, 40) || "Text";
  if (el.kind === "icon") return isRef(el.icon) ? el.icon.prop : `icon/${el.icon}`;
  if (el.kind === "use") return isRef(el.of) ? el.of.prop : el.of;
  if (el.kind === "shape") return { rect: "Block", ellipse: "Circle", path: "Line" }[el.shape];
  if (el.kind === "there") return el.component;
  return el.flow === "row" ? "Row" : el.flow === "column" ? "Column" : "Group";
}

/** Puts these in there, in this order, after the first so many. What's no longer said is taken out, unless there's more to come. */
export async function fill(parent: Parent, els: El[], where: Where, more = false, from = 0): Promise<Mounted[]> {
  const pool = parent.children.slice(from);
  const out: Mounted[] = [];
  const claim = (types: string[], name: string) => {
    const at = pool.findIndex((one) => types.includes(one.type) && one.name === name);
    return at < 0 ? null : pool.splice(at, 1)[0]!;
  };
  const adopt = <T extends SceneNode>(node: T, name: string, at: number): T => {
    if (parent.children[at]?.id !== node.id) parent.insertChild(at, node);
    put(node, "name" as keyof T, name as T[keyof T]);
    return node;
  };
  for (const [i, given] of els.entries()) {
    const index = from + i;
    await breathe();
    let el = given;
    // Larger, with all that's in it.
    let inner = el.kind !== "there" && el.zoom ? { ...where, zoom: where.zoom * el.zoom } : where;
    const name = nameOf(el);
    if (el.kind === "there") {
      const node = el.component.startsWith("icon/") ? iconNamed(el.component.slice(5)).component : (await ensure(file.defs.get(el.component)!)).node;
      const at = pool.findIndex((one) => one.id === node.id);
      if (at >= 0) pool.splice(at, 1);
      if (parent.children[index]?.id !== node.id) parent.insertChild(index, node);
      if (flows(parent)) put(node, "layoutPositioning", "AUTO");
      out.push({ el, node, zoom: 1, kids: [] });
      continue;
    }
    if (el.kind === "use" && where.within?.[name]) el = { ...el, props: { ...el.props, ...where.within[name] } };
    if (el.kind === "use") {
      const called = said(el.of, inner);
      const def = file.defs.get(called);
      if (!def) el = stand(called, el);
      else if (isLive(inner)) {
        const old = claim(["INSTANCE"], name) as InstanceNode | null;
        const node = adopt(old ?? mainOf(await ensure(def), valuesFor(def, el.props).variant).createInstance(), name, index);
        out.push(await instance(node, def, el, inner));
        continue;
      } else [el, inner] = drawingOf(def, el, inner);
    }
    if (el.kind === "icon") {
      const old = claim([isLive(inner) ? "INSTANCE" : "FRAME"], name) as InstanceNode | FrameNode | null;
      const node = adopt(old ?? (isLive(inner) ? iconNamed(said(el.icon, inner)).component.createInstance() : figma.createFrame()), name, index);
      await icon(node, el, inner);
      out.push({ el, node, zoom: inner.zoom, kids: [] });
      continue;
    }
    if (el.kind === "text") {
      const node = adopt((claim(["TEXT"], name) as TextNode | null) ?? MAKE.TEXT(), name, index);
      await words(node, el, inner);
      out.push({ el, node, zoom: inner.zoom, kids: [] });
      continue;
    }
    if (el.kind === "shape") {
      const type = ({ rect: "RECTANGLE", ellipse: "ELLIPSE", path: "VECTOR" } as const)[el.shape];
      const node = adopt((claim([type], name) as RectangleNode | null) ?? MAKE[type](), name, index);
      await shape(node as RectangleNode, el, inner);
      out.push({ el, node, zoom: inner.zoom, kids: [] });
      continue;
    }
    const holds = el as Box;
    const opens = holds.kind === "slot" && !!where.component;
    let node = claim(opens ? ["SLOT", "FRAME"] : ["FRAME"], name) as FrameNode | null;
    if (!node && opens && typeof where.component!.createSlot === "function") node = where.component!.createSlot() as unknown as FrameNode;
    // A slot's own content belongs to it, and can't follow the component's properties.
    const within = opens ? { scheme: inner.scheme, zoom: inner.zoom, component: inner.component! } : inner;
    if (node || where.component) out.push(await box(adopt(node ?? MAKE.FRAME(), name, index), holds, within));
    else {
      const fresh = MAKE.FRAME();
      out.push(await box(fresh, holds, within, false, () => void adopt(fresh, name, index)));
    }
  }
  if (!more) for (const old of pool) await takeOut(old);
  count("layers", els.length);
  return out;
}

/** A layer nobody says any more. A component in it goes elsewhere first: with it, everything that uses it would lose it. */
async function takeOut(old: SceneNode) {
  if (old.removed) return;
  if (old.type === "COMPONENT" || old.type === "COMPONENT_SET") return retire(old);
  if (old.type === "FRAME" || old.type === "GROUP" || old.type === "SECTION") for (const one of old.findAllWithCriteria({ types: ["COMPONENT_SET", "COMPONENT"] })) if (one.parent?.type !== "COMPONENT_SET") await retire(one);
  old.remove();
}

// --- Looking at what stands ---

function seen(mounted: Mounted): Seen {
  const from = mounted.node.absoluteBoundingBox!;
  const areaOf = (node: SceneNode): Area => {
    const { x, y, width: w, height: h } = node.absoluteBoundingBox ?? from;
    return { x: x - from.x, y: y - from.y, w, h };
  };
  const everything = (one: Mounted): Mounted[] => one.kids.flatMap((kid) => [kid, ...everything(kid)]);
  const within = (names: string[]): Mounted[] => names.reduce<Mounted[]>((list, name) => list.flatMap(everything).filter((one) => one.node.name === name), [mounted]);
  const nodes = (name: string): SceneNode[] => {
    const parts = name.split("/");
    const drawn = within(parts);
    if (drawn.length) return drawn.map((one) => one.node);
    // It may be inside an instance.
    const last = parts.pop()!;
    const roots = parts.length ? within(parts) : everything(mounted);
    const [found] = roots.flatMap(({ node }) => (node.type === "INSTANCE" ? node.findAll((inner) => inner.name === last) : []));
    return found ? [found] : [];
  };
  return {
    w: from.width,
    h: from.height,
    find: (name) => (nodes(name)[0] ? areaOf(nodes(name)[0]!) : null),
    all: (name) => nodes(name).map(areaOf),
    said: (name) => {
      const [one] = within(name.split("/"));
      return one ? { el: one.el, zoom: one.zoom, area: areaOf(one.node), kids: one.kids.filter((kid) => kid.node.visible).map((kid) => ({ el: kid.el, area: areaOf(kid.node) })) } : null;
    },
  };
}

/** A whole page in a frame of its own, and its marks once it stands. */
export async function drawIn(node: FrameNode, el: Box): Promise<void> {
  await box(node, { ...el, name: node.name }, daylight, true);
  await mark();
}

export const daylight: Where = { scheme: "light" as Scheme, zoom: 1 };
void alias;

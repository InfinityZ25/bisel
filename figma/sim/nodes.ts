/*
 * Every property and method of every node, and what may be done with them.
 */
import { CORNERS, type Collection, N, SIDES, componentAround, effectsOf, everyNode, hasCorners, hasSides, instanceAround, isFramed, kept, kidsOf, later, modeOf, nameOf, ownerOf, pageOf, paintsFor, paintsOf, read, references, valueOf } from "./document.ts";
import { components, setOf, slotRenamed } from "./components.ts";
import { no, notSimulated } from "./errors.ts";
import { type Way, type Ways, behind, expose } from "./expose.ts";
import { type Axis, type Sizing, cells, columnsIn, flowOf, flows, inFlow, isAbsolute, isGroup, moveTo, noWrapDown, outline, ownSizing, rowsIn, setSize, settle, sizing, touch } from "./layout.ts";
import { checkEffects, checkGuides, checkPaints } from "./paints.ts";
import { type VectorPath, checkedPath, bounds, fromNetwork, network, rectangle, ellipse, star, written, type Piece } from "./paths.ts";
import type { Shape } from "./schema/generate.ts";
import { aliases as aliasesOf, bindRange, mixed, needFonts, readTextFillStyle, readTextFills, setFillStyle, setTextFills, setTextStyle, texts } from "./texts.ts";
import { runsOf, wordsOf } from "./text.ts";
import { claim, copy, dataOf, enterGrid, growRows, insert, remove, slotAround } from "./tree.ts";
import { api, check, checkNumber, checkString, copied, frozen, shapeNamed } from "./validate.ts";

// --- Writing ---

/** What an instance's layers always take from their component, and what Figma calls it. [pencil: overrides/edits, measured in Figma] */
const FIXED_IN_INSTANCES: Record<string, string> = {
  x: "relative-transform",
  y: "relative-transform",
  rotation: "relative-transform",
  relativeTransform: "relative-transform",
  constraints: "vertical-constraint",
  isMask: "is-mask",
  maskType: "mask-type",
  counterAxisAlignContent: "stack-counter-align-content",
  vectorPaths: "vector-data",
  vectorNetwork: "vector-data",
  handleMirroring: "handle-mirroring",
};

/** Before anything's changed: whether it may be, and a slot it's in becomes the instance's own. */
function open(node: N, key: string) {
  if (!node.source) return;
  if (slotAround(node) && slotAround(node) !== node) return claim(node);
  const name = FIXED_IN_INSTANCES[key];
  if (name) no(`This property cannot be overridden in an instance: ${name}`);
}

/** Those that move or size something. The rest can change without anything being laid out again. */
const MOVES = new Set(["visible", "layoutMode", "layoutWrap", "paddingLeft", "paddingRight", "paddingTop", "paddingBottom", "itemSpacing", "counterAxisSpacing", "primaryAxisSizingMode", "counterAxisSizingMode", "primaryAxisAlignItems", "counterAxisAlignItems", "counterAxisAlignContent", "strokesIncludedInLayout", "minWidth", "maxWidth", "minHeight", "maxHeight", "layoutAlign", "layoutGrow", "layoutPositioning", "constraints", "strokes", "strokeAlign", ...SIDES, "strokeWeight", "gridRowGap", "gridColumnGap", "gridRowSpan", "gridColumnSpan", "gridChildHorizontalAlign", "gridChildVerticalAlign", "gridItemsPositioning", "textAutoResize", "textTruncation", "maxLines", "leadingTrim", "textAlignVertical", "booleanOperation", "isMask", "targetAspectRatio"]);

function put(node: N, key: string, value: unknown) {
  open(node, key);
  node.set(key, { v: value });
  if (MOVES.has(key)) touch(node);
}

const shapeOf = (node: N, key: string): Shape => api.members[api.nodes[node.type]!]![key]!.shape!;

const near = (a: Record<string, number>, b: Record<string, number>) => ["r", "g", "b"].every((key) => Math.abs(a[key]! - b[key]!) < 0.003);

/**
 * Bound to the same variable a second time, a colour stays the one that was
 * passed in until the variable changes, so a second run of a plugin can turn
 * things black. [notes: Binding a stroke or fill again to the same variable]
 * Whether a layer of an instance that has the binding from its component does
 * the same hasn't been tried, so that's noted as a maybe.
 */
function boundAgain(node: N, key: string, next: Record<string, unknown>[]) {
  const before = (kept(node, key).v as Record<string, unknown>[] | undefined) ?? [];
  const variableIn = (it: Record<string, unknown> | undefined) => (it?.boundVariables as Record<string, { id: string }> | undefined)?.color?.id;
  next.forEach((it, i) => {
    const id = variableIn(it);
    if (!id || variableIn(before[i]) !== id) return;
    const now = valueOf(node.doc, id, node) as Record<string, number> | undefined;
    if (now && !near(it.color as Record<string, number>, now)) node.doc.note("bound-again", `The ${key} already followed “${node.doc.variables.get(id)!.name}”. Bound to it again, Figma ${node.own.has(key) ? "shows" : "may show"} the colour that was passed in: clear them first, or pass the variable's own colour`, node);
  });
}

/** A property that's read as it is and checked by the typings alone. */
const plain = (key: string, more?: (node: N, value: never) => void, change?: (value: never) => unknown): Way<N> => ({
  get: (node) => frozen(copied(read(node, key))),
  set: (node, value: unknown) => {
    check(key, shapeOf(node, key), value);
    more?.(node, value as never);
    put(node, key, copied(change ? change(value as never) : value));
  },
});

/** A number with its ends. */
const amount = (key: string, min = -Infinity, max = Infinity, after?: (node: N) => void): Way<N> => ({
  get: (node) => read(node, key),
  set: (node, value: unknown) => {
    checkNumber(key, value, min, max);
    put(node, key, value);
    after?.(node);
  },
});

const legacy = (node: N) => node.doc.options.documentAccess !== "dynamic-page";
export const dynamic = (use: string) => no(`Cannot call with documentAccess: dynamic-page. Use ${use} instead.`);

// --- Styles ---

const STYLE_OF: Record<string, { type: string; field: string; use: string }> = {
  fillStyleId: { type: "PAINT", field: "fills", use: "node.setFillStyleIdAsync" },
  strokeStyleId: { type: "PAINT", field: "strokes", use: "node.setStrokeStyleIdAsync" },
  effectStyleId: { type: "EFFECT", field: "effects", use: "node.setEffectStyleIdAsync" },
  gridStyleId: { type: "GRID", field: "layoutGrids", use: "node.setGridStyleIdAsync" },
};

function wear(node: N, key: string, id: unknown) {
  checkString("styleId", id);
  const { type, field } = STYLE_OF[key]!;
  const style = id ? node.doc.styles.get(id as string) : null;
  if (id && (!style || style.removed || style.type !== type)) no(`Cannot find ${type.toLowerCase()} style with id "${String(id)}"`);
  open(node, key);
  if (field === "fills" && node.type === "TEXT") return setFillStyle(node, id as string);
  // Letting go of a style keeps what it looked like.
  node.set(field, id ? { style: id as string } : { v: field === "effects" ? effectsOf(node) : field === "layoutGrids" ? guidesOf(node) : paintsOf(node, field as "fills") });
}

const guidesOf = (node: N) => {
  const value = kept(node, "layoutGrids");
  return ((value.style ? node.doc.styles.get(value.style)?.values.layoutGrids!.v : value.v) as Record<string, unknown>[]) ?? [];
};

const styleId = (key: string): Way<N> => ({
  get: (node) => (key === "fillStyleId" && node.type === "TEXT" ? readTextFillStyle(node) : (kept(node, STYLE_OF[key]!.field).style ?? "")),
  set: (node, id: unknown) => {
    if (!legacy(node)) dynamic(STYLE_OF[key]!.use);
    wear(node, key, id);
  },
});

// --- Places and sizes ---

type Matrix = [[number, number, number], [number, number, number]];

const ownMatrix = (node: N): Matrix => {
  const a = (node.turn * Math.PI) / 180;
  const [cos, sin] = [Math.cos(a), Math.sin(a)];
  const tidy = (n: number) => (Math.abs(n) < 1e-9 ? 0 : n);
  return [
    [tidy(cos), tidy(sin), node.x],
    [tidy(-sin), tidy(cos), node.y],
  ];
};
const through = (m: Matrix, n: Matrix): Matrix =>
  m.map((row) => [row[0] * n[0][0] + row[1] * n[1][0], row[0] * n[0][1] + row[1] * n[1][1], row[0] * n[0][2] + row[1] * n[1][2] + row[2]]) as Matrix;

/** From the node's own corner to the page. Groups don't count: what's in them is placed from the frame outside. [typings: relativeTransform] */
function pageMatrix(node: N): Matrix {
  settle(node);
  let at = node.parent;
  while (at && isGroup(at)) at = at.parent;
  if (!at || at.type === "PAGE" || at.type === "DOCUMENT") return ownMatrix(node);
  return through(pageMatrix(at), ownMatrix(node));
}

export function pageBox(node: N, grow = 0) {
  const m = pageMatrix(node);
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [x, y] of [
    [-grow, -grow],
    [node.w + grow, -grow],
    [-grow, node.h + grow],
    [node.w + grow, node.h + grow],
  ] as const) {
    xs.push(m[0][0] * x + m[0][1] * y + m[0][2]);
    ys.push(m[1][0] * x + m[1][1] * y + m[1][2]);
  }
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

/** With its stroke, its shadows and whatever sticks out of it. Null when it can't be seen. [typings: absoluteRenderBounds] */
export function drawnBox(node: N): { x: number; y: number; width: number; height: number } | null {
  for (let at: N | null = node; at; at = at.parent) if (read(at, "visible") === false) return null;
  const boxes = [grown(node)];
  if (!read(node, "clipsContent") || !isFramed(node.type)) for (const kid of kidsOf(node)) if (read(kid, "visible") !== false) boxes.push(drawnBox(kid)!);
  return around(boxes.filter(Boolean));
}

const around = (boxes: { x: number; y: number; width: number; height: number }[]) => {
  const [x, y] = [Math.min(...boxes.map((b) => b.x)), Math.min(...boxes.map((b) => b.y))];
  return { x, y, width: Math.max(...boxes.map((b) => b.x + b.width)) - x, height: Math.max(...boxes.map((b) => b.y + b.height)) - y };
};

function grown(node: N) {
  let grow = 0;
  if (paintsOf(node, "strokes").some((p) => p.visible !== false)) {
    const wide = Math.max(...SIDES.map((side) => (hasSides(node.type) ? (read(node, side) as number) : (read(node, "strokeWeight") as number))));
    const how = read(node, "strokeAlign");
    grow = how === "OUTSIDE" ? wide : how === "CENTER" ? wide / 2 : 0;
  }
  const box = pageBox(node, grow);
  const boxes = [box];
  for (const effect of effectsOf(node)) {
    if (effect.visible === false) continue;
    if (effect.type === "DROP_SHADOW") {
      const { x, y } = effect.offset as { x: number; y: number };
      const out = (effect.radius as number) + ((effect.spread as number) ?? 0);
      boxes.push({ x: box.x + x - out, y: box.y + y - out, width: box.width + 2 * out, height: box.height + 2 * out });
    } else if (effect.type === "LAYER_BLUR") {
      const out = effect.radius as number;
      boxes.push({ x: box.x - out, y: box.y - out, width: box.width + 2 * out, height: box.height + 2 * out });
    }
  }
  return around(boxes);
}

/** x and y do nothing on what its parent lays out. [typings: DimensionAndPositionMixin.x] */
function moved(node: N, x: number, y: number) {
  if (inFlow(node)) {
    node.doc.note("placed-in-flow", "x and y do nothing on a layer that auto layout places", node);
    if (slotAround(node)) claim(node);
    return;
  }
  settle(node);
  moveTo(node, x, y);
  touch(node);
}

/** A width that changes stops hugging, or filling. One that stays doesn't. [notes: A width-changing node.resize()] */
function unhug(node: N, axis: Axis) {
  if (inFlow(node) && sizing(node, axis) === "FILL") setSizing(node, axis, "FIXED");
  else if (ownSizing(node, axis) === "HUG" && node.type !== "TEXT") setSizing(node, axis, "FIXED");
}

function resize(node: N, width: unknown, height: unknown, hang: boolean) {
  checkNumber("width", width, 0);
  checkNumber("height", height, 0);
  let [w, h] = [width as number, height as number];
  if (hang) {
    // [pencil: basic/resize/limits] A line is flat. [typings: LayoutMixin.resize]
    w = Math.max(w, 0.0001);
    if (node.type !== "LINE" || h) h = Math.max(h, 0.0001);
  }
  if (node.type === "LINE" && h) node.doc.note("line-height", "A line must be given a height of 0", node);
  if (node.source && !slotAround(node)) {
    // It isn't refused: it just doesn't happen. [pencil: basic/resize/limits, "does nothing to a free layer, a nested instance, or an auto layout child"]
    node.doc.note("resized-in-instance", "A layer of an instance has the size its component gives it, and resizing it does nothing", node);
    return;
  }
  claim(node);
  settle(node);
  const [dw, dh] = [Math.abs(w - node.w) > 1e-6, Math.abs(h - node.h) > 1e-6];
  if (node.type === "TEXT") {
    // [notes: Changing height with text.resize() resets textAutoResize]
    if (dh) node.set("textAutoResize", { v: "NONE" });
    else if (dw && read(node, "textAutoResize") === "WIDTH_AND_HEIGHT") node.set("textAutoResize", { v: "HEIGHT" });
  }
  if (dw) unhug(node, "H");
  if (dh) unhug(node, "V");
  for (const [key, changed] of [
    ["width", dw],
    ["height", dh],
  ] as const) if (changed && kept(node, key).follows) node.own.delete(key);
  if (node.type === "INSTANCE") {
    if (dw) node.sized.w = w;
    if (dh) node.sized.h = h;
  }
  if (hang) {
    if (dw) setSize(node, "H", w);
    if (dh) setSize(node, "V", h);
  } else {
    node.w = w;
    node.h = h;
  }
  if (read(node, "targetAspectRatio")) node.set("targetAspectRatio", { v: { x: w, y: h } });
  touch(node);
}

const along = (node: N): Axis => (flowOf(node) === "VERTICAL" ? "V" : "H");

/** FIXED, HUG or FILL, by way of the older properties. [pencil: accessors/layout/sizing, measured in Figma] */
function setSizing(node: N, axis: Axis, to: Sizing) {
  const parent = node.parent;
  const inside = inFlow(node);
  const fills = (yes: boolean) => {
    if (!inside) return;
    if (along(parent!) === axis) node.set("layoutGrow", { v: yes ? 1 : 0 });
    else node.set("layoutAlign", { v: yes ? "STRETCH" : "INHERIT" });
  };
  if (node.type === "TEXT") {
    const other: Axis = axis === "H" ? "V" : "H";
    const was = { [axis]: to, [other]: sizing(node, other) } as Record<Axis, Sizing>;
    fills(to === "FILL");
    // Words can't be as wide as they are while something else says how tall they are.
    if (to === "HUG" && axis === "H" && was.V === "FILL") return node.set("textAutoResize", { v: "NONE" });
    const wide = was.H === "HUG" && was.V === "HUG";
    node.set("textAutoResize", { v: wide ? "WIDTH_AND_HEIGHT" : was.V === "HUG" ? "HEIGHT" : "NONE" });
    if (axis === "V" && to === "HUG" && was.H === "HUG") node.set("textAutoResize", { v: "WIDTH_AND_HEIGHT" });
    return;
  }
  fills(to === "FILL");
  if (flows(node)) node.set(along(node) === axis ? "primaryAxisSizingMode" : "counterAxisSizingMode", { v: to === "HUG" ? "AUTO" : "FIXED" });
}

const layoutSizing = (axis: Axis): Way<N> => ({
  get: (node) => {
    // Text on its own says FIXED, whatever it does by itself. [pencil: accessors/layout/sizing]
    if (node.type === "TEXT" && !inFlow(node)) return "FIXED";
    return sizing(node, axis);
  },
  set: (node, value: Sizing) => {
    check(axis === "H" ? "layoutSizingHorizontal" : "layoutSizingVertical", { is: "literal", values: ["FIXED", "HUG", "FILL"] }, value);
    const parent = node.parent;
    const inside = !!parent && flows(parent);
    // The rules, and their words. [guide: layoutSizingHorizontal/layoutSizingVertical value rules]
    if (value !== "FIXED") {
      if (!flows(node) && !inside) no("node must be an auto-layout frame or a child of an auto-layout frame");
      if (value === "HUG" && !flows(node) && node.type !== "TEXT") no("HUG can only be set on auto-layout frames or text children of auto-layout frames");
      if (value === "FILL") {
        if (!inside) no("FILL can only be set on children of auto-layout frames");
        if (isAbsolute(node)) no("FILL cannot be set on absolute positioned auto-layout children");
      }
    }
    open(node, "layoutSizing");
    settle(node);
    setSizing(node, axis, value);
    if (value === "FILL" && (sizing(parent!, axis) === "HUG" || ownSizing(parent!, axis) === "HUG") && sizing(parent!, axis) !== "FILL") {
      node.doc.note("fill-in-hug", `A layer that fills a frame that hugs it ${axis === "H" ? "from side to side" : "from top to bottom"} has no room to fill: it's as big as its neighbours, or as it was`, node);
    }
    touch(node);
  },
});

// --- Grids ---

const inGrid = (node: N) => !!node.parent && flowOf(node.parent) === "GRID";
const isGrid = (node: N, key: string) => {
  if (flowOf(node) !== "GRID") no(`${key} can only be set on frames with layoutMode GRID`);
};
const TAKEN = "Can't place child at this position because it is occupied by another node";

/** Puts a child in a cell of its own choosing. [typings: GridLayoutMixin.appendChildAt] */
function settleIn(grid: N, child: N, row: number, column: number, refusal: string) {
  if (![row, column].every((n) => Number.isInteger(n) && n >= 0)) no(`Column index and row index must be non-negative integers, got ${column} and ${row}`);
  const [rows, columns] = [rowsIn(grid).length, columnsIn(grid).length];
  if (row >= rows || column >= columns) no(`Column index ${column} or row index ${row} out of bounds for grid with ${columns} columns and ${rows} rows`);
  clear(grid, child, row, column, read(child, "gridRowSpan") as number, read(child, "gridColumnSpan") as number, refusal);
  child.set("gridRow", { v: row });
  child.set("gridColumn", { v: column });
  touch(grid);
}

function clear(grid: N, child: N, row: number, column: number, rows: number, columns: number, refusal: string) {
  for (const other of cells(grid, true)) {
    if (other.kid === child) continue;
    if (row < other.row + other.rows && other.row < row + rows && column < other.column + other.columns && other.column < column + columns) no(`${refusal}: ${TAKEN}`);
  }
}

const span = (key: "gridRowSpan" | "gridColumnSpan"): Way<N> => ({
  get: (node) => read(node, key),
  set: (node, value: number) => {
    checkNumber(key, value, 1);
    const down = key === "gridRowSpan";
    if (!Number.isInteger(value)) no(`Property "${key}" failed validation: Expected int, received number`);
    if (!inGrid(node)) no(`Node must be a grid child to set ${down ? "row" : "column"} span`);
    const grid = node.parent!;
    const cell = cells(grid, true).find(({ kid }) => kid === node)!;
    if (read(grid, "gridItemsPositioning") === "MANUAL") {
      if ((down ? cell.row : cell.column) + value > (down ? rowsIn(grid) : columnsIn(grid)).length) no(`${down ? "Row" : "Column"} span exceeds grid ${down ? "row" : "column"} count`);
      clear(grid, node, cell.row, cell.column, down ? value : cell.rows, down ? cell.columns : value, `Cannot set ${down ? "row" : "column"} span`);
    }
    put(node, key, value);
    growRows(grid);
  },
});

const count = (key: "gridRowCount" | "gridColumnCount"): Way<N> => {
  const field = key === "gridRowCount" ? "gridRows" : "gridColumns";
  const what = key === "gridRowCount" ? "row" : "column";
  return {
    get: (node) => (read(node, field) as unknown[]).length,
    set: (node, value: number) => {
      isGrid(node, key);
      checkNumber(key, value, 1);
      if (key === "gridRowCount" && read(node, "gridAutoTracks") === "ROWS") no("Cannot set grid row count: rows are managed automatically while gridAutoTracks is ROWS");
      const list = [...(read(node, field) as { type: string; value: number }[])];
      const used = Math.max(0, ...cells(node, true).map((cell) => (what === "row" ? cell.row + cell.rows : cell.column + cell.columns)));
      if (value < used && value < list.length) no(`Cannot set grid ${what} count: Cannot delete occupied row/column`);
      while (list.length < value) list.push({ type: "FLEX", value: 1 });
      list.length = value;
      node.set(field, { v: list });
      touch(node);
    },
  };
};

/** The tracks are handed out alive: writing on one changes the grid. [typings: GridLayoutMixin.gridRowSizes] */
const trackList = (field: "gridRows" | "gridColumns"): Way<N> => ({
  get: (node) =>
    (read(node, field) as { type: string; value?: number }[]).map((_, i) => {
      const track = () => (read(node, field) as { type: string; value?: number }[])[i]!;
      const write = (change: object) => {
        node.set(field, { v: (read(node, field) as object[]).map((t, k) => (k === i ? { ...t, ...change } : t)) });
        touch(node);
      };
      return {
        get type() {
          return track().type;
        },
        set type(value: string) {
          check("type", { is: "literal", values: ["FLEX", "FIXED", "HUG"] }, value);
          const axis: Axis = field === "gridColumns" ? "H" : "V";
          // "It is not a valid state for FLEX tracks to be set on a grid when the container is set to HUG." [typings: GridTrackSize.type]
          if (value === "FLEX" && ownSizing(node, axis) === "HUG" && sizing(node, axis) !== "FILL") no(`FLEX tracks cannot be set on a grid that hugs its ${axis === "H" ? "columns" : "rows"}`);
          write({ type: value, value: value === "FLEX" ? 1 : value === "FIXED" ? (track().type === "FIXED" ? track().value : 100) : undefined });
        },
        get value() {
          return track().value as number;
        },
        set value(value: number) {
          checkNumber("value", value, 0);
          write({ value });
        },
      };
    }),
  set: (node, value: { type: string; value?: number }[]) => {
    isGrid(node, field === "gridRows" ? "gridRowSizes" : "gridColumnSizes");
    check(field === "gridRows" ? "gridRowSizes" : "gridColumnSizes", { is: "array", of: shapeNamed("GridTrackSize") }, value.map((t) => ({ type: t.type, ...(t.value !== undefined ? { value: t.value } : {}) })));
    if (value.length !== (read(node, field) as unknown[]).length) no(`Expected ${(read(node, field) as unknown[]).length} tracks, got ${value.length}`);
    node.set(field, { v: value.map((t) => ({ type: t.type, value: t.value ?? (t.type === "FLEX" ? 1 : undefined) })) });
    touch(node);
  },
});

function setFlow(node: N, value: string) {
  check("layoutMode", { is: "literal", values: ["NONE", "HORIZONTAL", "VERTICAL", "GRID"] }, value);
  if (node.type === "SLOT" && value === "GRID") no("GRID layoutMode cannot be applied to Slot frames");
  open(node, "layoutMode");
  settle(node);
  const before = flowOf(node);
  if (value === "VERTICAL" && read(node, "layoutWrap") === "WRAP") noWrapDown();
  node.set("layoutMode", { v: value });
  if (value === "GRID" && before !== "GRID") {
    // A grid has the size it's given, until it's told to hug. [pencil: accessors/layout]
    node.set("primaryAxisSizingMode", { v: "FIXED" });
    node.set("counterAxisSizingMode", { v: "FIXED" });
    for (const kid of node.kids) enterGrid(node, kid);
  }
  touch(node);
}

// --- Variables ---

/** What may follow a variable, and of which type it has to be. [typings: VariableBindableNodeField, VariableBindableTextField] */
const BINDS: Record<string, string[]> = {
  characters: ["STRING", "FLOAT"],
  visible: ["BOOLEAN"],
  fontFamily: ["STRING"],
  fontStyle: ["STRING"],
};
for (const key of ["height", "width", "itemSpacing", "paddingLeft", "paddingRight", "paddingTop", "paddingBottom", "cornerRadius", ...CORNERS, "minWidth", "maxWidth", "minHeight", "maxHeight", "counterAxisSpacing", "strokeWeight", ...SIDES, "opacity", "gridRowGap", "gridColumnGap", "fontSize", "fontWeight", "letterSpacing", "lineHeight", "paragraphSpacing", "paragraphIndent"]) BINDS[key] = ["FLOAT"];
const OF_TEXT = new Set(["fontFamily", "fontSize", "fontStyle", "fontWeight", "letterSpacing", "lineHeight", "paragraphSpacing", "paragraphIndent"]);

/** The variable a plugin means: it holds an object with an id. */
function variableOf(node: N, value: unknown, field: string) {
  if (typeof value === "string") {
    // [notes: Passing an id instead of the variable or collection throws]
    if (!legacy(node)) no(`Cannot call ${field} with a variable id. Please pass a variable object instead.`);
    const found = node.doc.variables.get(value);
    return found ?? no("could not find variable with given id");
  }
  const id = value && typeof value === "object" ? (value as { id?: string }).id : undefined;
  const found = id ? node.doc.variables.get(id) : undefined;
  return found ?? no(`Expected node, got ${value === null ? "null" : typeof value}`);
}

function bind(node: N, field: string, value: unknown) {
  // [notes: Paint variable bindings cannot use node.setBoundVariable('fills', variable)]
  if (field === "fills" || field === "strokes") no("fills and strokes variable bindings must be set on paints directly");
  const types = BINDS[field];
  if (!types) no(`Property "field" failed validation: Invalid option: expected one of ${Object.keys(BINDS).map((key) => `"${key}"`).join("|")}`);
  const has = field === "width" || field === "height" || OF_TEXT.has(field) || field in api.members[api.nodes[node.type]!]!;
  if (!has || (OF_TEXT.has(field) && node.type !== "TEXT")) no(`${field} cannot be bound on a ${node.type} node`);
  const variable = value === null ? null : variableOf(node, value, "setBoundVariable");
  if (variable && !types.includes(variable.type)) no(`variable of resolved type '${variable.type}' cannot be bound to '${field}'`);
  open(node, field === "width" || field === "height" ? "size" : field);
  if (OF_TEXT.has(field)) return bindRange(node, 0, wordsOf(node).length, field, variable?.id ?? null);
  // One binding for four corners is four bindings, and so for the sides. [notes: Binding cornerRadius binds the four corners]
  const four = field === "cornerRadius" && hasCorners(node.type) ? CORNERS : field === "strokeWeight" && hasSides(node.type) ? SIDES : null;
  if (four && !variable) {
    node.doc.note("unbind-all", `setBoundVariable("${field}", null) does nothing here: its four parts are bound, each by itself`, node);
    return;
  }
  if (field === "characters") needFonts(node);
  if (!variable) {
    if (field === "width" || field === "height") node.own.delete(field);
    else node.set(field, { v: read(node, field) });
    touch(node);
    return;
  }
  if (field === "width" || field === "height") {
    settle(node);
    setSizing(node, field === "width" ? "H" : "V", "FIXED");
    if (node.type === "TEXT") node.set("textAutoResize", { v: field === "height" ? "NONE" : "HEIGHT" });
  }
  if (field === "characters" && references(node).characters) no("characters is tied to a component property");
  for (const key of four ?? [field]) node.set(key, { v: read(node, key), follows: variable.id });
  touch(node);
}

const link = (id: string) => ({ type: "VARIABLE_ALIAS", id });

/** Everything that follows a variable: one for most fields, and a list for paints, effects and text. [notes: node.boundVariables returns a single alias for some fields] */
function boundOn(node: N) {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(BINDS)) {
    if (OF_TEXT.has(key)) continue;
    const { follows } = kept(node, key);
    if (follows) out[key] = link(follows);
  }
  if (node.type === "TEXT") {
    for (const run of runsOf(node)) for (const [key, alias] of Object.entries(aliasesOf(node, run.look))) ((out[key] ??= []) as unknown[]).push(alias);
    const fills = readTextFills(node);
    if (fills !== mixed) collect(out, "fills", fills as Record<string, unknown>[]);
  } else collect(out, "fills", paintsOf(node, "fills"));
  collect(out, "strokes", paintsOf(node, "strokes"));
  collect(out, "effects", effectsOf(node));
  if (isFramed(node.type)) collect(out, "layoutGrids", guidesOf(node));
  if (node.type === "INSTANCE" && node.chosen.size) {
    const said = [...node.chosen].filter(([, value]) => value.follows).map(([key, value]) => [key, link(value.follows!)]);
    if (said.length) out.componentProperties = Object.fromEntries(said);
  }
  return out;
}

function collect(out: Record<string, unknown>, key: string, list: Record<string, unknown>[]) {
  const found = list.flatMap((item) => [
    ...Object.values((item.boundVariables as Record<string, { id: string }> | undefined) ?? {}),
    ...((item.gradientStops as Record<string, unknown>[] | undefined) ?? []).flatMap((stop) => Object.values((stop.boundVariables as Record<string, { id: string }> | undefined) ?? {})),
  ]);
  if (found.length) out[key] = found.map(({ id }) => link(id));
}

function collectionOf(node: N, value: unknown, call: string): Collection {
  if (typeof value === "string") {
    if (!legacy(node)) no(`Cannot call ${call} with a collection id in incremental mode. Please pass the collection node instead.`);
    return node.doc.collections.get(value) ?? no(`Could not find variable collection with variableCollectionId: '${value}'`);
  }
  const id = value && typeof value === "object" ? (value as { id?: string }).id : undefined;
  return (id ? node.doc.collections.get(id) : undefined) ?? no(`Expected node, got ${value === null ? "null" : typeof value}`);
}

// --- Data ---

const space = (name: string) => {
  // [notes: setSharedPluginData namespaces must be 3–1,000 characters, and hyphens are rejected]
  if (typeof name !== "string" || name.length < 3) no("The namespace must be at least 3 characters");
  if (name.length > 1000) no("The namespace can be at most 1000 characters");
  if (!/^[A-Za-z0-9_.]+$/.test(name)) no("The namespace can only consist of alphanumeric characters, _ or .");
};
const bytes = (...parts: string[]) => parts.reduce((sum, part) => sum + Buffer.byteLength(part), 0);

/** Private and shared notes a plugin may leave on nearly anything. [typings: PluginDataMixin] */
export function data<T extends { data: N["data"] }>(all: (self: T) => N["data"] = (self) => self.data): Ways<T> {
  return {
    getPluginData: { call: (self, key: string) => all(self).own.get(key) ?? "" },
    getPluginDataKeys: { call: (self) => [...all(self).own.keys()] },
    setPluginData: {
      call: (self, key: string, value: string) => {
        checkString("key", key);
        checkString("value", value);
        if (bytes(key, value) > 102_400) no("This pluginData entry exceeds 100 kB per entry limit.");
        if (value === "") self.data.own.delete(key);
        else self.data.own.set(key, value);
      },
    },
    getSharedPluginData: {
      call: (self, name: string, key: string) => {
        space(name);
        return all(self).shared.get(name)?.get(key) ?? "";
      },
    },
    getSharedPluginDataKeys: {
      call: (self, name: string) => {
        space(name);
        return [...(all(self).shared.get(name)?.keys() ?? [])];
      },
    },
    setSharedPluginData: {
      call: (self, name: string, key: string, value: string) => {
        space(name);
        checkString("key", key);
        checkString("value", value);
        if (bytes(name, key, value) > 102_400) no("This pluginData entry exceeds 100 kB per entry limit.");
        const entries = self.data.shared.get(name) ?? new Map<string, string>();
        if (value === "") entries.delete(key);
        else entries.set(key, value);
        self.data.shared.set(name, entries);
      },
    },
  };
}

// --- Looking for nodes ---

const nodeIn = (value: unknown): N => behind<N>(value) ?? no(`Expected node, got ${value === null ? "null" : typeof value}`);

/** A page's insides can only be had once it's been loaded. [notes: Reading children on a page the plugin hasn't loaded throws] */
function loaded(node: N, what: string) {
  if (node.type === "PAGE" && !node.loaded && node !== node.doc.current && !node.doc.allLoaded && !legacy(node)) {
    no(`Cannot access property \`${what}\` on a page that has not been explicitly loaded. Remember to call \`await page.loadAsync()\` or \`await figma.loadAllPagesAsync()\` first.`);
  }
}

function* walk(node: N, skip: boolean): Generator<N> {
  for (const kid of kidsOf(node)) {
    // [typings: PluginAPI.skipInvisibleInstanceChildren]
    if (skip && kid.source && read(kid, "visible") === false) continue;
    yield kid;
    yield* walk(kid, skip);
  }
}

const looking = (what: string, run: (node: N, all: () => Generator<N>, wanted: never) => unknown): Way<N> => ({
  call: (node, wanted: never) => {
    loaded(node, what);
    if (node.type === "DOCUMENT" && /^find(All|One|AllWithCriteria)$/.test(what) && !node.doc.allLoaded && !legacy(node)) {
      no(`Cannot call ${what} with documentAccess: dynamic-page before calling figma.loadAllPagesAsync()`);
    }
    return run(node, () => walk(node, skipping.has(node.doc)), wanted);
  },
});

/** The documents whose plugin asked to pass over what's hidden in instances. */
export const skipping = new WeakSet<object>();

interface Criteria {
  types?: string[];
  pluginData?: { keys?: string[] };
  sharedPluginData?: { namespace: string; keys?: string[] };
}

const meets = (node: N, { types, pluginData, sharedPluginData }: Criteria) => {
  if (types && !types.includes(node.type)) return false;
  if (pluginData) {
    const { own } = dataOf(node);
    if (pluginData.keys ? !pluginData.keys.some((key) => own.has(key)) : !own.size) return false;
  }
  if (sharedPluginData) {
    const entries = dataOf(node).shared.get(sharedPluginData.namespace);
    if (!entries?.size || (sharedPluginData.keys && !sharedPluginData.keys.some((key) => entries.has(key)))) return false;
  }
  return true;
};

// --- Prototypes ---

/** Reactions: links from one frame to another, and from one variant to the next. [typings: ReactionMixin.reactions] */
function react(node: N, value: unknown) {
  check("reactions", { is: "array", of: shapeNamed("Reaction") }, value);
  const made = (value as Record<string, unknown>[]).map((reaction, i) => {
    const actions = (reaction.actions ?? (reaction.action ? [reaction.action] : [])) as Record<string, unknown>[];
    for (const action of actions) {
      if (action.type !== "NODE") continue;
      const to = action.destinationId as string | null;
      const found = to ? node.doc.nodes.get(to) : null;
      if (to && !found) no(`Reaction ${i} points at node "${to}", which doesn't exist`);
      const time = action.transition as { duration?: number } | null;
      // Seconds, not milliseconds. [typings: ReactionMixin.reactions, duration: 0.2]
      if ((time?.duration ?? 0) > 10) node.doc.note("long-transition", `A transition lasts ${time!.duration} seconds: Figma counts in seconds, not milliseconds`, node);
      if (action.navigation === "CHANGE_TO") {
        const from = node.type === "COMPONENT" ? node : componentAround(node);
        // "Change to" is between the variants of one set. [help: Create interactive components with variants]
        if (!found || !setOf(found) || setOf(found) !== setOf(from)) no("CHANGE_TO can only go to another variant of the component set the node is in");
      } else if (action.navigation === "NAVIGATE" && found && found.parent?.type !== "PAGE" && found.parent?.type !== "SECTION") {
        node.doc.note("navigate-inside", "NAVIGATE goes to a top-level frame, and this one is inside something", found);
      }
    }
    return { ...copied(reaction), action: copied(actions[0]), actions: copied(actions) };
  });
  put(node, "reactions", made);
}

// --- Outlines ---

/** What a node's shape is, from its own corner. */
export function shapeOfNode(node: N): { windingRule: "NONZERO" | "EVENODD" | "NONE"; list: Piece[] }[] {
  settle(node);
  const one = (list: Piece[], windingRule: "NONZERO" | "EVENODD" = "NONZERO") => [{ windingRule, list }];
  switch (node.type) {
    case "VECTOR":
      return outline(node);
    case "ELLIPSE": {
      const { startingAngle, endingAngle, innerRadius } = read(node, "arcData") as { startingAngle: number; endingAngle: number; innerRadius: number };
      return one(ellipse(node.w, node.h, startingAngle, endingAngle, innerRadius), "EVENODD");
    }
    case "POLYGON":
      return one(star(node.w, node.h, read(node, "pointCount") as number, null));
    case "STAR":
      return one(star(node.w, node.h, read(node, "pointCount") as number, read(node, "innerRadius") as number));
    case "LINE":
      return [{ windingRule: "NONE", list: [{ c: "M", p: [0, 0] }, { c: "L", p: [node.w, 0] }] }];
    default: {
      const round = hasCorners(node.type) ? (CORNERS.map((key) => read(node, key)) as [number, number, number, number]) : ([0, 0, 0, 0] as [number, number, number, number]);
      return one(rectangle(node.w, node.h, round));
    }
  }
}

/** New outlines for a vector, which is then as big as they are. */
function draw(node: N, paths: VectorPath[]) {
  open(node, "vectorPaths");
  const lists = paths.map((path) => checkedPath(path.data));
  const box = bounds(lists);
  const at = { x: node.x, y: node.y };
  const first = !(kept(node, "vectorPaths").v as VectorPath[]).length;
  node.set("vectorPaths", {
    v: paths.map((path, i) => ({ windingRule: path.windingRule, data: written(lists[i]!.map(({ c, p }) => ({ c, p: p.map((n, k) => n - (k % 2 ? box.y : box.x)) }) as Piece)) })),
  });
  settle(node);
  node.w = box.width;
  node.h = box.height;
  if (first || !inFlow(node)) moveTo(node, at.x + box.x, at.y + box.y);
  touch(node);
}

// --- Everything together ---

const round = (key: string): Way<N> => ({
  get: (node) => {
    const all = CORNERS.map((corner) => read(node, corner));
    return hasCorners(node.type) ? (all.every((r) => r === all[0]) ? all[0] : mixed) : read(node, key);
  },
  set: (node, value: unknown) => {
    checkNumber(key, value, 0);
    for (const corner of hasCorners(node.type) ? CORNERS : [key]) put(node, corner, value);
  },
});

const weight: Way<N> = {
  get: (node) => {
    if (!hasSides(node.type)) return read(node, "strokeWeight");
    const all = SIDES.map((side) => read(node, side));
    return all.every((w) => w === all[0]) ? all[0] : mixed;
  },
  set: (node, value: unknown) => {
    checkNumber("strokeWeight", value, 0);
    for (const side of hasSides(node.type) ? SIDES : ["strokeWeight"]) put(node, side, value);
  },
};

/** Handed out where a plugin holds a node: always the same object for the same node. */
export function give(node: N): object {
  node.api ??= expose<N>({
    self: node,
    type: () => api.nodes[node.type]!,
    called: () => `${node.type} node`,
    ways: WAYS,
    id: () => node.id,
    alive: (self, member) => {
      if (self.removed && !["id", "removed", "type", "toString"].includes(member)) no(`The node with id "${self.id}" does not exist`);
    },
    // [typings: BaseNodeMixin.toString]
    print: () => `[${node.type[0]}${node.type.slice(1).toLowerCase().replace(/_./g, (c) => c[1]!.toUpperCase())} ${node.id}${node.removed ? ", removed" : ` “${nameOf(node)}”`}]`,
  });
  return node.api;
}

const text = (key: string): Way<N> => ({
  get: (node) => read(node, key),
  set: (node, value: unknown) => {
    check(key, shapeOf(node, key), value);
    needFonts(node);
    put(node, key, value);
  },
});

export const WAYS: Ways<N> = {
  ...data<N>(dataOf),
  ...texts,
  ...components(give),

  // --- What every node has ---
  id: { get: (node) => node.id },
  type: { get: (node) => node.type },
  removed: { get: (node) => node.removed },
  parent: { get: (node) => node.parent && give(node.parent) },
  name: {
    get: nameOf,
    set: (node, value: unknown) => {
      if (node.type === "DOCUMENT") no("The name of the file is read-only");
      checkString("name", value);
      open(node, "name");
      if (node.type === "SLOT" && !node.source) slotRenamed(node, value as string);
      node.set("name", { v: value });
      if (node.type === "TEXT") node.set("autoRename", { v: false });
      if (node.type === "PAGE" && !node.kids.length) node.set("divider", { v: /^(\*+|–+|—+|-+| +)$/.test(value as string) });
      if (setOf(node)) {
        later();
        touch(node);
      }
    },
  },
  remove: { call: remove },
  toString: { call: (node: N) => String(give(node)) } as Way<N>,
  isAsset: { get: (node) => (node.type === "VECTOR" || isFramed(node.type)) && Math.max(node.w, node.h) <= 64 && [...everyNode(node)].every((n) => n.type === "VECTOR" || isGroup(n)) },
  getTopLevelFrame: {
    call: (node) => {
      let found: N | undefined;
      for (let at: N | null = node; at; at = at.parent) if (isFramed(at.type)) found = at;
      return found && give(found);
    },
  },
  setRelaunchData: {
    call: (node, value: Record<string, string>) => {
      check("data", { is: "record", of: { is: "string" } }, value);
      if (Object.values(value).some((line) => line.length > 1000)) no("The description of a relaunch button can be at most 1000 characters");
      node.relaunch = { ...value };
    },
  },
  getRelaunchData: { call: (node) => ({ ...node.relaunch }) },
  clone: {
    call: (node) => {
      if (node.type === "PAGE") {
        const page = node.doc.page(`${nameOf(node)}`);
        for (const kid of node.kids) insert(page, page.kids.length, kid.type === "COMPONENT" || kid.type === "COMPONENT_SET" ? notSimulated("cloning a page with components on it") : copy(kid));
        return give(page);
      }
      const made = copy(node, node.type === "SLOT" ? "FRAME" : node.type);
      const parent = pageOf(node) ?? node.doc.current;
      insert(parent, parent.kids.length, made);
      if (node.type === "COMPONENT" && setOf(node)) {
        // Out of its set there are no properties to be tied to. [notes: clone() on a variant]
        for (const inner of everyNode(made)) {
          inner.own.delete("references");
          if (inner.type === "SLOT" && !inner.source) inner.type = "FRAME";
        }
      }
      return give(made);
    },
  },

  // --- Children ---
  children: {
    get: (node) => {
      loaded(node, "children");
      return Object.freeze(kidsOf(node).map(give));
    },
  },
  appendChild: {
    call: (node, child: unknown) => {
      loaded(node, "appendChild");
      insert(node, node.kids.length, nodeIn(child));
    },
  },
  insertChild: {
    call: (node, index: number, child: unknown) => {
      loaded(node, "insertChild");
      checkNumber("index", index, 0);
      const inner = nodeIn(child);
      if (index > kidsOf(node).length) no("Cannot insert node at index greater than the number of existing siblings");
      insert(node, index, inner);
    },
  },
  findAll: looking("findAll", (_, all, wanted: ((n: object) => boolean) | undefined) => [...all()].map(give).filter((n) => !wanted || wanted(n))),
  findOne: looking("findOne", (_, all, wanted: (n: object) => boolean) => {
    for (const node of all()) if (wanted(give(node))) return give(node);
    return null;
  }),
  findChildren: looking("findChildren", (node, _, wanted: ((n: object) => boolean) | undefined) => kidsOf(node).map(give).filter((n) => !wanted || wanted(n))),
  findChild: looking("findChild", (node, _, wanted: (n: object) => boolean) => kidsOf(node).map(give).find((n) => wanted(n)) ?? null),
  findAllWithCriteria: looking("findAllWithCriteria", (_, all, wanted: Criteria) => {
    if (!wanted || typeof wanted !== "object") no('Property "criteria" failed validation: Expected object');
    for (const type of wanted.types ?? []) if (!(type in api.nodes)) no(`Property "criteria" failed validation: Invalid option: ${type} at .types`);
    return [...all()].filter((n) => meets(n, wanted)).map(give);
  }),

  // --- Place and size ---
  x: {
    get: (node) => (settle(node), node.x),
    set: (node, value: number) => {
      checkNumber("x", value);
      open(node, "x");
      settle(node);
      moved(node, value, node.y);
    },
  },
  y: {
    get: (node) => (settle(node), node.y),
    set: (node, value: number) => {
      checkNumber("y", value);
      open(node, "y");
      settle(node);
      moved(node, node.x, value);
    },
  },
  width: { get: (node) => (settle(node), node.w) },
  height: { get: (node) => (settle(node), node.h) },
  rotation: {
    get: (node) => node.turn,
    set: (node, value: number) => {
      checkNumber("rotation", value);
      open(node, "rotation");
      settle(node);
      node.turn = ((((value + 180) % 360) + 360) % 360) - 180 || 0;
      if (value === 180) node.turn = 180;
      touch(node);
    },
  },
  relativeTransform: {
    get: (node) => (settle(node), frozen(ownMatrix(node))),
    set: (node, value: Matrix) => {
      check("relativeTransform", shapeNamed("Transform"), value);
      open(node, "relativeTransform");
      settle(node);
      const [[a, b, x], [c, d, y]] = value;
      if (Math.abs(a * b + c * d) > 1e-6 || a * d - b * c < 0) notSimulated("a relativeTransform that skews or flips");
      node.turn = (Math.atan2(-c, a) * 180) / Math.PI;
      moved(node, x, y);
      touch(node);
    },
  },
  absoluteTransform: { get: (node) => frozen(pageMatrix(node)) },
  absoluteBoundingBox: { get: (node) => frozen(pageBox(node)) },
  absoluteRenderBounds: { get: (node) => frozen(drawnBox(node)) },
  resize: { call: (node, w: unknown, h: unknown) => resize(node, w, h, node.type !== "SECTION") },
  resizeWithoutConstraints: { call: (node, w: unknown, h: unknown) => resize(node, w, h, false) },
  rescale: { call: (node, scale: number) => rescale(node, scale) },
  constraints: plain("constraints", (node) => settle(node)),
  constrainProportions: {
    get: (node) => read(node, "targetAspectRatio") !== null,
    set: (node, value: boolean) => {
      check("constrainProportions", { is: "boolean" }, value);
      settle(node);
      put(node, "targetAspectRatio", value ? { x: node.w, y: node.h } : null);
    },
  },
  targetAspectRatio: { get: (node) => frozen(read(node, "targetAspectRatio")) },
  lockAspectRatio: {
    call: (node) => {
      // [typings: AspectRatioLockMixin.targetAspectRatio]
      if (node.type === "TEXT" && read(node, "textAutoResize") !== "NONE") no("Cannot lock the aspect ratio of text that resizes itself");
      settle(node);
      put(node, "targetAspectRatio", { x: node.w, y: node.h });
    },
  },
  unlockAspectRatio: { call: (node) => put(node, "targetAspectRatio", null) },
  minWidth: limit("minWidth"),
  maxWidth: limit("maxWidth"),
  minHeight: limit("minHeight"),
  maxHeight: limit("maxHeight"),

  // --- Auto layout, in it and of it ---
  layoutMode: { get: flowOf, set: setFlow },
  layoutSizingHorizontal: layoutSizing("H"),
  layoutSizingVertical: layoutSizing("V"),
  layoutAlign: plain("layoutAlign", (node) => settle(node)),
  layoutGrow: {
    get: (node) => read(node, "layoutGrow"),
    set: (node, value: number) => {
      // "0 and 1 are currently the only supported values." [typings: AutoLayoutChildrenMixin.layoutGrow]
      check("layoutGrow", { is: "literal", values: [0, 1] }, value);
      settle(node);
      put(node, "layoutGrow", value);
    },
  },
  layoutPositioning: {
    get: (node) => read(node, "layoutPositioning"),
    set: (node, value: string) => {
      check("layoutPositioning", { is: "literal", values: ["AUTO", "ABSOLUTE"] }, value);
      if (value === "ABSOLUTE" && !(node.parent && flows(node.parent))) no("Can only set layoutPositioning = ABSOLUTE if the parent node has layoutMode !== NONE");
      settle(node);
      if (value === "ABSOLUTE") for (const axis of ["H", "V"] as const) if (sizing(node, axis) === "FILL") setSizing(node, axis, "FIXED");
      put(node, "layoutPositioning", value);
    },
  },
  primaryAxisSizingMode: plain("primaryAxisSizingMode", (node) => settle(node)),
  counterAxisSizingMode: plain("counterAxisSizingMode", (node) => settle(node)),
  primaryAxisAlignItems: plain("primaryAxisAlignItems"),
  counterAxisAlignItems: plain("counterAxisAlignItems", (node, value: string) => {
    // [typings: AutoLayoutMixin.counterAxisAlignItems]
    if (value === "BASELINE" && flowOf(node) !== "HORIZONTAL") no("counterAxisAlignItems = BASELINE can only be set on horizontal auto-layout frames");
  }),
  counterAxisAlignContent: plain("counterAxisAlignContent", (node) => {
    if (read(node, "layoutWrap") !== "WRAP") no("counterAxisAlignContent can only be set on auto-layout frames with layoutWrap WRAP");
  }),
  layoutWrap: plain("layoutWrap", (node, value: string) => {
    const flow = flowOf(node);
    if (flow !== "HORIZONTAL" && flow !== "VERTICAL") no("layoutWrap can only be set on frames with layoutMode HORIZONTAL or VERTICAL");
    if (value === "WRAP" && flow === "VERTICAL") noWrapDown();
  }),
  itemSpacing: amount("itemSpacing"),
  counterAxisSpacing: {
    get: (node) => read(node, "counterAxisSpacing") ?? read(node, "itemSpacing"),
    set: (node, value: number | null) => {
      if (value !== null) checkNumber("counterAxisSpacing", value, 0);
      put(node, "counterAxisSpacing", value);
    },
  },
  paddingLeft: amount("paddingLeft", 0),
  paddingRight: amount("paddingRight", 0),
  paddingTop: amount("paddingTop", 0),
  paddingBottom: amount("paddingBottom", 0),
  horizontalPadding: both("horizontalPadding", "paddingLeft", "paddingRight"),
  verticalPadding: both("verticalPadding", "paddingTop", "paddingBottom"),
  strokesIncludedInLayout: plain("strokesIncludedInLayout"),
  itemReverseZIndex: plain("itemReverseZIndex"),
  gridRowCount: count("gridRowCount"),
  gridColumnCount: count("gridColumnCount"),
  gridRowGap: amount("gridRowGap", 0),
  gridColumnGap: amount("gridColumnGap", 0),
  gridRowSizes: trackList("gridRows"),
  gridColumnSizes: trackList("gridColumns"),
  gridAutoTracks: plain("gridAutoTracks", (node) => isGrid(node, "gridAutoTracks")),
  gridItemsPositioning: {
    get: (node) => read(node, "gridItemsPositioning"),
    set: (node, value: string) => {
      isGrid(node, "gridItemsPositioning");
      check("gridItemsPositioning", { is: "literal", values: ["MANUAL", "ROW_AUTO_FLOW"] }, value);
      const now = cells(node, true);
      put(node, "gridItemsPositioning", value);
      for (const { kid, row, column } of now) {
        if (value === "MANUAL") {
          kid.set("gridRow", { v: row });
          kid.set("gridColumn", { v: column });
        }
      }
      growRows(node);
    },
  },
  appendChildAt: {
    call: (node, child: unknown, row: number, column: number) => {
      isGrid(node, "appendChildAt");
      const inner = nodeIn(child);
      const [rows, columns] = [rowsIn(node).length, columnsIn(node).length];
      if (![row, column].every((n) => Number.isInteger(n) && n >= 0)) no(`Column index and row index must be non-negative integers, got ${column} and ${row}`);
      if (row >= rows || column >= columns) no(`Column index ${column} or row index ${row} out of bounds for grid with ${columns} columns and ${rows} rows`);
      clear(node, inner, row, column, 1, 1, "Cannot append child to grid at specified position");
      insert(node, node.kids.length, inner);
      settleIn(node, inner, row, column, "Cannot append child to grid at specified position");
      growRows(node);
    },
  },
  setGridChildPosition: {
    call: (node, row: number, column: number) => {
      if (!inGrid(node)) no("Node is not a grid child");
      if (read(node.parent!, "gridItemsPositioning") === "ROW_AUTO_FLOW") no("Cannot set the position of a grid child while gridItemsPositioning is ROW_AUTO_FLOW");
      settleIn(node.parent!, node, row, column, "Cannot set grid child position");
    },
  },
  gridRowAnchorIndex: { get: (node) => anchor(node, "row") },
  gridColumnAnchorIndex: { get: (node) => anchor(node, "column") },
  gridRowSpan: span("gridRowSpan"),
  gridColumnSpan: span("gridColumnSpan"),
  gridChildHorizontalAlign: plain("gridChildHorizontalAlign"),
  gridChildVerticalAlign: plain("gridChildVerticalAlign"),
  inferredAutoLayout: { get: () => null },
  layoutGrids: {
    get: (node) => frozen(copied(guidesOf(node))),
    set: (node, value: unknown) => put(node, "layoutGrids", checkGuides(node.doc, value)),
  },
  gridStyleId: styleId("gridStyleId"),
  setGridStyleIdAsync: { call: async (node, id: unknown) => wear(node, "gridStyleId", id) },
  guides: plain("guides"),

  // --- How it looks ---
  visible: {
    get: (node) => read(node, "visible"),
    set: (node, value: boolean) => {
      check("visible", { is: "boolean" }, value);
      const key = references(node).visible;
      const owner = key ? instanceAround(node) : null;
      const component = key ? componentAround(node) : null;
      // What a property decides is changed where the property is. [properties]
      if (key && owner) owner.chosen.set(key, { v: value });
      else if (key && component) ownerOf(component).definitions.get(key)!.value = value;
      else return put(node, "visible", value);
      touch(owner ?? node);
    },
  },
  locked: plain("locked"),
  expanded: plain("expanded"),
  opacity: amount("opacity", 0, 1),
  blendMode: plain("blendMode"),
  isMask: plain("isMask"),
  maskType: plain("maskType"),
  fills: {
    get: (node) => (node.type === "TEXT" ? readTextFills(node) : frozen(copied(paintsOf(node, "fills")))),
    set: (node, value: unknown) => {
      open(node, "fills");
      if (node.type === "TEXT") return setTextFills(node, value);
      const paints = checkPaints(node.doc, "fills", value);
      boundAgain(node, "fills", paints);
      put(node, "fills", paints);
    },
  },
  setFillsAsync: {
    call: async (node, value: unknown) => {
      if (Array.isArray(value) && value.some((paint) => paint?.type === "PATTERN")) notSimulated("pattern paints");
      (give(node) as { fills: unknown }).fills = value;
    },
  },
  fillStyleId: styleId("fillStyleId"),
  setFillStyleIdAsync: { call: async (node, id: unknown) => wear(node, "fillStyleId", id) },
  strokes: {
    get: (node) => frozen(copied(paintsOf(node, "strokes"))),
    set: (node, value: unknown) => {
      const paints = checkPaints(node.doc, "strokes", value);
      // [notes: strokes = [] drops the variable bindings on the stroke weights]
      if (!paints.length) for (const side of [...SIDES, "strokeWeight"]) if (kept(node, side).follows) node.set(side, { v: read(node, side) });
      boundAgain(node, "strokes", paints);
      put(node, "strokes", paints);
    },
  },
  setStrokesAsync: {
    call: async (node, value: unknown) => {
      if (Array.isArray(value) && value.some((paint) => paint?.type === "PATTERN")) notSimulated("pattern paints");
      (give(node) as { strokes: unknown }).strokes = value;
    },
  },
  strokeStyleId: styleId("strokeStyleId"),
  setStrokeStyleIdAsync: { call: async (node, id: unknown) => wear(node, "strokeStyleId", id) },
  strokeWeight: weight,
  strokeTopWeight: amount("strokeTopWeight", 0),
  strokeRightWeight: amount("strokeRightWeight", 0),
  strokeBottomWeight: amount("strokeBottomWeight", 0),
  strokeLeftWeight: amount("strokeLeftWeight", 0),
  strokeAlign: plain("strokeAlign"),
  strokeCap: plain("strokeCap"),
  strokeJoin: plain("strokeJoin"),
  strokeMiterLimit: amount("strokeMiterLimit", 0),
  dashPattern: plain("dashPattern", (_, value: number[]) => {
    if (value.some((n) => n < 0)) no('Property "dashPattern" failed validation: Too small: expected number to be >=0');
  }),
  cornerRadius: round("cornerRadius"),
  topLeftRadius: amount("topLeftRadius", 0),
  topRightRadius: amount("topRightRadius", 0),
  bottomLeftRadius: amount("bottomLeftRadius", 0),
  bottomRightRadius: amount("bottomRightRadius", 0),
  cornerSmoothing: amount("cornerSmoothing", 0, 1),
  effects: {
    get: (node) => frozen(copied(effectsOf(node))),
    set: (node, value: unknown) => {
      const effects = checkEffects(node.doc, value);
      boundAgain(node, "effects", effects);
      put(node, "effects", effects);
    },
  },
  effectStyleId: styleId("effectStyleId"),
  setEffectStyleIdAsync: { call: async (node, id: unknown) => wear(node, "effectStyleId", id) },
  clipsContent: plain("clipsContent"),
  overflowDirection: plain("overflowDirection"),
  numberOfFixedChildren: amount("numberOfFixedChildren", 0),
  overlayPositionType: { get: () => "CENTER" },
  overlayBackground: { get: () => frozen({ type: "NONE" }) },
  overlayBackgroundInteraction: { get: () => "NONE" },
  detachedInfo: { get: (node) => frozen(read(node, "detachedInfo")) },
  backgrounds: {
    get: (node) => frozen(copied(node.type === "PAGE" ? paintsFor(node, read(node, "backgrounds") as Record<string, unknown>[]) : paintsOf(node, "fills"))),
    set: (node, value: unknown) => {
      const paints = checkPaints(node.doc, "backgrounds", value);
      if (node.type !== "PAGE") return put(node, "fills", paints);
      // "Currently only supports a single solid color paint." [typings: PageNode.backgrounds]
      if (paints.length > 1 || paints.some((paint) => paint.type !== "SOLID")) no("Page backgrounds only support a single solid paint");
      put(node, "backgrounds", paints);
    },
  },
  backgroundStyleId: styleId("fillStyleId"),

  // --- One kind each ---
  arcData: plain("arcData"),
  pointCount: {
    get: (node) => read(node, "pointCount"),
    set: (node, value: number) => {
      checkNumber("pointCount", value, 3);
      if (!Number.isInteger(value)) no('Property "pointCount" failed validation: Expected int, received number');
      put(node, "pointCount", value);
    },
  },
  innerRadius: amount("innerRadius", 0, 1),
  booleanOperation: plain("booleanOperation"),
  sectionContentsHidden: plain("sectionContentsHidden"),
  vectorPaths: {
    get: (node) => frozen(shapeOfNode(node).map(({ windingRule, list }) => ({ windingRule, data: written(list) }))),
    set: (node, value: unknown) => {
      check("vectorPaths", { is: "array", of: shapeNamed("VectorPath") }, value);
      draw(node, value as VectorPath[]);
    },
  },
  vectorNetwork: {
    get: (node) => frozen(network(shapeOfNode(node).map(({ windingRule, list }) => ({ windingRule, data: written(list) })))),
    set: (node, value: unknown) => {
      if (!legacy(node)) dynamic("node.setVectorNetworkAsync");
      check("vectorNetwork", shapeNamed("VectorNetwork"), value);
      draw(node, fromNetwork(value as Parameters<typeof fromNetwork>[0]));
    },
  },
  setVectorNetworkAsync: {
    call: async (node, value: unknown) => {
      check("vectorNetwork", shapeNamed("VectorNetwork"), value);
      draw(node, fromNetwork(value as Parameters<typeof fromNetwork>[0]));
    },
  },
  handleMirroring: plain("handleMirroring"),
  fillGeometry: { get: (node) => frozen(shapeOfNode(node).filter((s) => s.windingRule !== "NONE").map(({ windingRule, list }) => ({ windingRule, data: written(list) }))) },

  // --- A text's box ---
  textAlignHorizontal: text("textAlignHorizontal"),
  textAlignVertical: text("textAlignVertical"),
  textAutoResize: {
    get: (node) => read(node, "textAutoResize"),
    set: (node, value: string) => {
      check("textAutoResize", { is: "literal", values: ["NONE", "WIDTH_AND_HEIGHT", "HEIGHT", "TRUNCATE"] }, value);
      needFonts(node);
      settle(node);
      if (value === "TRUNCATE") put(node, "textTruncation", "ENDING");
      put(node, "textAutoResize", value === "TRUNCATE" ? "NONE" : value);
    },
  },
  textTruncation: text("textTruncation"),
  maxLines: {
    get: (node) => read(node, "maxLines"),
    set: (node, value: number | null) => {
      if (value !== null) checkNumber("maxLines", value, 1);
      put(node, "maxLines", value);
    },
  },
  autoRename: {
    get: (node) => Boolean(kept(node, "autoRename").v),
    set: (node, value: boolean) => {
      check("autoRename", { is: "boolean" }, value);
      if (value) node.own.delete("name");
      put(node, "autoRename", value);
    },
  },
  leadingTrim: text("leadingTrim"),
  hangingPunctuation: text("hangingPunctuation"),
  hangingList: text("hangingList"),
  textStyleId: {
    get: texts.textStyleId!.get!,
    set: (node, id: string) => {
      if (!legacy(node)) dynamic("node.setTextStyleIdAsync");
      setTextStyle(node, id);
    },
  },
  setTextStyleIdAsync: {
    call: async (node, id: string) => {
      checkString("styleId", id);
      setTextStyle(node, id);
    },
  },
  setRangeTextStyleIdAsync: { call: async (node, start: number, end: number, id: string) => setTextStyle(node, id, start, end) },
  setRangeFillStyleIdAsync: { call: async (node, start: number, end: number, id: string) => setFillStyle(node, id, start, end) },
  setRangeTextStyleId: { call: (node, start: number, end: number, id: string) => (legacy(node) ? setTextStyle(node, id, start, end) : dynamic("node.setRangeTextStyleIdAsync")) },
  setRangeFillStyleId: { call: (node, start: number, end: number, id: string) => (legacy(node) ? setFillStyle(node, id, start, end) : dynamic("node.setRangeFillStyleIdAsync")) },
  setRangeBoundVariable: {
    call: (node, start: number, end: number, field: string, value: unknown) => {
      if (!OF_TEXT.has(field)) no(`Property "field" failed validation: Invalid option: expected one of ${[...OF_TEXT].map((key) => `"${key}"`).join("|")}`);
      const variable = value === null ? null : variableOf(node, value, "setRangeBoundVariable");
      if (variable && !BINDS[field]!.includes(variable.type)) no(`variable of resolved type '${variable.type}' cannot be bound to '${field}'`);
      bindRange(node, start, end, field, variable?.id ?? null);
    },
  },

  // --- Variables ---
  boundVariables: { get: (node) => frozen(boundOn(node)) },
  setBoundVariable: { call: (node, field: string, value: unknown) => bind(node, field, value) },
  explicitVariableModes: { get: (node) => frozen(Object.fromEntries(node.modes)) },
  resolvedVariableModes: { get: (node) => frozen(Object.fromEntries([...node.doc.collections.values()].filter((c) => !c.removed).map((c) => [c.id, modeOf(node, c)]))) },
  setExplicitVariableModeForCollection: {
    call: (node, value: unknown, modeId: string) => {
      const collection = collectionOf(node, value, "setExplicitVariableModeForCollection");
      if (!collection.modes.some((mode) => mode.modeId === modeId)) no(`Could not find modeId ${String(modeId)} in variable set with variableCollectionId: '${collection.id}'`);
      node.modes.set(collection.id, modeId);
      node.doc.epoch++;
    },
  },
  clearExplicitVariableModeForCollection: {
    call: (node, value: unknown) => {
      node.modes.delete(collectionOf(node, value, "clearExplicitVariableModeForCollection").id);
      node.doc.epoch++;
    },
  },

  // --- For people and for prototypes ---
  reactions: {
    get: (node) => frozen(copied(read(node, "reactions"))),
    set: (node, value: unknown) => {
      if (!legacy(node)) dynamic("node.setReactionsAsync");
      react(node, value);
    },
  },
  setReactionsAsync: { call: async (node, value: unknown) => react(node, value) },
  exportSettings: plain("exportSettings"),
  annotations: {
    get: (node) => frozen(copied(read(node, "annotations"))),
    set: (node, value: unknown) => {
      check("annotations", { is: "array", of: shapeNamed("Annotation") }, value);
      // [notes: Annotations return both label and labelMarkdown on read, but reject writing both]
      (value as Record<string, unknown>[]).forEach((a, i) => {
        if (a.label !== undefined && a.labelMarkdown !== undefined) no(`Property "annotations" failed validation: Only one of label or labelMarkdown should be given. at index ${i}`);
      });
      put(node, "annotations", (value as Record<string, unknown>[]).map((a) => ({ ...copied(a), label: a.label ?? a.labelMarkdown, labelMarkdown: a.labelMarkdown ?? a.label })));
    },
  },
  devStatus: {
    get: (node) => frozen(read(node, "devStatus")),
    set: (node, value: unknown) => {
      check("devStatus", { is: "union", of: [{ is: "null" }, { is: "object", fields: { type: { shape: { is: "literal", values: ["READY_FOR_DEV", "COMPLETED"] } }, description: { shape: { is: "string" }, optional: true } } }] }, value);
      if (node.parent?.type !== "PAGE" && node.parent?.type !== "SECTION") no("Cannot set devStatus on a node that is not directly under a page or section");
      for (let at: N | null = node.parent; at; at = at.parent) if (at.type === "SECTION" && read(at, "devStatus")) no("Cannot set devStatus on a node inside another node with non-null devStatus");
      put(node, "devStatus", copied(value));
    },
  },
  description: {
    get: (node) => node.description,
    set: (node, value: string) => {
      checkString("description", value);
      node.description = value;
    },
  },
  descriptionMarkdown: {
    get: (node) => node.description,
    set: (node, value: string) => {
      checkString("description", value);
      node.description = value;
    },
  },
  documentationLinks: {
    get: (node) => frozen(copied(node.links)),
    set: (node, value: { uri: string }[]) => {
      check("documentationLinks", { is: "array", of: shapeNamed("DocumentationLink") }, value);
      // [notes: documentationLinks takes at most one link]
      if (value.length > 1) no("Documentation links API takes a list of size 0 or 1");
      if (value.some(({ uri }) => !/^https?:\/\/\S+$/.test(uri))) no("Invalid documentation link");
      node.links = copied(value);
    },
  },
  remote: { get: () => false },
  key: { get: (node) => (node.key ||= node.doc.nextKey()) },
  getPublishStatusAsync: { call: async () => "UNPUBLISHED" },

  // --- Pages and the file ---
  loadAsync: {
    call: async (node) => {
      node.loaded = true;
    },
  },
  documentColorProfile: { get: () => "SRGB" },
  isPageDivider: { get: (node) => Boolean(read(node, "divider")) },
  selection: {
    get: (node) => Object.freeze(((read(node, "selection") as N[]) ?? []).filter((n) => !n.removed).map(give)),
    set: (node, value: unknown) => {
      if (!Array.isArray(value)) no('Property "selection" failed validation: Expected array');
      const list = [...new Set((value as unknown[]).map(nodeIn))];
      if (list.some((n) => pageOf(n) !== node)) no("The selection of a page can only include nodes in that page");
      node.set("selection", { v: list });
      node.doc.heard?.("selectionchange");
    },
  },
  selectedTextRange: {
    get: (node) => read(node, "selectedTextRange"),
    set: (node, value: unknown) => put(node, "selectedTextRange", value),
  },
  flowStartingPoints: {
    get: (node) => frozen(copied(read(node, "flowStartingPoints"))),
    set: (node, value: { nodeId: string; name: string }[]) => {
      check("flowStartingPoints", shapeOf(node, "flowStartingPoints"), value);
      for (const { nodeId } of value) {
        const found = node.doc.nodes.get(nodeId);
        if (!found || (found.parent !== node && found.parent?.type !== "SECTION")) no(`A flow can only start at a top-level frame of its page, and "${nodeId}" isn't one`);
      }
      put(node, "flowStartingPoints", copied(value));
    },
  },
  prototypeBackgrounds: {
    get: (node) => frozen(copied(read(node, "prototypeBackgrounds"))),
    set: (node, value: unknown) => put(node, "prototypeBackgrounds", checkPaints(node.doc, "prototypeBackgrounds", value)),
  },
  exportAsync: {
    call: async (node, settings?: Record<string, unknown>) => {
      loaded(node, "exportAsync");
      const format = settings?.format ?? "PNG";
      if (format !== "PNG" && format !== "JPG") notSimulated(`exportAsync as ${String(format)}`);
      const at = settings?.constraint as { type: string; value: number } | undefined;
      settle(node);
      const scale = !at ? 1 : at.type === "SCALE" ? at.value : at.type === "WIDTH" ? at.value / node.w : at.value / node.h;
      const { picture } = await import("./render/picture.ts");
      const { image } = await picture(node, { scale, type: format === "JPG" ? "jpeg" : "png" });
      return new Uint8Array(image);
    },
  },
};

function limit(key: string): Way<N> {
  return {
    get: (node) => read(node, key),
    set: (node, value: number | null) => {
      if (value !== null) {
        checkNumber(key, value, 0);
        // "Applicable only to auto-layout frames and their direct children." [typings: DimensionAndPositionMixin.minWidth]
        if (!flows(node) && !(node.parent && flows(node.parent))) no(`${key} can only be set on auto-layout frames and their children`);
      }
      settle(node);
      put(node, key, value);
    },
  };
}

function both(key: string, first: string, second: string): Way<N> {
  return {
    get: (node) => read(node, first),
    set: (node, value: number) => {
      checkNumber(key, value, 0);
      put(node, first, value);
      put(node, second, value);
    },
  };
}

function anchor(node: N, which: "row" | "column") {
  if (!inGrid(node)) return -1;
  return cells(node.parent!, true).find(({ kid }) => kid === node)?.[which] ?? -1;
}

/** Everything grows with it, down to the stroke. [notes: rescale(0) is a silent no-op] */
function rescale(node: N, scale: number) {
  checkNumber("scale", scale);
  if (scale < 0.01) return no("The scale factor must be at least 0.01");
  settle(node);
  const grow = (n: N) => {
    if (n.source) return;
    n.w *= scale;
    n.h *= scale;
    if (n !== node) {
      n.x *= scale;
      n.y *= scale;
    }
    for (const key of ["paddingLeft", "paddingRight", "paddingTop", "paddingBottom", "itemSpacing", "counterAxisSpacing", "strokeWeight", ...CORNERS, ...SIDES, "cornerRadius"]) {
      const value = kept(n, key);
      if (typeof value.v === "number" && n.own.has(key)) n.set(key, { v: value.v * scale });
    }
    if (n.type === "TEXT") {
      n.set("runs", { v: runsOf(n).map((run) => ({ end: run.end, look: { ...run.look, fontSize: { v: ((run.look.fontSize?.v as number) ?? 12) * scale } } })) });
    }
    for (const kid of n.type === "INSTANCE" ? [] : n.kids) grow(kid);
  };
  if (node.type === "INSTANCE") notSimulated("rescale on an instance");
  grow(node);
  touch(node);
}

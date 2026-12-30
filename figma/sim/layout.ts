/*
 * Where everything is and how big: auto layout, grids, constraints and groups.
 *
 * Nothing is laid out as it's written. Whoever asks for a size or a place has
 * it worked out then, for the whole of the top-level layer it's in, so a
 * plugin can make a thousand changes and pay once. Figma does the same.
 *
 * What was measured in Figma and not said in its documentation carries the
 * name of who measured it. README.md has the list.
 */
import { type N, changed, isFramed, isSeen, kept, kidsOf, mainOf, number, paintsOf, read, resolved } from "./document.ts";
import { notSimulated } from "./errors.ts";
import { bounds, pieces } from "./paths.ts";
import { typeset } from "./text.ts";

export type Axis = "H" | "V";
export type Sizing = "FIXED" | "HUG" | "FILL";

const seen = (node: N) => read(node, "visible") !== false;
export const flowOf = (node: N) => (isFramed(node.type) ? (read(node, "layoutMode") as "NONE" | "HORIZONTAL" | "VERTICAL" | "GRID") : "NONE");
export const flows = (node: N) => flowOf(node) !== "NONE";
export const isAbsolute = (node: N) => read(node, "layoutPositioning") === "ABSOLUTE";
/** Laid out by the flow it's in: not hidden, and not placed by hand. */
export const inFlow = (node: N) => !!node.parent && flows(node.parent) && !isAbsolute(node);

/** A slice of the document's life: nothing in it changes, so what's been worked out holds. */
let widthsOf = new Map<N, number>();
let heightsOf = new Map<N, number>();
let rowsOf = new Map<N, N[][]>();

/** The layer at the top of the page, or of a section, that this one is in. */
export function topOf(node: N): N {
  let at = node;
  while (at.parent && at.parent.type !== "PAGE" && at.parent.type !== "SECTION" && at.parent.type !== "DOCUMENT") at = at.parent;
  return at;
}

/** Something has changed here. Whatever shows it is laid out again too, when it's asked for. */
export function touch(node: N, done = new Set<N>()) {
  changed();
  for (let at: N | null = node; at && at.type !== "PAGE" && at.type !== "DOCUMENT"; at = at.parent) {
    if (done.has(at)) return;
    done.add(at);
    at.stale = true;
    for (const user of at.users) touch(user, done);
  }
}

/** Makes sure its size and its place are the ones it has now. */
export function settle(node: N) {
  const top = topOf(node);
  if (top.type === "PAGE" || top.type === "DOCUMENT" || top.type === "SECTION") return;
  if (!top.stale && top.settled === top.doc.epoch) return;
  layOut(top);
}

function layOut(top: N) {
  top.stale = false;
  top.settled = top.doc.epoch;
  const before = [widthsOf, heightsOf, rowsOf] as const;
  const fresh = () => {
    widthsOf = new Map();
    heightsOf = new Map();
    rowsOf = new Map();
  };
  fresh();
  try {
    seed(top);
    fresh();
    size(top);
    place(top);
  } finally {
    [widthsOf, heightsOf, rowsOf] = before;
  }
}

/** What's in an instance starts from where its source is, each time. */
function seed(node: N) {
  if (node.type === "INSTANCE" && !node.source) {
    const main = mainOf(node);
    if (main) {
      settle(main);
      node.w = main.w;
      node.h = main.h;
    }
  }
  for (const kid of kidsOf(node)) {
    const from = kid.source;
    if (from) {
      settle(from);
      kid.x = from.x;
      kid.y = from.y;
      kid.turn = from.turn;
      kid.w = from.w;
      kid.h = from.h;
    }
    seed(kid);
  }
  if (node.type === "INSTANCE") {
    if (node.sized.w !== undefined) setSize(node, "H", node.sized.w);
    if (node.sized.h !== undefined) setSize(node, "V", node.sized.h);
  }
  for (const [key, axis] of [["width", "H"], ["height", "V"]] as const) {
    const bound = kept(node, key);
    const value = bound.follows ? resolved(node, bound) : undefined;
    if (typeof value === "number") setSize(node, axis, value);
  }
  if (isGroup(node)) {
    // Its parent has to know how big it is, and it's as big as what it holds.
    for (const kid of kidsOf(node)) size(kid);
    fit(node);
  }
}

const primary = (node: N): Axis => (flowOf(node) === "VERTICAL" ? "V" : "H");

/** FIXED, HUG or FILL, from the four older properties it's a shorthand for. [typings: LayoutMixin.layoutSizingHorizontal] */
export function sizing(node: N, axis: Axis): Sizing {
  if (inFlow(node)) {
    // Along the flow it grows, and across it, it stretches. A grid counts like a row. [pencil: accessors/layout/sizing]
    if (primary(node.parent!) === axis ? read(node, "layoutGrow") === 1 : read(node, "layoutAlign") === "STRETCH") return "FILL";
  }
  return ownSizing(node, axis);
}

export function ownSizing(node: N, axis: Axis): Sizing {
  if (node.type === "TEXT") {
    const how = read(node, "textAutoResize");
    return how === "WIDTH_AND_HEIGHT" || (how === "HEIGHT" && axis === "V") ? "HUG" : "FIXED";
  }
  if (flows(node)) return read(node, primary(node) === axis ? "primaryAxisSizingMode" : "counterAxisSizingMode") === "AUTO" ? "HUG" : "FIXED";
  return "FIXED";
}

const isTurned = (node: N) => Math.abs(node.turn % 180) > 1e-6;

/** The box a turned layer takes up, from the corner it turns about. */
export function turnedBox(node: { w: number; h: number; turn: number }) {
  const a = (node.turn * Math.PI) / 180;
  // A quarter turn is a quarter turn, and not nearly.
  const [cos, sin] = [Math.cos(a), Math.sin(a)].map((n) => (Math.abs(n) < 1e-12 ? 0 : n)) as [number, number];
  const xs = [0, cos * node.w, sin * node.h, cos * node.w + sin * node.h];
  const ys = [0, -sin * node.w, cos * node.h, cos * node.h - sin * node.w];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

const outer = (node: N, axis: Axis) => {
  if (!node.turn) return axis === "H" ? node.w : node.h;
  const box = turnedBox(node);
  return axis === "H" ? box.width : box.height;
};

/** Between its smallest and its largest. Only auto layout has them. [typings: DimensionAndPositionMixin.minWidth] */
function between(node: N, axis: Axis, value: number) {
  if (!flows(node) && !(node.parent && flows(node.parent))) return value;
  const least = read(node, axis === "H" ? "minWidth" : "minHeight") as number | null;
  const most = read(node, axis === "H" ? "maxWidth" : "maxHeight") as number | null;
  if (most !== null) value = Math.min(value, most);
  if (least !== null) value = Math.max(value, least);
  return value;
}

/** The room round what a frame holds: its padding, and its stroke when that counts. */
function insets(node: N) {
  const strokes = [0, 0, 0, 0];
  // Only a stroke inside the frame, that can be seen, takes room. [pencil: strokes-in-layout]
  if (read(node, "strokesIncludedInLayout") && read(node, "strokeAlign") === "INSIDE" && paintsOf(node, "strokes").some(isSeen)) {
    ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"].forEach((key, i) => (strokes[i] = number(node, key)));
  }
  return {
    t: number(node, "paddingTop") + strokes[0]!,
    r: number(node, "paddingRight") + strokes[1]!,
    b: number(node, "paddingBottom") + strokes[2]!,
    l: number(node, "paddingLeft") + strokes[3]!,
  };
}

const around = (node: N, axis: Axis) => {
  const { t, r, b, l } = insets(node);
  return axis === "H" ? l + r : t + b;
};

export const flowKids = (node: N) => kidsOf(node).filter((kid) => seen(kid) && !isAbsolute(kid));

const isSpread = (node: N) => String(read(node, "primaryAxisAlignItems")).startsWith("SPACE");
/** Spread out, the space between is whatever's left over. */
const gapOf = (node: N) => (isSpread(node) ? 0 : number(node, "itemSpacing"));
/** Between the lines of a row that wraps. Spread out, it's what's left over again. [typings: counterAxisAlignContent] */
export const crossGapOf = (node: N) => (read(node, "counterAxisAlignContent") === "SPACE_BETWEEN" ? 0 : ((read(node, "counterAxisSpacing") as number | null) ?? number(node, "itemSpacing")));
const wraps = (node: N) => read(node, "layoutWrap") === "WRAP";

/**
 * What a layer adds to the frame that hugs it. A layer that fills has nothing
 * to say about how big its parent is, unless it has a flow of its own, and
 * then it's what that holds. Along the flow it keeps the size it had.
 * [pencil: hug-fill, measured in Figma]
 */
function share(kid: N, axis: Axis, along: boolean): number | null {
  const how = isTurned(kid) ? "FIXED" : sizing(kid, axis);
  if (how === "FIXED") {
    if (axis === "V") return between(kid, axis, isTurned(kid) ? outer(kid, axis) : ratioHeight(kid) ?? kid.h);
    return between(kid, axis, outer(kid, axis));
  }
  if (how === "HUG" || flows(kid)) return natural(kid, axis);
  return along ? between(kid, axis, axis === "H" ? kid.w : kid.h) : null;
}

/** The height a locked ratio gives a layer whose width its parent decides. [typings: AspectRatioLockMixin] */
function ratioHeight(kid: N) {
  const ratio = read(kid, "targetAspectRatio") as { x: number; y: number } | null;
  return ratio && sizing(kid, "H") === "FILL" ? (kid.w * ratio.y) / ratio.x : null;
}

/** As big as what it holds. Heights are asked for once the widths are known. */
function natural(node: N, axis: Axis): number {
  const known = (axis === "H" ? widthsOf : heightsOf).get(node);
  if (known !== undefined) return known;
  let value: number;
  if (node.type === "TEXT") {
    if (axis === "H") value = typeset(node, null).width;
    else {
      const free = read(node, "textAutoResize") === "WIDTH_AND_HEIGHT" && typeset(node, null).width <= node.w + 0.01;
      value = typeset(node, free ? null : node.w).height;
    }
  } else {
    const kids = flowKids(node);
    const now = axis === "H" ? node.w : node.h;
    if (!flows(node) || !kids.length)
      // A frame with nothing in it to hug keeps the size it has. [pencil: accessors/layout/empty-hug]
      value = now;
    else if (flowOf(node) === "GRID") value = tracks(node, axis, null).reduce((sum, t) => sum + t, 0) + around(node, axis) + gridGaps(node, axis);
    else if (primary(node) === axis) {
      value = around(node, axis) + kids.reduce((sum, kid) => sum + (share(kid, axis, true) ?? 0), 0) + gapOf(node) * (kids.length - 1);
    } else if (wraps(node) && axis === "V") {
      const lines = rowsOf.get(node) ?? [kids];
      value = around(node, axis) + lines.reduce((sum, line) => sum + tallest(line), 0) + crossGapOf(node) * (lines.length - 1);
    } else {
      const shares = kids.map((kid) => share(kid, axis, false)).filter((s) => s !== null);
      value = shares.length ? around(node, axis) + (axis === "V" ? tallest(kids) : Math.max(...shares)) : now;
      if (!shares.length) node.doc.note("fill-in-hug", `Every layer of a frame that hugs fills it ${axis === "H" ? "across" : "from top to bottom"}, so nothing says how big it is and it keeps the size it had`, node);
    }
  }
  value = Math.max(0, between(node, axis, value));
  (axis === "H" ? widthsOf : heightsOf).set(node, value);
  return value;
}

/** How tall a row has to be for all of it. Where letters stand on one line, what hangs under it counts as well. */
function tallest(line: N[]) {
  const tall = line.map((kid) => share(kid, "V", false) ?? 0);
  const row = line[0]?.parent;
  if (!row || read(row, "counterAxisAlignItems") !== "BASELINE" || flowOf(row) !== "HORIZONTAL") return Math.max(0, ...tall);
  let above = 0;
  let below = 0;
  line.forEach((kid, i) => {
    if (isTurned(kid) || sizing(kid, "V") === "FILL") {
      below = Math.max(below, tall[i]! - above);
      return;
    }
    // Where it stands depends on what's in it, so that has to be put in its place first.
    setSize(kid, "V", tall[i]!);
    heights(kid);
    place(kid);
    const stands = baseline(kid);
    above = Math.max(above, stands);
    below = Math.max(below, tall[i]! - stands);
  });
  return Math.max(above + below, ...tall);
}

/** Whether a layer stands on the line the letters stand on. One that fills the row can't. */
const stands = (kid: N) => isTurned(kid) || sizing(kid, "V") !== "FILL";

/** Gives it a size, and moves what hangs on its edges. */
export function setSize(node: N, axis: Axis, to: number) {
  const from = axis === "H" ? node.w : node.h;
  if (axis === "H") node.w = to;
  else node.h = to;
  if (from === to) return;
  const flowing = flows(node);
  const origin = isGroup(node) ? (axis === "H" ? node.x : node.y) : 0;
  for (const kid of kidsOf(node)) {
    if (!flowing || isAbsolute(kid)) hang(kid, axis, from, to, origin);
  }
}

export const isGroup = (node: N) => node.type === "GROUP" || node.type === "BOOLEAN_OPERATION";

/** Constraints. A side moves by whole pixels, however the frame grew. [pencil: absolute/constraints, measured in Figma] */
function hang(kid: N, axis: Axis, from: number, to: number, origin: number) {
  if (isGroup(kid)) {
    // A group has no constraints of its own: what's in it has. [typings: ConstraintMixin.constraints]
    for (const inner of kidsOf(kid)) hang(inner, axis, from, to, origin);
    return;
  }
  const { horizontal, vertical } = read(kid, "constraints") as { horizontal: string; vertical: string };
  const how = axis === "H" ? horizontal : vertical;
  const by = Math.round(to) - Math.round(from);
  const size = axis === "H" ? kid.w : kid.h;
  const move = (value: number) => {
    if (axis === "H") kid.x += value;
    else kid.y += value;
  };
  if (how === "MAX") move(by);
  else if (how === "CENTER") move(Math.round(to / 2) - Math.round(from / 2));
  else if (how === "STRETCH") {
    if (!isTurned(kid)) setSize(kid, axis, Math.abs(size + by));
  } else if (how === "SCALE" && from) {
    const ratio = to / from;
    move(((axis === "H" ? kid.x : kid.y) - origin) * (ratio - 1));
    if (!isTurned(kid)) setSize(kid, axis, size * ratio);
  }
}

/** Widths from the top down, then heights from the bottom up and down again. */
function size(top: N) {
  setSize(top, "H", topSize(top, "H"));
  widths(top);
  setSize(top, "V", topSize(top, "V"));
  heights(top);
}

function topSize(node: N, axis: Axis) {
  if (ownSizing(node, axis) === "HUG") return natural(node, axis);
  return between(node, axis, axis === "H" ? node.w : node.h);
}

/** Those a flow doesn't size: they're as big as they are, or as what they hold. */
function alone(node: N, axis: Axis, next: (kid: N) => void) {
  const flowing = flows(node);
  for (const kid of kidsOf(node)) {
    if (flowing && seen(kid) && !isAbsolute(kid)) continue;
    setSize(kid, axis, topSize(kid, axis));
    next(kid);
  }
}

/** Divides what's left among those that fill, none past its own limits. */
function divide(kids: N[], room: number, axis: Axis) {
  const given = new Map<N, number>();
  let open = [...kids];
  let left = room;
  while (open.length) {
    const each = left / open.length;
    const held = open.filter((kid) => Math.abs(between(kid, axis, Math.max(0, each)) - Math.max(0, each)) > 1e-9);
    // Those past a limit take it, and the others share the rest.
    if (!held.length) {
      for (const kid of open) given.set(kid, Math.max(0, each));
      break;
    }
    const over = held.reduce((sum, kid) => sum + between(kid, axis, Math.max(0, each)) - each, 0);
    const fixed = held.filter((kid) => (over >= 0 ? between(kid, axis, Math.max(0, each)) >= each : between(kid, axis, Math.max(0, each)) <= each));
    for (const kid of fixed.length ? fixed : held) {
      const value = between(kid, axis, Math.max(0, each));
      given.set(kid, value);
      left -= value;
    }
    open = open.filter((kid) => !given.has(kid));
  }
  // Without any room, a layer that fills is a pixel wide. [pencil: fill-minimum, measured in Figma]
  for (const [kid, value] of given) given.set(kid, Math.max(1, value));
  return given;
}

function widths(node: N) {
  alone(node, "H", widths);
  const flow = flowOf(node);
  if (flow === "NONE") return;
  const kids = flowKids(node);
  const room = node.w - around(node, "H");
  if (flow === "GRID") {
    const columns = tracks(node, "H", room);
    const gap = number(node, "gridColumnGap");
    for (const { kid, column, columns: span } of cells(node)) {
      const cell = sum(columns, column, span) + gap * (span - 1);
      setSize(kid, "H", sizeIn(kid, "H", cell));
      widths(kid);
    }
    return;
  }
  if (flow === "VERTICAL") {
    for (const kid of kids) {
      setSize(kid, "H", sizeIn(kid, "H", room));
      widths(kid);
    }
    return;
  }
  const lines = wraps(node) && ownOrFill(node, "H") !== "HUG" ? broken(node, kids, room) : [kids];
  rowsOf.set(node, lines);
  for (const line of lines) along(node, line, "H", room, widths);
}

const ownOrFill = (node: N, axis: Axis) => (inFlow(node) && sizing(node, axis) === "FILL" ? "FILL" : ownSizing(node, axis));

function heights(node: N) {
  alone(node, "V", heights);
  const flow = flowOf(node);
  if (flow === "NONE") return;
  const kids = flowKids(node);
  const room = node.h - around(node, "V");
  if (flow === "GRID") {
    const rows = tracks(node, "V", room);
    const gap = number(node, "gridRowGap");
    for (const { kid, row, rows: span } of cells(node)) {
      const cell = sum(rows, row, span) + gap * (span - 1);
      setSize(kid, "V", sizeIn(kid, "V", cell));
      heights(kid);
    }
    return;
  }
  if (flow === "VERTICAL") {
    along(node, kids, "V", room, heights);
    return;
  }
  const lines = rowsOf.get(node) ?? [kids];
  const tall = lineHeights(node, lines, room);
  lines.forEach((line, i) => {
    for (const kid of line) {
      setSize(kid, "V", sizeIn(kid, "V", tall[i]!));
      heights(kid);
    }
  });
}

/** How tall each line of a wrapped row is. */
function lineHeights(node: N, lines: N[][], room: number) {
  if (lines.length < 2) return [room];
  const tall = lines.map(tallest);
  const all = lines.flat();
  // "If all children have layoutAlign STRETCH, the tracks will stretch to fill." [typings: counterAxisAlignContent]
  if (read(node, "counterAxisAlignContent") === "AUTO" && ownSizing(node, "V") !== "HUG" && all.every((kid) => sizing(kid, "V") === "FILL")) {
    const each = (room - crossGapOf(node) * (lines.length - 1)) / lines.length;
    return tall.map((h) => Math.max(h, each));
  }
  return tall;
}

/** One line along its flow: some have a size, and the others share what's left. */
function along(node: N, line: N[], axis: Axis, room: number, next: (kid: N) => void) {
  const fills = ownOrFill(node, axis) === "HUG" ? [] : line.filter((kid) => !isTurned(kid) && sizing(kid, axis) === "FILL");
  let used = gapOf(node) * Math.max(0, line.length - 1);
  for (const kid of line) {
    if (fills.includes(kid)) continue;
    const value = isTurned(kid) ? null : (share(kid, axis, true) ?? 0);
    if (value !== null) setSize(kid, axis, value);
    used += value ?? outer(kid, axis);
  }
  const given = divide(fills, room - used, axis);
  for (const kid of line) {
    const value = given.get(kid);
    if (value !== undefined) setSize(kid, axis, value);
    next(kid);
  }
}

/** The size of a layer across the flow, or in a grid's cell. */
function sizeIn(kid: N, axis: Axis, room: number) {
  if (isTurned(kid)) return axis === "H" ? kid.w : kid.h;
  const how = sizing(kid, axis);
  if (how === "FILL") return Math.max(1, between(kid, axis, Math.max(0, room)));
  if (how === "HUG") return natural(kid, axis);
  return between(kid, axis, axis === "V" ? (ratioHeight(kid) ?? kid.h) : kid.w);
}

/** How many lines a row that wraps comes to. */
export const lineCount = (node: N) => (wraps(node) && ownOrFill(node, "H") !== "HUG" ? broken(node, flowKids(node), node.w - around(node, "H")).length : 1);

function broken(node: N, kids: N[], room: number) {
  const lines: N[][] = [];
  const gap = gapOf(node);
  let line: N[] = [];
  let used = 0;
  for (const kid of kids) {
    // One that fills needs no more than its smallest.
    const wide = sizing(kid, "H") === "FILL" ? Math.max(1, between(kid, "H", 0)) : (share(kid, "H", true) ?? 0);
    if (line.length && used + gap + wide > room + 0.01) {
      lines.push(line);
      line = [];
      used = 0;
    }
    used += (line.length ? gap : 0) + wide;
    line.push(kid);
  }
  if (line.length) lines.push(line);
  return lines;
}

// --- Grids ---

interface Cell {
  kid: N;
  row: number;
  column: number;
  rows: number;
  columns: number;
}
type Track = { type: "FLEX" | "FIXED" | "HUG"; value?: number };

export const rowsIn = (node: N) => read(node, "gridRows") as Track[];
export const columnsIn = (node: N) => read(node, "gridColumns") as Track[];

/** Who's where. By hand each keeps its cell; flowing, they take the next free one in order. [typings: gridItemsPositioning] */
export function cells(node: N, all = false): Cell[] {
  const kids = all ? kidsOf(node).filter((kid) => !isAbsolute(kid)) : flowKids(node);
  const flowing = read(node, "gridItemsPositioning") === "ROW_AUTO_FLOW";
  const width = columnsIn(node).length;
  const taken = new Set<string>();
  const fits = (row: number, column: number, rows: number, columns: number) => {
    if (column + columns > width) return false;
    for (let r = row; r < row + rows; r++) for (let c = column; c < column + columns; c++) if (taken.has(`${r} ${c}`)) return false;
    return true;
  };
  const take = (cell: Cell) => {
    for (let r = cell.row; r < cell.row + cell.rows; r++) for (let c = cell.column; c < cell.column + cell.columns; c++) taken.add(`${r} ${c}`);
    return cell;
  };
  const out: Cell[] = [];
  const later: N[] = [];
  for (const kid of kids) {
    const row = read(kid, "gridRow") as number | null;
    const column = read(kid, "gridColumn") as number | null;
    if (flowing || row === null || column === null) later.push(kid);
    else out.push(take({ kid, row, column, rows: number(kid, "gridRowSpan"), columns: number(kid, "gridColumnSpan") }));
  }
  let at = 0;
  for (const kid of later) {
    const rows = number(kid, "gridRowSpan");
    const columns = Math.min(width, number(kid, "gridColumnSpan"));
    while (!fits(Math.floor(at / width), at % width, rows, columns)) at++;
    out.push(take({ kid, row: Math.floor(at / width), column: at % width, rows, columns }));
  }
  return out;
}

const sum = (list: number[], from: number, count: number) => list.slice(from, from + count).reduce((a, b) => a + b, 0);
const gridGaps = (node: N, axis: Axis) => number(node, axis === "H" ? "gridColumnGap" : "gridRowGap") * Math.max(0, (axis === "H" ? columnsIn(node) : rowsIn(node)).length - 1);

/** How wide each column is, or how tall each row. [typings: GridTrackSize] [pencil: grid/tracks, measured in Figma] */
export function tracks(node: N, axis: Axis, room: number | null): number[] {
  const list = [...(axis === "H" ? columnsIn(node) : rowsIn(node))];
  const placed = cells(node).map((cell) => (axis === "H" ? { kid: cell.kid, at: cell.column, span: cell.columns } : { kid: cell.kid, at: cell.row, span: cell.rows }));
  for (const { at, span } of placed) while (list.length < at + span) list.push({ type: "FLEX", value: 1 });
  // A share of nothing is nothing: a grid that hugs has no room to share, so those fit what they hold.
  const kind = list.map((track) => (track.type === "FLEX" && room === null ? "HUG" : track.type));
  const gap = number(node, axis === "H" ? "gridColumnGap" : "gridRowGap");
  const sizes = list.map((track, i) => (kind[i] === "FIXED" ? (track.value ?? 0) : 0));
  const holds = list.map(() => false);
  const want = (kid: N) => share(kid, axis, false);
  for (const { kid, at, span } of placed) {
    const value = span === 1 && kind[at] === "HUG" ? want(kid) : null;
    if (value === null) continue;
    holds[at] = true;
    sizes[at] = Math.max(sizes[at]!, value);
  }
  for (const { kid, at, span } of placed.filter((p) => p.span > 1).sort((a, b) => a.span - b.span)) {
    const over = Array.from({ length: span }, (_, i) => at + i);
    if (over.some((i) => kind[i] === "FLEX")) continue;
    const value = want(kid);
    const hugs = over.filter((i) => kind[i] === "HUG");
    if (value === null || !hugs.length) continue;
    const more = value - gap * (span - 1) - over.reduce((total, i) => total + sizes[i]!, 0);
    // The ones with nothing else in them take what's missing, and if all have something, all do.
    const empty = hugs.filter((i) => !holds[i]);
    const takers = empty.length ? empty : hugs;
    if (more > 0) for (const i of takers) sizes[i]! += more / takers.length;
    for (const i of hugs) holds[i] = true;
  }
  if (room === null) return sizes;
  const parts = list.map((track, i) => (kind[i] === "FLEX" ? (track.value ?? 1) : kind[i] === "HUG" && !holds[i] ? 1 : 0));
  const whole = parts.reduce((a, b) => a + b, 0);
  const left = Math.max(0, room - gap * (list.length - 1) - sizes.reduce((a, b) => a + b, 0));
  return sizes.map((size, i) => (parts[i] ? (left * parts[i]!) / whole : size));
}

// --- Places ---

export function moveTo(node: N, x: number, y: number) {
  if (isGroup(node)) {
    // What's in a group is placed from the frame round it, so it all moves along. [typings: relativeTransform, Container parent]
    const [dx, dy] = [x - node.x, y - node.y];
    for (const kid of kidsOf(node)) moveTo(kid, kid.x + dx, kid.y + dy);
  }
  node.x = x;
  node.y = y;
}

/** Puts the box a layer takes up at a place. */
function put(kid: N, left: number, top: number) {
  if (!kid.turn) return moveTo(kid, left, top);
  const box = turnedBox(kid);
  moveTo(kid, left - box.x, top - box.y);
}

const lead = (how: string, left: number) => (how === "CENTER" ? left / 2 : how === "MAX" ? left : 0);

function place(node: N) {
  for (const kid of kidsOf(node)) place(kid);
  if (isGroup(node)) return fit(node);
  const flow = flowOf(node);
  if (flow === "NONE") return;
  const kids = flowKids(node);
  const { l, r, t, b } = insets(node);
  if (flow === "GRID") {
    const columns = tracks(node, "H", node.w - l - r);
    const rows = tracks(node, "V", node.h - t - b);
    const [gx, gy] = [number(node, "gridColumnGap"), number(node, "gridRowGap")];
    for (const cell of cells(node)) {
      const wide = sum(columns, cell.column, cell.columns) + gx * (cell.columns - 1);
      const tall = sum(rows, cell.row, cell.rows) + gy * (cell.rows - 1);
      const x = l + sum(columns, 0, cell.column) + gx * cell.column;
      const y = t + sum(rows, 0, cell.row) + gy * cell.row;
      put(cell.kid, x + lead(String(read(cell.kid, "gridChildHorizontalAlign")), wide - outer(cell.kid, "H")), y + lead(String(read(cell.kid, "gridChildVerticalAlign")), tall - outer(cell.kid, "V")));
    }
    return;
  }
  const main = primary(node);
  const cross: Axis = main === "H" ? "V" : "H";
  const lines = main === "H" ? (rowsOf.get(node) ?? [kids]) : [kids];
  const [wide, tall] = [Math.max(0, node.w - l - r), Math.max(0, node.h - t - b)];
  const [from, room] = main === "H" ? [l, wide] : [t, tall];
  const [start, breadth] = main === "H" ? [t, tall] : [l, wide];
  const how = String(read(node, "primaryAxisAlignItems"));
  const across = String(read(node, "counterAxisAlignItems"));
  const thick = main === "H" ? lineHeights(node, lines, breadth) : [breadth];
  // Several lines are spread out, or stand together where the others would. [typings: counterAxisAlignContent]
  let between = crossGapOf(node);
  let y = start;
  if (lines.length > 1) {
    const used = thick.reduce((a, c) => a + c, 0);
    if (read(node, "counterAxisAlignContent") === "SPACE_BETWEEN") between = Math.max(0, (breadth - used) / (lines.length - 1));
    else y += lead(across, breadth - used - between * (lines.length - 1));
  }
  lines.forEach((line, i) => {
    const used = line.reduce((total, kid) => total + outer(kid, main), 0);
    let gap = gapOf(node);
    let x = from;
    const left = room - used - (isSpread(node) ? 0 : gap * (line.length - 1));
    if (isSpread(node)) {
      const free = Math.max(0, left);
      if (how === "SPACE_BETWEEN") gap = line.length > 1 ? free / (line.length - 1) : 0;
      else if (how === "SPACE_EVENLY") x += gap = free / (line.length + 1);
      else {
        gap = free / line.length;
        x += gap / 2;
      }
    } else x += lead(how, left);
    const feet = across === "BASELINE" && main === "H" ? line.map((kid) => (stands(kid) ? baseline(kid) : null)) : [];
    const deepest = Math.max(0, ...feet.map((foot) => foot ?? 0));
    line.forEach((kid, k) => {
      const foot = feet[k];
      const off = feet.length ? (foot === null || foot === undefined ? 0 : deepest - foot) : !isTurned(kid) && sizing(kid, cross) === "FILL" ? 0 : lead(across, thick[i]! - outer(kid, cross));
      if (main === "H") put(kid, x, y + off);
      else put(kid, y + off, x);
      x += outer(kid, main) + gap;
    });
    y += thick[i]! + between;
  });
}

/** From a layer's top to where its first words stand, or to its foot. */
export function baseline(node: N): number {
  if (node.turn) return outer(node, "V");
  if (node.type === "TEXT") {
    const set = typeset(node, read(node, "textAutoResize") === "WIDTH_AND_HEIGHT" ? null : node.w);
    const free = node.h - set.height;
    const how = read(node, "textAlignVertical");
    return (set.lines[0]?.baseline ?? node.h) + (how === "CENTER" ? free / 2 : how === "BOTTOM" ? free : 0);
  }
  if (flows(node)) {
    const first = flowKids(node)[0];
    if (first) return first.y + baseline(first);
  }
  return node.h;
}

/** A group is as big as what it shows. [pencil: grouping/coordinates] [typings: GroupNode] */
function fit(group: N) {
  const all = kidsOf(group);
  const list = all.filter(seen);
  // A mask hides what's past it, so the group ends where the mask does.
  const mask = group.type === "GROUP" && list[0] && read(list[0], "isMask") ? [list[0]] : list;
  if (!mask.length) {
    group.w = group.h = 0;
    return;
  }
  const boxes = mask.map((kid) => {
    const box = turnedBox(kid);
    return { l: kid.x + box.x, t: kid.y + box.y, r: kid.x + box.x + box.width, b: kid.y + box.y + box.height };
  });
  const how = group.type === "BOOLEAN_OPERATION" ? read(group, "booleanOperation") : "UNION";
  // Near enough for a cut-out: Figma takes the box of what's left. [pencil: grouping/boolean-bounds]
  const use = how === "SUBTRACT" ? boxes.slice(0, 1) : boxes;
  const pick = how === "INTERSECT" ? { l: Math.max(...use.map((b) => b.l)), t: Math.max(...use.map((b) => b.t)), r: Math.min(...use.map((b) => b.r)), b: Math.min(...use.map((b) => b.b)) } : { l: Math.min(...use.map((b) => b.l)), t: Math.min(...use.map((b) => b.t)), r: Math.max(...use.map((b) => b.r)), b: Math.max(...use.map((b) => b.b)) };
  group.x = pick.l;
  group.y = pick.t;
  group.w = Math.max(0, pick.r - pick.l);
  group.h = Math.max(0, pick.b - pick.t);
}

/** The outline of a vector the size it has now. It's kept as it was drawn. */
export function outline(node: N): { windingRule: "NONZERO" | "EVENODD" | "NONE"; list: ReturnType<typeof pieces> }[] {
  const paths = (kept(node, "vectorPaths").v as { windingRule: "NONZERO" | "EVENODD" | "NONE"; data: string }[]).map((path) => ({ windingRule: path.windingRule, list: pieces(path.data) }));
  const box = bounds(paths.map((path) => path.list));
  const sx = box.width > 1e-6 ? node.w / box.width : 1;
  const sy = box.height > 1e-6 ? node.h / box.height : 1;
  if (Math.abs(sx - 1) < 1e-6 && Math.abs(sy - 1) < 1e-6 && Math.abs(box.x) < 1e-6 && Math.abs(box.y) < 1e-6) return paths;
  return paths.map(({ windingRule, list }) => ({
    windingRule,
    list: list.map(({ c, p }) => ({ c, p: p.map((n, i) => (i % 2 ? (n - box.y) * sy : (n - box.x) * sx)) }) as (typeof list)[number]),
  }));
}

export function noWrapDown(): never {
  notSimulated("layoutWrap WRAP on a frame that flows down");
}

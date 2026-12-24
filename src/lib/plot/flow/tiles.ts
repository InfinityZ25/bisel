/*
 * Sizes within sizes: a tree, and where each of its parts is as a tile inside
 * the one it's a part of. As near to square as they come, largest first, and
 * once they've been laid they keep their rows while the figures change, so a
 * tile only grows or shrinks where it is.
 */

export type TreemapItem = {
  /** Its own among all of them. Without it, the names on the way to it. */
  id?: string;
  name: string;
  /** What it's called where its name has no room: a code, or a few letters. */
  short?: string;
  /** How much it is. What has parts is as much as they are together. */
  value?: number;
  /** A second figure, shown as its colour. What has parts gets its own from theirs: see `of`. */
  shade?: number;
  children?: readonly TreemapItem[];
};

/** What a second figure of many together is: what they have on average by their size, the least or the most of them, or how much they've changed as one when each figure is a share of what it was. */
export type ShadeOf = "average" | "change" | "least" | "most";

/** All of them one after another, each before what's in it. The whole is number 0. */
export type Tree = {
  readonly ids: readonly string[];
  readonly names: readonly string[];
  /** "" for whoever has no shorter name. */
  readonly shorts: readonly string[];
  readonly at: ReadonlyMap<string, number>;
  /** -1 for the whole. */
  readonly parent: Int32Array;
  readonly depth: Uint8Array;
  readonly kids: readonly (readonly number[])[];
  readonly value: Float64Array;
  /** NaN where nobody said. */
  readonly shade: Float64Array;
  /** How much larger or smaller it is than it was, where the second figure says how it has changed. */
  readonly gained: Float64Array | null;
  /** How many it has in it that have nothing in them. 1 for one of those. */
  readonly inside: Uint32Array;
};

const known = (value: number | undefined): value is number => value !== undefined && Number.isFinite(value);

/** What isn't a figure, or is less than nothing, has no size, and what's no second figure is none. */
export function treeOf(name: string, items: readonly TreemapItem[], of: ShadeOf = "average"): Tree {
  const [ids, names, shorts, parents, depths, kids]: [string[], string[], string[], number[], number[], number[][]] = [[], [], [], [], [], []];
  const [values, shades]: [number[], number[]] = [[], []];
  const at = new Map<string, number>();
  const add = (item: TreemapItem, parent: number) => {
    const index = ids.length;
    let id = item.id ?? (parent > 0 ? `${ids[parent]}/${item.name}` : parent ? "" : item.name);
    // Two of a name in one place are still two.
    for (let twin = 2, own = id; at.has(id); twin += 1) id = `${own} ${twin}`;
    const whole = !item.children?.length;
    ids.push(id);
    names.push(item.name);
    shorts.push(item.short ?? "");
    parents.push(parent);
    depths.push(parent < 0 ? 0 : depths[parent] + 1);
    values.push(whole && known(item.value) ? Math.max(0, item.value) : 0);
    shades.push(whole && known(item.shade) ? item.shade : Number.NaN);
    kids.push([]);
    at.set(id, index);
    if (parent >= 0) kids[parent].push(index);
    item.children?.forEach((child) => add(child, index));
  };
  add({ name, children: items }, -1);
  const count = ids.length;
  const [value, shade, inside, sized, sums] = [Float64Array.from(values), Float64Array.from(shades), new Uint32Array(count), new Float64Array(count), new Float64Array(count)];
  const gained = of === "change" ? new Float64Array(count) : null;
  for (let index = count - 1; index >= 0; index -= 1) {
    const has = shade[index] === shade[index];
    if (!kids[index].length) {
      inside[index] = 1;
      // By what it was before it changed: a share of that is what the figure is.
      if (has && gained) {
        const before = shade[index] > -1 ? value[index] / (1 + shade[index]) : 0;
        [sized[index], sums[index]] = [before, value[index] - before];
      } else if (has) [sized[index], sums[index]] = [value[index], value[index] * shade[index]];
    } else if (of === "least" || of === "most") {
      const worth = kids[index].filter((kid) => value[kid] > 0 && shade[kid] === shade[kid]).map((kid) => shade[kid]);
      if (worth.length) shade[index] = worth.reduce((one, other) => (of === "least" ? Math.min(one, other) : Math.max(one, other)));
    } else if (sized[index] > 0) shade[index] = sums[index] / sized[index];
    if (gained) gained[index] = sums[index];
    const parent = parents[index];
    if (parent < 0) continue;
    value[parent] += value[index];
    inside[parent] += inside[index];
    sized[parent] += sized[index];
    sums[parent] += sums[index];
  }
  return { ids, names, shorts, at, parent: Int32Array.from(parents), depth: Uint8Array.from(depths), kids, value, shade, gained, inside };
}

/** From which second figure to which, both included. An end that's open has no end. */
export type ShadeRange = readonly [from: number, to: number];
/** Of each, how much of it has a second figure between two others, and how many. */
export type Among = { readonly value: Float64Array; readonly inside: Uint32Array };
export function amongOf({ kids, parent, value, shade }: Tree, [from, to]: ShadeRange): Among {
  const among = { value: new Float64Array(value.length), inside: new Uint32Array(value.length) };
  for (let index = value.length - 1; index >= 0; index -= 1) {
    if (!kids[index].length && value[index] > 0 && shade[index] >= from && shade[index] <= to) [among.value[index], among.inside[index]] = [value[index], 1];
    if (parent[index] < 0) continue;
    among.value[parent[index]] += among.value[index];
    among.inside[parent[index]] += among.inside[index];
  }
  return among;
}

export type Box = { x: number; y: number; w: number; h: number };
/** So many side by side, or one under another, and the next ones beside those. */
type Row = { count: number; /** They stand one under another, along the left. */ down: boolean };
type Laid = { kids: string[]; rows: Row[]; aspect: number };
/** How the parts of each were laid the last time, by the id of what they're in. */
export type TileMemory = Map<string, Laid>;

/** Rows as near to square as they come (Bruls, Huizing and van Wijk): one more goes in a row for as long as that makes the worst of them better. */
export function squarified(values: ArrayLike<number>, box: Box): Row[] {
  let sum = 0;
  for (let index = 0; index < values.length; index += 1) sum += values[index];
  const scale = sum > 0 ? (box.w * box.h) / sum : 0;
  let [w, h] = [box.w, box.h];
  const rows: Row[] = [];
  let index = 0;
  while (index < values.length) {
    const down = w >= h;
    const side = Math.max(1e-9, down ? h : w);
    let [area, most, least, worst, count] = [0, 0, Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY, 0];
    while (index + count < values.length) {
      const next = values[index + count] * scale;
      const [all, large, small] = [area + next, Math.max(most, next), Math.min(least, next)];
      const bad = Math.max((side * side * large) / (all * all), (all * all) / (side * side * Math.max(small, 1e-12)));
      if (count && bad > worst) break;
      [area, most, least, worst] = [all, large, small, bad];
      count += 1;
    }
    rows.push({ count, down });
    if (down) w = Math.max(0, w - area / side);
    else h = Math.max(0, h - area / side);
    index += count;
  }
  return rows;
}

/** Lays values in rows somebody has chosen. What's left over by rounding is nobody's: the last of each row ends where the box does. */
export function laid(values: ArrayLike<number>, rows: readonly Row[], box: Box, put: (index: number, x: number, y: number, w: number, h: number) => void) {
  let left = 0;
  for (let index = 0; index < values.length; index += 1) left += values[index];
  let { x, y, w, h } = box;
  let index = 0;
  for (const { count, down } of rows) {
    let sum = 0;
    for (let each = 0; each < count; each += 1) sum += values[index + each];
    const thick = left > 0 ? (sum / left) * (down ? w : h) : 0;
    let at = down ? y : x;
    for (let each = 0; each < count; each += 1) {
      const long = sum > 0 ? (values[index + each] / sum) * (down ? h : w) : 0;
      if (down) put(index + each, x, at, thick, long);
      else put(index + each, at, y, long, thick);
      at += long;
    }
    if (down) [x, w] = [x + thick, w - thick];
    else [y, h] = [y + thick, h - thick];
    left -= sum;
    index += count;
  }
}

/** How far from square, on average, by how large they are. */
function badness(values: ArrayLike<number>, rows: readonly Row[], box: Box): number {
  let [sum, all] = [0, 0];
  laid(values, rows, box, (index, _x, _y, w, h) => {
    if (!(values[index] > 0)) return;
    sum += values[index] * Math.max(w / Math.max(h, 1e-9), h / Math.max(w, 1e-9));
    all += values[index];
  });
  return all ? sum / all : 1;
}

/** What a part is drawn as: not at all, a tile, or a place with its own parts in it, with its name over them or without. */
export const [HIDDEN, TILE, NAMED, BARE] = [0, 1, 2, 3];
export type Tiles = {
  /** x, y, width and height of each, one after another. */
  readonly boxes: Float64Array;
  readonly state: Uint8Array;
  readonly memory: TileMemory;
};
export type TilesOptions = {
  tree: Tree;
  /** Which of them fills it all. */
  root: number;
  width: number;
  height: number;
  memory?: TileMemory | null;
  /** How high a name over its parts is. */
  head: number;
  mirrored?: boolean;
};

/** Narrower than this, or smaller than this many pixels, and what's in it couldn't be told apart: it's one tile. */
const NARROWEST = 7;
const SMALLEST = 110;
/** What a name over its parts needs, be it whole or cut short. */
const HEADING = 40;
/** So much worse than a new beginning and it does begin anew. A little worse is the price of a part growing into the whole frame with everything in it where it was. */
const PATIENCE = 1.6;
/** On average so far from square is no trouble to anybody. */
const FINE = 2.4;
/** And in a frame of quite another shape nothing's worth keeping. */
const OTHER = 2.1;

export function tilesOf({ tree, root, width, height, memory, head, mirrored = false }: TilesOptions): Tiles {
  const { ids, kids, value, depth } = tree;
  const boxes = new Float64Array(ids.length * 4);
  const state = new Uint8Array(ids.length);
  const kept: TileMemory = new Map(memory);
  const fill = (parent: number, box: Box) => {
    const mine = kids[parent].filter((kid) => value[kid] > 0);
    if (!mine.length) return;
    const before = kept.get(ids[parent]);
    let order = [...mine].sort((one, other) => value[other] - value[one] || one - other);
    let rows = squarified(order.map((kid) => value[kid]), box);
    const aspect = box.w / Math.max(1e-9, box.h);
    if (before && before.kids.length === mine.length && before.aspect / aspect < OTHER && aspect / before.aspect < OTHER) {
      const same = before.kids.map((id) => tree.at.get(id) ?? -1);
      if (same.every((kid) => kid >= 0 && tree.parent[kid] === parent && value[kid] > 0)) {
        const old = badness(same.map((kid) => value[kid]), before.rows, box);
        if (old <= Math.max(FINE, PATIENCE * badness(order.map((kid) => value[kid]), rows, box))) [order, rows] = [same, before.rows];
      }
    }
    kept.set(ids[parent], { kids: order.map((kid) => ids[kid]), rows, aspect });
    laid(order.map((kid) => value[kid]), rows, box, (index, x, y, w, h) => {
      const kid = order[index];
      boxes.set([x, y, w, h], kid * 4);
      if (!kids[kid].length || Math.min(w, h) < NARROWEST || w * h < SMALLEST) return void (state[kid] = TILE);
      const level = depth[kid] - depth[root];
      // The further in, the less stands between them.
      const edge = level === 1 ? 2 : 1;
      const title = level < 3 && h > head * 2.2 && w - edge * 2 >= HEADING;
      state[kid] = title ? NAMED : BARE;
      const top = title ? head : edge;
      fill(kid, { x: x + edge, y: y + top, w: Math.max(0, w - edge * 2), h: Math.max(0, h - top - edge) });
    });
  };
  boxes.set([0, 0, width, height], root * 4);
  state[root] = BARE;
  if (kids[root].length) fill(root, { x: 0, y: 0, w: width, h: height });
  else state[root] = TILE;
  if (mirrored) for (let index = 0; index < ids.length; index += 1) if (state[index]) boxes[index * 4] = width - boxes[index * 4] - boxes[index * 4 + 2];
  return { boxes, state, memory: kept };
}

/** From one frame to another: where what was here in the one is in the other. */
export const camera = (from: Box, to: Box) => {
  const [across, down] = [to.w / Math.max(1e-6, from.w), to.h / Math.max(1e-6, from.h)];
  return ({ x, y, w, h }: Box): Box => ({ x: to.x + (x - from.x) * across, y: to.y + (y - from.y) * down, w: w * across, h: h * down });
};

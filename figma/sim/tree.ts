/*
 * Moving nodes about: what may go in what, copies, and instances that are
 * taken apart or shown as another component.
 */
import { CORNERS, type Kept, N, SIDES, changed, componentAround, everyNode, instanceAround, kept, kidsOf, later, mainOf, nameOf, noData, ownerOf, pageOf, parseVariant, read, references, variantOf } from "./document.ts";
import { no } from "./errors.ts";
import { cells, flowOf, isAbsolute, isGroup, moveTo, rowsIn, settle, touch } from "./layout.ts";

const HOLDS = new Set(["PAGE", "FRAME", "GROUP", "SECTION", "COMPONENT", "COMPONENT_SET", "INSTANCE", "SLOT", "BOOLEAN_OPERATION", "DOCUMENT"]);
export const holds = (node: N) => HOLDS.has(node.type);

/** The slot of an instance that something is in, if it is. Only there may an instance's layers be changed at will. */
export function slotAround(node: N): N | null {
  for (let at: N | null = node; at; at = at.parent) {
    if (at.type === "SLOT" && !componentIsReal(at)) return at;
    if (at.type === "INSTANCE" && at !== node) return null;
  }
  return null;
}
const componentIsReal = (node: N) => node.source === null;

/**
 * Before something in an instance's slot is changed, the slot stops showing
 * its component's layers and keeps copies of its own. From then on it doesn't
 * follow. [notes: Editing what's inside an instance's slot stops it following]
 */
export function claim(node: N) {
  const slot = node.source ? slotAround(node) : null;
  if (!slot || slot === node) return;
  fill(slot);
}

export function fill(slot: N) {
  if (slot.filled || !slot.source) return;
  settle(slot);
  const shown = [...kidsOf(slot)];
  slot.filled = true;
  slot.kids = shown.map((kid) => {
    take(kid, copy(kid));
    kid.parent = slot;
    return kid;
  });
  slot.shown.clear();
  later();
  touch(slot);
}

/** Gives a node the insides of another, so whoever holds it still holds the one that's there. */
function take(node: N, from: N) {
  node.kids = from.kids;
  for (const kid of node.kids) kid.parent = node;
  node.own = from.own;
  changed();
  node.source = null;
  node.main = from.main;
  node.chosen = from.chosen;
  node.sized = from.sized;
  node.shown = from.shown;
  node.shownAt = 0;
  node.modes = from.modes;
  node.data = from.data;
  node.doc.nodes.delete(from.id);
  if (node.main) {
    node.main.instances.delete(from);
    node.main.users.delete(from);
    node.main.instances.add(node);
    node.main.users.add(node);
  }
}

// --- Putting one in another ---

/** All the reasons a node can't go somewhere, in Figma's words. [insert: Possible error cases] */
function checkMove(parent: N, child: N) {
  if (child.type === "DOCUMENT") no("Cannot move node. Node is the scene root, which cannot be reparented");
  if (!holds(parent)) no("Cannot move node. New parent is of a type that cannot have children");
  if (parent.type === "DOCUMENT" && child.type !== "PAGE") no("Cannot move node. The root node cannot have children of type other than PAGE");
  if (child.type === "PAGE" && parent.type !== "DOCUMENT") no("Cannot move node. Nodes other than the root node cannot have children of type PAGE");
  for (let at: N | null = parent; at; at = at.parent) if (at === child) no("Cannot move node. Doing so would create a parenting cycle");
  if (parent.type === "PAGE" && read(parent, "divider")) no("Cannot move node. PageDivider cannot have children");
  const slot = parent.type === "SLOT" ? parent : slotOf(parent);
  if (child.source && !slotAround(child)) no("Cannot move node. Node is inside of an instance");
  if (parent.type === "INSTANCE" || (parent.source && !slot)) no("Cannot move node. New parent is an instance or is inside of an instance");
  if (slot && child.type === "COMPONENT") no("Cannot move node. Node is not allowed SLOT node");
  if (parent.type === "COMPONENT_SET" && child.type !== "COMPONENT") no("Cannot move node. A COMPONENT_SET node cannot have children of type other than COMPONENT");
  const inside = parent.type === "COMPONENT" ? parent : componentAround(parent);
  const components = child.type === "COMPONENT" || child.type === "COMPONENT_SET" || [...ownNodes(child)].some((n) => n.type === "COMPONENT" || n.type === "COMPONENT_SET");
  if (inside && components) no("Cannot move node. Reparenting would create a component inside a component");
  if (inside && makesCycle(child, inside)) {
    no(slot ? "Cannot move node. Node is not allowed SLOT node" : "Cannot move node. Reparenting would create a component cycle");
  }
}

const slotOf = (node: N): N | null => {
  for (let at = node.parent; at && at.type !== "INSTANCE"; at = at.parent) if (at.type === "SLOT") return at;
  return null;
};

function* ownNodes(node: N): Generator<N> {
  for (const kid of node.source || node.type === "INSTANCE" ? [] : node.kids) {
    yield kid;
    yield* ownNodes(kid);
  }
}

/** Whether a component would end up showing itself. */
function makesCycle(child: N, component: N, done = new Set<N>()): boolean {
  if (done.has(child)) return false;
  done.add(child);
  if (child.type === "INSTANCE") {
    const main = mainOf(child);
    if (!main) return false;
    if (main === component || (main.parent?.type === "COMPONENT_SET" && main.parent === component.parent && main === component)) return true;
    return makesCycle(main, component, done);
  }
  return kidsOf(child).some((kid) => makesCycle(kid, component, done));
}

export function insert(parent: N, index: number, child: N) {
  checkMove(parent, child);
  if (parent.source) {
    const slot = parent.type === "SLOT" ? parent : slotOf(parent)!;
    fill(slot);
  }
  settle(child);
  const from = child.parent;
  if (from) {
    const at = from.kids.indexOf(child);
    if (at >= 0) from.kids.splice(at, 1);
    if (from === parent && at < index) index = Math.min(index, parent.kids.length);
  }
  parent.kids.splice(Math.min(index, parent.kids.length), 0, child);
  child.parent = parent;
  child.adrift = parent.adrift;
  later();
  if (from && from !== parent) {
    touch(from);
    tidy(from);
  }
  if (from !== parent && child.type !== "COMPONENT" && child.type !== "COMPONENT_SET") {
    // References are to the properties of the component it was in. [notes: clone() on a variant]
    // A component that's somewhere inside what moves goes along whole, with its own.
    for (const node of [child, ...ownNodes(child)]) {
      const refs = node.own.get("references")?.v as Record<string, string> | undefined;
      if (!refs) continue;
      const home = componentAround(node);
      const known = home ? ownerOf(home).definitions : null;
      if (!known || Object.values(refs).some((key) => !known.has(key))) settleReferences(node);
    }
    if (slotOf(child) && child.type === "SLOT") {
      child.type = "FRAME";
      child.own.delete("references");
    }
  }
  if (flowOf(parent) === "GRID" && from !== parent) enterGrid(parent, child);
  touch(child);
  if (child.type === "COMPONENT" && parent.type === "COMPONENT_SET") joinSet(parent, child);
}

/** A layer that leaves its component keeps what it shows and forgets where it came from. */
function settleReferences(node: N) {
  for (const field of ["characters", "visible"] as const) {
    if (references(node)[field] && node.own.has(field) === false && !componentAround(node)) node.set(field, { v: read(node, field) });
  }
  node.own.delete("references");
  if (node.type === "SLOT" && !componentAround(node)) node.type = "FRAME";
}

/** A child without a cell takes the first free one, and a full grid gets another row. [typings: setGridChildPosition, gridAutoTracks] */
export function enterGrid(grid: N, child: N) {
  child.own.delete("gridRow");
  child.own.delete("gridColumn");
  if (isAbsolute(child)) return;
  const cell = cells(grid, true).find(({ kid }) => kid === child);
  if (!cell) return;
  if (read(grid, "gridItemsPositioning") === "MANUAL") {
    child.set("gridRow", { v: cell.row });
    child.set("gridColumn", { v: cell.column });
  }
  growRows(grid);
}

export function growRows(grid: N) {
  const rows = [...rowsIn(grid)];
  const need = Math.max(1, ...cells(grid, true).map((cell) => cell.row + cell.rows));
  while (rows.length < need) rows.push({ type: "FLEX", value: 1 });
  if (read(grid, "gridAutoTracks") === "ROWS") rows.length = need;
  grid.set("gridRows", { v: rows });
}

/** An empty group goes away, and so does an empty set. [typings: BaseNodeMixin.removed] */
function tidy(node: N) {
  if ((isGroup(node) || node.type === "COMPONENT_SET") && !node.kids.length && node.parent) {
    drop(node);
    forget(node);
  }
}

function forget(node: N) {
  node.removed = true;
  node.doc.nodes.delete(node.id);
  if (node.main) {
    node.main.instances.delete(node);
    node.main.users.delete(node);
  }
  for (const kid of node.source || node.type === "INSTANCE" ? node.shown.values() : node.kids) forget(kid);
  node.shown.clear();
}

function drop(node: N) {
  const from = node.parent;
  if (from) {
    const at = from.kids.indexOf(node);
    if (at >= 0) from.kids.splice(at, 1);
  }
  later();
  if (from) {
    touch(from);
    if (flowOf(from) === "GRID" && read(from, "gridAutoTracks") === "ROWS") growRows(from);
    tidy(from);
  }
}

export function remove(node: N) {
  const { doc } = node;
  if (node.type === "DOCUMENT") no("Removing this node is not allowed");
  if (node.source && !slotAround(node)) no("Removing this node is not allowed");
  if (node.type === "PAGE" && doc.root.kids.length === 1) no("Removing this node is not allowed");
  claim(node);
  if (node.type === "PAGE" && doc.current === node) doc.current = doc.root.kids.find((page) => page !== node)!;
  if (node.type === "COMPONENT" || node.type === "COMPONENT_SET") {
    // It leaves the document, but can still be found, and its instances still show it. [notes: A deleted component still resolves by id]
    drop(node);
    node.parent = null;
    for (const one of [node, ...ownNodes(node)]) one.adrift = true;
    return;
  }
  const within = new Set([node, ...ownNodes(node)]);
  for (const component of within) {
    if (component.type !== "COMPONENT") continue;
    // Deleted along with what held it, a component leaves plain frames where its instances were. [notes: Removing a frame or section that holds a component]
    const left = [...component.instances].filter((instance) => !instance.removed && ![...ancestors(instance)].some((a) => within.has(a)));
    if (left.length) doc.note("component-lost", `“${nameOf(component)}” was removed with what held it, so its ${left.length} instance${left.length > 1 ? "s" : ""} elsewhere became plain frames`);
    for (const instance of left) detach(instance);
  }
  drop(node);
  forget(node);
  const page = pageOf(node);
  const selection = page?.own.get("selection")?.v as N[] | undefined;
  if (selection?.includes(node)) page!.set("selection", { v: selection.filter((n) => n !== node) });
}

function* ancestors(node: N): Generator<N> {
  for (let at: N | null = node; at; at = at.parent) yield at;
}

// --- Copies ---

const COPIED = ["name", "characters", "runs", "textAlignHorizontal", "textAlignVertical", "textAutoResize", "textTruncation", "maxLines", "autoRename", "leadingTrim", "hangingPunctuation", "hangingList", "visible", "locked", "expanded", "opacity", "blendMode", "isMask", "maskType", "effects", "fills", "strokes", "strokeWeight", "strokeAlign", "strokeCap", "strokeJoin", "strokeMiterLimit", "dashPattern", "cornerRadius", "cornerSmoothing", "constraints", "minWidth", "maxWidth", "minHeight", "maxHeight", "width", "height", "layoutAlign", "layoutGrow", "layoutPositioning", "gridRowSpan", "gridColumnSpan", "gridRow", "gridColumn", "gridChildHorizontalAlign", "gridChildVerticalAlign", "targetAspectRatio", "exportSettings", "reactions", "annotations", "clipsContent", "layoutMode", "paddingLeft", "paddingRight", "paddingTop", "paddingBottom", "itemSpacing", "primaryAxisSizingMode", "counterAxisSizingMode", "primaryAxisAlignItems", "counterAxisAlignItems", "counterAxisAlignContent", "counterAxisSpacing", "layoutWrap", "strokesIncludedInLayout", "itemReverseZIndex", "gridRows", "gridColumns", "gridRowGap", "gridColumnGap", "gridAutoTracks", "gridItemsPositioning", "layoutGrids", "guides", "overflowDirection", "numberOfFixedChildren", "arcData", "pointCount", "innerRadius", "vectorPaths", "handleMirroring", "booleanOperation", "sectionContentsHidden", ...CORNERS, ...SIDES];

/** Everything a layer of an instance shows, as its own. */
function baked(node: N): Map<string, Kept> {
  const out = new Map<string, Kept>();
  for (const key of COPIED) {
    if (key === "name") {
      if (node.type !== "TEXT" || !kept(node, "autoRename").v) out.set("name", { v: nameOf(node) });
      continue;
    }
    const value = kept(node, key);
    const referred = (key === "characters" || key === "visible") && references(node)[key];
    if (referred) out.set(key, { v: read(node, key) });
    else if (value.v !== undefined || value.follows || value.style) out.set(key, value);
  }
  return out;
}

/** What's been written down about a node. An instance reads its component's as well. [notes: Instances read their main component's pluginData] */
export const dataOf = (node: N) => {
  const out = noData();
  for (let at: N | null = node; at; at = at.source ?? (at.type === "INSTANCE" ? mainOf(at) : null)) {
    for (const [key, value] of at.data.own) if (!out.own.has(key)) out.own.set(key, value);
    for (const [space, entries] of at.data.shared) {
      const to = out.shared.get(space) ?? new Map<string, string>();
      for (const [key, value] of entries) if (!to.has(key)) to.set(key, value);
      out.shared.set(space, to);
    }
  }
  return out;
};

/** The same again, with nothing in it that's shared, and no parent yet. */
export function copy(node: N, as = node.type): N {
  settle(node);
  const { doc } = node;
  // "Nested components will be cloned as instances who master is the original component." [typings: FrameNode.clone]
  const out = new N(doc, as);
  out.x = node.x;
  out.y = node.y;
  out.w = node.w;
  out.h = node.h;
  out.turn = node.turn;
  for (const [id, mode] of node.modes) out.modes.set(id, mode);
  out.data = dataOf(node);
  if (as === "INSTANCE" && node.type === "INSTANCE") {
    const main = mainOf(node)!;
    point(out, main);
    if (node.source) {
      // One that was inside another now stands by itself.
      for (const [key, value] of baked(node)) if (kept(main, key).v !== value.v || kept(main, key).follows !== value.follows || node.own.has(key)) out.own.set(key, value);
      for (const key of definitionsOf(main)) {
        const said = saidBy(node, key);
        if (said) out.chosen.set(key, said);
      }
    } else {
      for (const [key, value] of node.own) out.own.set(key, value);
      for (const [key, value] of node.chosen) out.chosen.set(key, value);
    }
    out.sized = { ...node.sized };
    if (node.w !== main.w && node.source) out.sized.w = node.w;
    if (node.h !== main.h && node.source) out.sized.h = node.h;
    later();
    edits(node, out);
    return out;
  }
  for (const [key, value] of node.source || node.type === "INSTANCE" ? baked(node) : node.own) out.own.set(key, value);
  if (as === "COMPONENT") {
    out.key = doc.nextKey();
    out.description = node.description;
    out.links = node.links;
    if (node.parent?.type !== "COMPONENT_SET") out.definitions = new Map([...node.definitions].map(([key, d]) => [key, { ...d }]));
  } else if (as === "COMPONENT_SET") {
    out.key = doc.nextKey();
    out.description = node.description;
    out.links = node.links;
    out.definitions = new Map([...node.definitions].map(([key, d]) => [key, { ...d }]));
  }
  for (const kid of kidsOf(node)) {
    const nested = kid.type === "COMPONENT" && as !== "COMPONENT_SET";
    const made = nested ? instanceOf(kid) : copy(kid);
    if (nested) {
      made.x = kid.x;
      made.y = kid.y;
    }
    made.parent = out;
    out.kids.push(made);
  }
  later();
  return out;
}

const definitionsOf = (main: N) => [...ownerOf(main).definitions.keys(), ...(main.parent?.type === "COMPONENT_SET" ? Object.keys(variantOf(main)) : [])];
const saidBy = (node: N, key: string): Kept | undefined => {
  for (let at: N | null = node; at && at.type === "INSTANCE"; at = at.source) {
    const said = at.chosen.get(key);
    if (said) return said;
  }
  return undefined;
};

/** Makes an instance show a component, without a thought for what it showed. */
function point(instance: N, main: N) {
  for (const set of [instance.main?.instances, instance.main?.users]) set?.delete(instance);
  instance.main = main;
  main.instances.add(instance);
  main.users.add(instance);
}

export function instanceOf(component: N): N {
  const out = new N(component.doc, "INSTANCE");
  point(out, component);
  settle(component);
  out.w = component.w;
  out.h = component.h;
  later();
  return out;
}

interface Edit {
  path: string;
  node: N;
}

/** Whatever was changed on the layers of an instance, by the names on the way to each. */
function edited(instance: N, path = ""): Edit[] {
  const seen = new Map<string, number>();
  return kidsOf(instance).flatMap((kid) => {
    const base = nameOf(kid.source ?? kid);
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    const here = `${path}/${kid.type}:${base}#${count}`;
    const changed = kid.source && (kid.own.size || kid.main || kid.chosen.size || kid.modes.size || kid.filled || kid.data.own.size || kid.data.shared.size);
    return [...(changed ? [{ path: here, node: kid }] : []), ...(kid.filled || !kid.source ? [] : edited(kid, here))];
  });
}

/** Gives the layers of one instance what was changed on another's. */
function edits(from: N, to: N, list = edited(from)) {
  if (!list.length) return;
  const byPath = new Map(list.map((edit) => [edit.path, edit.node]));
  const walk = (node: N, path: string) => {
    const seen = new Map<string, number>();
    for (const kid of kidsOf(node)) {
      const base = nameOf(kid.source ?? kid);
      const count = seen.get(base) ?? 0;
      seen.set(base, count + 1);
      const here = `${path}/${kid.type}:${base}#${count}`;
      const old = byPath.get(here);
      if (old && kid.source) {
        for (const [key, value] of old.own) kid.own.set(key, value);
        for (const [key, value] of old.chosen) kid.chosen.set(key, value);
        for (const [key, value] of old.modes) kid.modes.set(key, value);
        kid.data = old.data;
        if (old.main) {
          kid.main = old.main;
          old.main.users.add(kid);
        }
        // Its content goes along only when both are one property. [notes: createSlot() on each variant makes a separate slot property]
        if (old.filled && (kid.type !== "SLOT" || references(old).slotContentId === references(kid).slotContentId)) {
          kid.filled = true;
          kid.kids = old.kids.map((inner) => {
            const made = copy(inner);
            made.parent = kid;
            return made;
          });
        }
        later();
      }
      if (!kid.filled) walk(kid, here);
    }
  };
  walk(to, "");
}

/**
 * Shows another component. Swapped, it keeps what was changed on it, layer by
 * layer, where the new one has a layer of that name. Set outright, it keeps
 * nothing. [typings: InstanceNode.swapComponent, InstanceNode.mainComponent]
 */
export function show(instance: N, main: N, keep: boolean) {
  const home = componentAround(instance);
  if (home && (main === home || makesCycle(main, home))) no(`Cannot ${keep ? "swap" : "change"} main component, change would create a cycle`);
  settle(instance);
  const before = mainOf(instance);
  const list = keep ? edited(instance) : [];
  const old = before ? ownerOf(before) : null;
  const next = ownerOf(main);
  if (!keep) {
    for (const key of [...instance.own.keys()]) if (!PLACE.has(key)) instance.own.delete(key);
    instance.sized = {};
  }
  if (old !== next || !keep) {
    // A property goes along when the other component has one of that name and type.
    const said = [...instance.chosen];
    instance.chosen.clear();
    if (keep) {
      for (const [key, value] of said) {
        const was = old?.definitions.get(key);
        const same = [...next.definitions.values()].find((d) => was && d.type === was.type && plainName(d.key) === plainName(key));
        if (same) instance.chosen.set(same.key, value);
      }
    }
  }
  if (instance.source) {
    instance.main = main;
    main.users.add(instance);
  } else point(instance, main);
  later();
  if (list.length) {
    const box = { list };
    edits(instance, instance, box.list);
  }
  touch(instance);
}

const PLACE = new Set(["name", "visible", "locked", "constraints", "layoutAlign", "layoutGrow", "layoutPositioning", "gridRow", "gridColumn", "gridRowSpan", "gridColumnSpan", "gridChildHorizontalAlign", "gridChildVerticalAlign", "references", "isMask"]);

export const plainName = (key: string) => key.replace(/#[^#]*$/, "");

/** Takes an instance apart: a frame that has what it showed. The instances round it come apart too. [typings: InstanceNode.detachInstance] */
export function detach(instance: N): N {
  const around = instanceAround(instance);
  if (around) {
    const path: number[] = [];
    for (let at = instance; at !== around; at = at.parent!) path.unshift(kidsOf(at.parent!).indexOf(at));
    let at = detach(around);
    for (const index of path) at = kidsOf(at)[index]!;
    return at.type === "INSTANCE" ? detach(at) : at;
  }
  const { parent } = instance;
  const main = mainOf(instance);
  const frame = copy(instance, "FRAME");
  frame.set("detachedInfo", { v: main ? { type: "local", componentId: main.id } : null });
  for (const node of everyNode(frame)) node.own.delete("references");
  if (parent) {
    parent.kids.splice(parent.kids.indexOf(instance), 1, frame);
    frame.parent = parent;
  }
  forget(instance);
  later();
  touch(frame);
  return frame;
}

// --- Groups, and sets of variants ---

/** Puts nodes in a new one round them, where they are. [typings: PluginAPI.group] */
export function wrap(type: "GROUP" | "BOOLEAN_OPERATION" | "COMPONENT_SET", nodes: N[], parent: N, index?: number): N {
  if (!nodes.length) no(`First argument ${type === "GROUP" ? "to group() " : ""}must be an array of at least one node`);
  if (index !== undefined && index > parent.kids.length) no("Cannot insert node at index greater than the number of existing siblings");
  const page = pageOf(parent);
  if (nodes.some((node) => pageOf(node) !== page)) no("Grouped nodes must be in the same page as the parent");
  const out = new N(parent.doc, type);
  if (type === "COMPONENT_SET") out.key = parent.doc.nextKey();
  const spots = nodes.map((node) => {
    settle(node);
    return absolute(node);
  });
  checkMove(parent, out);
  out.parent = parent;
  parent.kids.splice(index ?? parent.kids.length, 0, out);
  for (const node of nodes) checkMove(out, node);
  const base = type === "COMPONENT_SET" ? null : origin(parent);
  const left = Math.min(...spots.map((s) => s.x));
  const top = Math.min(...spots.map((s) => s.y));
  nodes.forEach((node, i) => {
    const from = node.parent;
    if (from) from.kids.splice(from.kids.indexOf(node), 1);
    node.parent = out;
    out.kids.push(node);
    later();
    if (from) {
      touch(from);
      if (from !== parent) tidy(from);
    }
    if (base) moveTo(node, spots[i]!.x - base.x, spots[i]!.y - base.y);
  });
  if (type === "COMPONENT_SET") {
    const at = origin(parent);
    // It stands where they stood, just big enough for them.
    nodes.forEach((node, i) => moveTo(node, spots[i]!.x - left, spots[i]!.y - top));
    out.x = left - at.x;
    out.y = top - at.y;
    out.w = Math.max(...nodes.map((n) => n.x + n.w));
    out.h = Math.max(...nodes.map((n) => n.y + n.h));
  }
  later();
  touch(out);
  if (flowOf(parent) === "GRID") enterGrid(parent, out);
  return out;
}

/** Where a node's own coordinates start from, on the page. Groups don't count. */
export function origin(node: N): { x: number; y: number } {
  for (let at: N | null = node; at && at.type !== "PAGE" && at.type !== "DOCUMENT"; at = at.parent) if (!isGroup(at)) return absolute(at);
  return { x: 0, y: 0 };
}

export function absolute(node: N): { x: number; y: number } {
  if (node.type === "PAGE" || !node.parent) return node.type === "PAGE" ? { x: 0, y: 0 } : { x: node.x, y: node.y };
  let at: N | null = node.parent;
  while (at && isGroup(at)) at = at.parent;
  const base = at ? absolute(at) : { x: 0, y: 0 };
  return { x: base.x + node.x, y: base.y + node.y };
}

/** What a component brings along when it joins a set: a name that says which variant it is, and its properties. */
export function joinSet(set: N, component: N) {
  const name = nameOf(component);
  if (!parseVariant(name)) {
    // [notes: combineAsVariants() parses = and , out of component names]
    component.set("name", { v: `Property 1=${name}` });
    set.doc.note("variant-name", `“${name}” isn't named Property=Value, so Figma calls it “Property 1=${name}”`, set);
  }
  for (const definition of component.definitions.values()) {
    const same = [...set.definitions.values()].find((d) => d.type === definition.type && plainName(d.key) === plainName(definition.key));
    if (!same) {
      set.definitions.set(definition.key, definition);
      continue;
    }
    // One property for all, and every layer that used its own uses that one. [guide: Combining Components]
    for (const node of ownNodes(component)) {
      const refs = node.own.get("references")?.v as Record<string, string> | undefined;
      if (!refs) continue;
      const next = Object.fromEntries(Object.entries(refs).map(([field, key]) => [field, key === definition.key ? same.key : key]));
      node.set("references", { v: next });
    }
    for (const instance of component.instances) {
      const said = instance.chosen.get(definition.key);
      if (said) {
        instance.chosen.delete(definition.key);
        instance.chosen.set(same.key, said);
      }
    }
  }
  component.definitions = new Map();
  later();
  touch(set);
}

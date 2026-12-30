/*
 * What's in the file: the tree of nodes, the variables and the styles, and how
 * a value is found. No rules about what may be written are here, and nothing a
 * plugin can see: nodes.ts has those.
 *
 * An instance isn't a copy. What it shows comes from its component, as it is
 * now, except for what's been written on the instance itself. So a node in an
 * instance keeps only its own values, and asks its source for the rest.
 */
import { Fonts } from "./fonts.ts";
import type { Note } from "./errors.ts";

export type NodeType =
  | "DOCUMENT"
  | "PAGE"
  | "FRAME"
  | "GROUP"
  | "SECTION"
  | "SLICE"
  | "RECTANGLE"
  | "ELLIPSE"
  | "LINE"
  | "POLYGON"
  | "STAR"
  | "VECTOR"
  | "TEXT"
  | "COMPONENT"
  | "COMPONENT_SET"
  | "INSTANCE"
  | "SLOT"
  | "BOOLEAN_OPERATION";

/** A value as it's kept: plain, or with the variable it follows. */
export interface Kept {
  v?: unknown;
  /** The id of the variable it's bound to. */
  follows?: string;
  /** The id of the style it comes from. */
  style?: string;
}

export interface Mode {
  modeId: string;
  name: string;
}
export interface Collection {
  id: string;
  key: string;
  name: string;
  modes: Mode[];
  variables: string[];
  hidden: boolean;
  removed: boolean;
  data: PluginData;
}
export type VariableType = "BOOLEAN" | "COLOR" | "FLOAT" | "STRING" | "EASING" | "TIMING";
export interface Variable {
  id: string;
  key: string;
  name: string;
  description: string;
  type: VariableType;
  collection: string;
  values: Record<string, unknown>;
  scopes: string[];
  syntax: Record<string, string>;
  hidden: boolean;
  removed: boolean;
  data: PluginData;
}
export interface Style {
  id: string;
  key: string;
  type: "PAINT" | "TEXT" | "EFFECT" | "GRID";
  name: string;
  description: string;
  links: { uri: string }[];
  /** paints, effects, layoutGrids, or everything a text style says. */
  values: Record<string, Kept>;
  removed: boolean;
  data: PluginData;
}
export interface Definition {
  key: string;
  type: "BOOLEAN" | "TEXT" | "INSTANCE_SWAP" | "SLOT";
  /** Its default. A slot has none. */
  value: string | boolean | null;
  follows?: string;
  preferred: { type: string; key: string }[];
  description?: string | null;
  slot?: Record<string, unknown>;
}
export interface PluginData {
  own: Map<string, string>;
  shared: Map<string, Map<string, string>>;
}
export interface Run {
  /** Where it ends, not counting that character. */
  end: number;
  look: Record<string, Kept>;
}

export const noData = (): PluginData => ({ own: new Map(), shared: new Map() });

/** The four corners and the four sides, in the order CSS says them. */
export const CORNERS = ["topLeftRadius", "topRightRadius", "bottomRightRadius", "bottomLeftRadius"] as const;
export const SIDES = ["strokeTopWeight", "strokeRightWeight", "strokeBottomWeight", "strokeLeftWeight"] as const;

const solid = (r: number, g: number, b: number, opacity = 1) => ({ type: "SOLID", visible: true, opacity, blendMode: "NORMAL", color: { r, g, b }, boundVariables: {} });
const WHITE = [solid(1, 1, 1)];
// The grey a new shape has. [pencil: create/defaults]
const GREY = [solid(0.8509804, 0.8509804, 0.8509804)];
const BLACK = [solid(0, 0, 0)];

/** What every layer starts with. */
const EVERY: Record<string, unknown> = {
  visible: true,
  locked: false,
  expanded: false,
  opacity: 1,
  blendMode: "PASS_THROUGH",
  isMask: false,
  maskType: "ALPHA",
  effects: [],
  fills: [],
  strokes: [],
  strokeWeight: 1,
  strokeAlign: "INSIDE",
  strokeCap: "NONE",
  strokeJoin: "MITER",
  strokeMiterLimit: 4,
  dashPattern: [],
  cornerRadius: 0,
  cornerSmoothing: 0,
  constraints: { horizontal: "MIN", vertical: "MIN" },
  minWidth: null,
  maxWidth: null,
  minHeight: null,
  maxHeight: null,
  layoutAlign: "INHERIT",
  layoutGrow: 0,
  layoutPositioning: "AUTO",
  gridRowSpan: 1,
  gridColumnSpan: 1,
  gridRow: null,
  gridColumn: null,
  gridChildHorizontalAlign: "AUTO",
  gridChildVerticalAlign: "AUTO",
  targetAspectRatio: null,
  exportSettings: [],
  reactions: [],
  annotations: [],
  devStatus: null,
  transform3d: { type: "NONE" },
};
for (const key of [...CORNERS, ...SIDES]) EVERY[key] = key.startsWith("stroke") ? 1 : 0;

const FRAMED: Record<string, unknown> = {
  clipsContent: false,
  layoutMode: "NONE",
  paddingLeft: 0,
  paddingRight: 0,
  paddingTop: 0,
  paddingBottom: 0,
  itemSpacing: 0,
  // A new frame hugs along its flow and keeps its size across it, once it has one. [pencil: figma-api/creation]
  primaryAxisSizingMode: "AUTO",
  counterAxisSizingMode: "FIXED",
  primaryAxisAlignItems: "MIN",
  counterAxisAlignItems: "MIN",
  counterAxisAlignContent: "AUTO",
  counterAxisSpacing: null,
  layoutWrap: "NO_WRAP",
  strokesIncludedInLayout: false,
  itemReverseZIndex: false,
  gridRows: [{ type: "FLEX", value: 1 }],
  gridColumns: [{ type: "FLEX", value: 1 }],
  gridRowGap: 0,
  gridColumnGap: 0,
  gridAutoTracks: "NONE",
  gridItemsPositioning: "MANUAL",
  layoutGrids: [],
  guides: [],
  overflowDirection: "NONE",
  numberOfFixedChildren: 0,
  detachedInfo: null,
};

const DEFAULTS: Record<NodeType, Record<string, unknown>> = {
  DOCUMENT: {},
  PAGE: { backgrounds: [solid(0.9607843, 0.9607843, 0.9607843)], prototypeBackgrounds: [], guides: [], selection: [], flowStartingPoints: [], selectedTextRange: null, exportSettings: [] },
  FRAME: { ...EVERY, ...FRAMED, fills: WHITE, clipsContent: true },
  // White like a frame, and it doesn't clip. [pencil: create/defaults]
  COMPONENT: { ...EVERY, ...FRAMED, fills: WHITE },
  // No fill of its own, and it clips. [notes: A shadow's spread is drawn only on…] The dashes are the ones Figma draws round every set.
  COMPONENT_SET: { ...EVERY, ...FRAMED, clipsContent: true, strokes: [solid(0.5921569, 0.2784314, 1)], dashPattern: [10, 5], cornerRadius: 5, topLeftRadius: 5, topRightRadius: 5, bottomLeftRadius: 5, bottomRightRadius: 5 },
  INSTANCE: { ...EVERY, ...FRAMED },
  SLOT: { ...EVERY, ...FRAMED },
  GROUP: { ...EVERY },
  SECTION: { ...EVERY, fills: WHITE, strokes: [solid(1, 1, 1, 0.1)], cornerRadius: 2, topLeftRadius: 2, topRightRadius: 2, bottomLeftRadius: 2, bottomRightRadius: 2, sectionContentsHidden: false },
  SLICE: { ...EVERY },
  RECTANGLE: { ...EVERY, fills: GREY },
  ELLIPSE: { ...EVERY, fills: GREY, arcData: { startingAngle: 0, endingAngle: 2 * Math.PI, innerRadius: 0 } },
  POLYGON: { ...EVERY, fills: GREY, pointCount: 3 },
  STAR: { ...EVERY, fills: GREY, pointCount: 5, innerRadius: 0.38196602 },
  LINE: { ...EVERY, strokes: BLACK, strokeAlign: "CENTER" },
  VECTOR: { ...EVERY, strokes: BLACK, strokeAlign: "CENTER", vectorPaths: [], handleMirroring: "NONE" },
  BOOLEAN_OPERATION: { ...EVERY, fills: GREY, booleanOperation: "UNION" },
  TEXT: {
    ...EVERY,
    strokeAlign: "OUTSIDE",
    characters: "",
    textAlignHorizontal: "LEFT",
    textAlignVertical: "TOP",
    textAutoResize: "WIDTH_AND_HEIGHT",
    textTruncation: "DISABLED",
    maxLines: null,
    autoRename: true,
    leadingTrim: "NONE",
    hangingPunctuation: false,
    hangingList: false,
  },
};

/** What a new text looks like. [typings: TextStyle, createTextStyle] [pencil: text/styles] */
export const PLAIN: Record<string, Kept> = {
  fontName: { v: { family: "Inter", style: "Regular" } },
  fontSize: { v: 12 },
  lineHeight: { v: { unit: "AUTO" } },
  letterSpacing: { v: { unit: "PERCENT", value: 0 } },
  textCase: { v: "ORIGINAL" },
  textDecoration: { v: "NONE" },
  textDecorationStyle: { v: null },
  textDecorationOffset: { v: null },
  textDecorationThickness: { v: null },
  textDecorationColor: { v: null },
  textDecorationSkipInk: { v: null },
  hyperlink: { v: null },
  listOptions: { v: { type: "NONE" } },
  listSpacing: { v: 0 },
  indentation: { v: 0 },
  paragraphIndent: { v: 0 },
  paragraphSpacing: { v: 0 },
  textWrapStyle: { v: "AUTO" },
  openTypeFeatures: { v: {} },
  fills: { v: BLACK },
  textStyleId: { v: "" },
};

/** The parts of a text's look that a text style says. [typings: TextStyle] */
export const STYLED = ["fontName", "fontSize", "lineHeight", "letterSpacing", "textCase", "textDecoration", "paragraphIndent", "paragraphSpacing", "listSpacing", "textWrapStyle"];

/**
 * What belongs to where a node lies and not to what it is. An instance has its
 * own of these, and never its component's.
 */
const OF_THE_PLACE = new Set([
  "visible",
  "locked",
  "constraints",
  "layoutAlign",
  "layoutGrow",
  "layoutPositioning",
  "gridRow",
  "gridColumn",
  "gridRowSpan",
  "gridColumnSpan",
  "gridChildHorizontalAlign",
  "gridChildVerticalAlign",
  "references",
  "isMask",
  "maskType",
  "expanded",
  "devStatus",
  "annotations",
  "exportSettings",
  "exposed",
]);

let stamp = 1;
/** The same number for as long as nothing has been written anywhere, so what's been worked out can be kept until then. */
export const unchanged = () => stamp;
export const changed = () => void stamp++;

/** A map that says when it's been written on. */
class Told<K, V> extends Map<K, V> {
  override set(key: K, value: V) {
    stamp++;
    return super.set(key, value);
  }
  override delete(key: K) {
    stamp++;
    return super.delete(key);
  }
  override clear() {
    stamp++;
    super.clear();
  }
}

let clock = 1;
/** Goes up whenever the tree or a component's choice changes, so lists of children made before are made again. */
export const now = () => clock;
export const later = () => {
  clock++;
  stamp++;
};

export class N {
  id: string;
  type: NodeType;
  doc: Doc;
  parent: N | null = null;
  /** For a node with a source these are made from the source's, by kidsOf. */
  kids: N[] = [];
  own: Map<string, Kept> = new Told();
  /** Inside an instance: the node this one shows. For an instance itself, nothing: see mainOf. */
  source: N | null = null;
  /**
   * In a nested instance that's been swapped: the layer of the same name in
   * what was there before. What was changed on that one goes for this one too,
   * which is how an icon stays white when it's changed for another.
   */
  like: N | null = null;
  removed = false;
  /** Outside the document, although something may still point here: a component that's been deleted. */
  adrift = false;
  data: PluginData = noData();
  relaunch: Record<string, string> = {};

  x = 0;
  y = 0;
  w = 100;
  h = 100;
  /** In degrees, against the clock. [typings: LayoutMixin.rotation] */
  turn = 0;

  // --- An instance's own ---
  /** The component chosen here, if it was. */
  main: N | null = null;
  /** The component properties given a value here. */
  chosen: Map<string, Kept> = new Told();
  /** The size it was given, once it's no longer its component's. */
  sized: { w?: number; h?: number } = {};
  /** The nodes shown for each source, kept so they stay the same ones. */
  shown = new Map<N, N>();
  shownAt = 0;
  /** What it was found to be, for as long as nothing's written. */
  looked = new Map<string, Kept>();
  lookedAt = 0;
  /** A slot filled in an instance holds nodes of its own. */
  filled = false;

  // --- A component's, or a set's ---
  definitions = new Map<string, Definition>();
  description = "";
  links: { uri: string }[] = [];
  key = "";
  instances = new Set<N>();

  modes: Map<string, string> = new Told();
  loaded = false;
  /** Whatever has to be laid out again when this component changes: its instances, and who offers it for swapping. */
  users = new Set<N>();
  /** The component it shows, as worked out when nothing had been written since. */
  mainNow: N | null = null;
  mainAt = 0;
  /** Something in it has changed since it was last laid out. Only read at the top. */
  stale = true;
  settled = 0;
  api: object | null = null;

  constructor(doc: Doc, type: NodeType, id = doc.nextId()) {
    this.doc = doc;
    this.type = type;
    this.id = id;
    doc.nodes.set(id, this);
  }

  set(key: string, kept: Kept) {
    this.own.set(key, kept);
  }
}

export interface Options {
  /** Starter files have one mode and three pages. [typings: VariableCollection.addMode, PluginAPI.createPage] */
  plan: "starter" | "professional" | "organization" | "enterprise";
  /** What the manifest says. "dynamic-page" forbids the calls that need a whole file loaded. */
  documentAccess: "dynamic-page" | "legacy";
  fileName: string;
}

/** How many modes a collection may have. [help: Compare Figma plans and features] */
export const MODES: Record<Options["plan"], number> = { starter: 1, professional: 10, organization: 20, enterprise: Infinity };

export class Doc {
  options: Options;
  nodes = new Map<string, N>();
  fonts = new Fonts();
  collections = new Map<string, Collection>();
  variables = new Map<string, Variable>();
  styles = new Map<string, Style>();
  images = new Map<string, { bytes: Uint8Array; width: number; height: number; type: string }>();
  root: N;
  current: N;
  allLoaded = false;
  notes: Note[] = [];
  /** Told when something happens that a plugin may be listening for. */
  heard: ((event: string) => void) | null = null;
  /** Goes up when something changes that any layout may depend on: a variable, a style, a mode. */
  #epoch = 1;
  get epoch() {
    return this.#epoch;
  }
  set epoch(value: number) {
    this.#epoch = value;
    stamp++;
  }
  /** The modes a picture is asked for in, where the page doesn't say. */
  asked = new Map<string, string>();
  /** What's been noted, so nothing is twice. */
  #said = new Set<string>();
  #ids = 1;
  #modes = 0;
  #random = 1;

  constructor(options: Options) {
    this.options = options;
    this.root = new N(this, "DOCUMENT", "0:0");
    this.root.set("name", { v: options.fileName });
    this.current = this.page("Page 1", "0:1");
  }

  nextId() {
    return `1:${++this.#ids}`;
  }
  nextMode() {
    return `1:${this.#modes++}`;
  }
  /** Forty figures that are the same every time, so two runs can be compared. */
  nextKey() {
    let out = "";
    while (out.length < 40) {
      this.#random = (this.#random * 1103515245 + 12345) % 2147483648;
      out += Math.floor(this.#random / 65536)
        .toString(16)
        .padStart(4, "0");
    }
    return out.slice(0, 40);
  }

  page(name: string, id?: string) {
    const page = new N(this, "PAGE", id);
    page.set("name", { v: name });
    page.parent = this.root;
    page.loaded = true;
    this.root.kids.push(page);
    return page;
  }

  note(kind: string, text: string, node?: N) {
    if (node) text = `${text} (${where(node)})`;
    if (this.#said.has(`${kind} ${text}`)) return;
    this.#said.add(`${kind} ${text}`);
    this.notes.push({ kind, text, node: node?.id });
  }
}

/** "Buttons / Button / State=Rest / Label", to find it by. */
export function where(node: N): string {
  const names: string[] = [];
  for (let at: N | null = node; at && at.type !== "DOCUMENT"; at = at.parent) names.unshift(nameOf(at));
  return names.slice(-5).join(" / ");
}

// --- The tree ---

/** The component an instance shows. */
export function mainOf(node: N): N | null {
  if (node.mainAt === stamp) return node.mainNow;
  const found = findMain(node);
  node.mainNow = found;
  node.mainAt = stamp;
  return found;
}

function findMain(node: N): N | null {
  if (node.main) return byVariables(node, node.main);
  // A swap property of the instance round it may say which. [properties: INSTANCE_SWAP]
  const said = referred(node, "mainComponent");
  if (said) {
    const chosen = node.doc.nodes.get(String(resolved(node, said)));
    if (chosen?.type === "COMPONENT") return byVariables(node, chosen);
  }
  return node.source ? mainOf(node.source) : null;
}

/** A variant can follow a variable: "Binding a variable to a variant property". [variables] */
function byVariables(node: N, main: N): N {
  const set = main.parent?.type === "COMPONENT_SET" ? main.parent : null;
  if (!set) return main;
  let wanted: Record<string, string> | null = null;
  for (const [key, kept] of node.chosen) {
    if (!kept.follows || set.definitions.has(key)) continue;
    wanted ??= { ...variantOf(main) };
    wanted[key] = String(resolved(node, kept));
  }
  return (wanted && variantWith(set, wanted)) || main;
}

/** "Size=Small, State=Hover", as pairs. Null when it isn't that. [properties: variant names] */
export function parseVariant(name: string): Record<string, string> | null {
  const known = variants.get(name);
  if (known !== undefined) return known;
  const found = pairs(name);
  variants.set(name, found && Object.freeze(found));
  return found;
}
const variants = new Map<string, Record<string, string> | null>();

function pairs(name: string) {
  const found: Record<string, string> = {};
  for (const part of name.split(",")) {
    const [key, value, ...more] = part.split("=").map((s) => s.trim());
    if (!key || !value || more.length || key in found) return null;
    found[key] = value;
  }
  return found;
}

export const variantOf = (component: N) => parseVariant(nameOf(component)) ?? {};

export function variantWith(set: N, wanted: Record<string, string>): N | null {
  return (
    set.kids.find((kid) => {
      const has = variantOf(kid);
      return Object.keys(wanted).every((key) => has[key] === wanted[key]);
    }) ?? null
  );
}

/** Whatever two variants of a set can't agree on, in words. Null when all's well. */
export function setTrouble(set: N): string | null {
  const seen = new Set<string>();
  let axes: string | null = null;
  for (const kid of set.kids) {
    const has = parseVariant(nameOf(kid));
    if (!has) return `the variant "${nameOf(kid)}" isn't named Property=Value`;
    const keys = Object.keys(has).sort().join(", ");
    if (axes !== null && keys !== axes) return `"${nameOf(kid)}" has the properties ${keys}, and others have ${axes}`;
    axes = keys;
    const all = Object.keys(has)
      .sort()
      .map((key) => `${key}=${has[key]}`)
      .join(", ");
    if (seen.has(all)) return `two variants are ${all}`;
    seen.add(all);
  }
  return null;
}

/** Whoever has the component properties: the set, or a component on its own. */
export const ownerOf = (component: N) => (component.parent?.type === "COMPONENT_SET" ? component.parent : component);

/** The nodes in a node, as they're seen. */
export function kidsOf(node: N): N[] {
  const from = node.filled ? null : contents(node);
  if (!from) return node.kids;
  if (node.shownAt === clock) return node.kids;
  const before = node.source && from !== node.source && node.type === "INSTANCE" ? node.source : node.like;
  const old = before ? byName(kidsOf(before)) : null;
  const named = old ? byName(kidsOf(from)) : null;
  const list = kidsOf(from).map((source) => {
    let shown = node.shown.get(source);
    if (!shown) {
      const id = node.type === "INSTANCE" && !node.source ? `I${node.id};${source.id}` : `${node.id.startsWith("I") ? "" : "I"}${node.id};${source.id.replace(/^I[^;]*;/, "")}`;
      shown = new N(node.doc, source.type, free(node.doc, id));
      shown.source = source;
      node.shown.set(source, shown);
    }
    shown.parent = node;
    shown.like = old ? (old.names.get(named!.keys.get(source)!) ?? null) : null;
    return shown;
  });
  for (const [source, shown] of node.shown) if (!list.includes(shown)) node.shown.delete(source);
  node.kids = list;
  node.shownAt = clock;
  return list;
}

/** Layers by their kind and name, and which of that name they are. */
function byName(list: N[]) {
  const names = new Map<string, N>();
  const keys = new Map<N, string>();
  for (const node of list) {
    let key = `${node.type}:${nameOf(node)}`;
    while (names.has(key)) key += "+";
    names.set(key, node);
    keys.set(node, key);
  }
  return { names, keys };
}

/** What was changed about the layer this one took the place of. */
function carried(node: N, key: string): Kept | undefined {
  for (let at = node.like; at?.source; at = at.source) {
    const said = at.own.get(key) ?? (at.like ? carried(at, key) : undefined);
    if (said) return said;
  }
  return undefined;
}

const free = (doc: Doc, id: string) => {
  let said = id;
  for (let n = 2; doc.nodes.has(said); n++) said = `${id}~${n}`;
  return said;
};

/** Whose children a node shows: its component's, or its source's. Null when they're its own. */
function contents(node: N): N | null {
  if (node.type === "INSTANCE") {
    const main = mainOf(node);
    // A nested instance that hasn't been swapped shows what the one it comes from shows, edits and all.
    return node.source && mainOf(node.source) === main ? node.source : main;
  }
  return node.source;
}

/** The instance a layer is in, if it's in one. A layer someone put in a slot isn't. */
export function instanceAround(node: N): N | null {
  if (!node.source) return null;
  for (let at = node.parent; at; at = at.parent) if (at.type === "INSTANCE") return at;
  return null;
}

/** The component a layer belongs to, if it's part of one. */
export function componentAround(node: N): N | null {
  for (let at = node.parent; at; at = at.parent) if (at.type === "COMPONENT") return at;
  return null;
}

export const pageOf = (node: N): N | null => {
  let at: N | null = node;
  while (at && at.type !== "PAGE") at = at.parent;
  return at;
};

export function* everyNode(node: N): Generator<N> {
  for (const kid of kidsOf(node)) {
    yield kid;
    yield* everyNode(kid);
  }
}

// --- Values ---

/** The value as it's kept, wherever it comes from: here, the component, or the start. */
export function kept(node: N, key: string): Kept {
  const own = node.own.get(key);
  if (own) return own;
  if (!node.source && node.type !== "INSTANCE") return STARTS[node.type][key] ?? NOTHING;
  // Through every instance on the way, and asked for again and again while something's laid out.
  if (node.lookedAt !== stamp) {
    node.looked.clear();
    node.lookedAt = stamp;
  }
  let said = node.looked.get(key);
  if (!said) node.looked.set(key, (said = lookedUp(node, key)));
  return said;
}
function lookedUp(node: N, key: string): Kept {
  if (node.source) {
    const said = node.like && !OF_THE_PLACE.has(key) ? carried(node, key) : undefined;
    if (said) return said;
    // Swapped for another component, what it is comes from that one, and where it is from the old one.
    if (node.type === "INSTANCE" && !OF_THE_PLACE.has(key)) {
      const main = mainOf(node);
      if (main && main !== mainOf(node.source)) return kept(main, key);
    }
    return kept(node.source, key);
  }
  if (!OF_THE_PLACE.has(key)) {
    const main = mainOf(node);
    if (main) return kept(main, key);
  }
  return STARTS[node.type][key] ?? NOTHING;
}

const NOTHING: Kept = Object.freeze({ v: undefined });
/** The same, ready to be handed out. */
const STARTS = Object.fromEntries(Object.entries(DEFAULTS).map(([type, values]) => [type, Object.fromEntries(Object.entries(values).map(([key, v]) => [key, Object.freeze({ v })]))])) as Record<NodeType, Record<string, Kept>>;

/** Which component property says this about a layer, if any: visible, characters or mainComponent. */
export function references(node: N): Record<string, string> {
  return (kept(node, "references").v as Record<string, string> | undefined) ?? {};
}

/** The value a component property gives a layer. Undefined when none does. */
export function referred(node: N, field: string): Kept | undefined {
  if (field !== "visible" && field !== "characters" && field !== "mainComponent") return undefined;
  const key = references(node)[field];
  if (!key) return undefined;
  const owner = instanceAround(node);
  if (owner) return choice(owner, key);
  // In the component itself, a layer shows the default.
  const component = componentAround(node);
  const definition = component && ownerOf(component).definitions.get(key);
  return definition ? { v: definition.value, follows: definition.follows } : undefined;
}

/** What an instance says for one of its component's properties, or the default. */
export function choice(instance: N, key: string): Kept | undefined {
  const own = instance.chosen.get(key);
  if (own) return own;
  const main = mainOf(instance);
  if (instance.source && instance.source.type === "INSTANCE" && main === mainOf(instance.source)) return choice(instance.source, key);
  const definition = main && ownerOf(main).definitions.get(key);
  return definition ? { v: definition.value, follows: definition.follows } : undefined;
}

/** What a value comes to where this node is: its variable's, in the node's modes. */
export function resolved(node: N, value: Kept): unknown {
  if (!value.follows) return value.v;
  const found = valueOf(node.doc, value.follows, node);
  return found === undefined ? value.v : found;
}

/** The value of a field, looked up all the way. */
export function read(node: N, key: string): unknown {
  const from = referred(node, key);
  if (from) return resolved(node, from);
  const value = kept(node, key);
  if (!value.follows) return value.v;
  let found = resolved(node, value);
  // An opacity's variable counts in hundredths. [notes: A FLOAT variable bound to opacity is read as a percentage]
  if (key === "opacity" && typeof found === "number") found = Math.min(1, Math.max(0, found / 100));
  return found;
}

export const number = (node: N, key: string) => (read(node, key) as number) ?? 0;

export function nameOf(node: N): string {
  const own = node.own.get("name")?.v as string | undefined;
  if (own !== undefined) return own;
  if (node.type === "TEXT" && !node.source && (kept(node, "autoRename").v as boolean)) {
    // A text is called what it says, until it's given a name. [pencil: text/name]
    return String(read(node, "characters") ?? "").replace(/\s+/g, " ").trim() || "Text";
  }
  if (node.source) return nameOf(node.source);
  if (node.type === "INSTANCE") {
    const main = mainOf(node);
    return main ? nameOf(ownerOf(main)) : "Instance";
  }
  return NAMES[node.type];
}

const NAMES: Record<NodeType, string> = {
  DOCUMENT: "Untitled",
  PAGE: "Page",
  FRAME: "Frame",
  GROUP: "Group",
  SECTION: "Section",
  SLICE: "Slice",
  RECTANGLE: "Rectangle",
  ELLIPSE: "Ellipse",
  LINE: "Line",
  POLYGON: "Polygon",
  STAR: "Star",
  VECTOR: "Vector",
  TEXT: "Text",
  COMPONENT: "Component",
  COMPONENT_SET: "Component set",
  INSTANCE: "Instance",
  SLOT: "Slot",
  BOOLEAN_OPERATION: "Union",
};

// --- Variables ---

/** The mode a collection is in where this node is: the nearest one that says. [typings: ExplicitVariableModesMixin] */
export function modeOf(node: N | null, collection: Collection): string {
  if (!node) return collection.modes[0]!.modeId;
  // Asked for every variable of every layer, and the answer only changes when something's moved or told otherwise.
  const { epoch } = node.doc;
  let known = modesKnown.get(node);
  if (!known || known.clock !== clock || known.epoch !== epoch) modesKnown.set(node, (known = { clock, epoch, modes: new Map() }));
  let mode = known.modes.get(collection.id);
  if (!mode) known.modes.set(collection.id, (mode = nearestMode(node, collection)));
  return mode;
}
const modesKnown = new WeakMap<N, { clock: number; epoch: number; modes: Map<string, string> }>();

function nearestMode(node: N, collection: Collection): string {
  for (let at: N | null = node; at; at = at.parent) {
    // What's in an instance has the modes its component's layer has, unless the instance round it says.
    for (let from: N | null = at; from; from = from.source ?? from.main) {
      const said = from.modes.get(collection.id);
      if (said && collection.modes.some((m) => m.modeId === said)) return said;
    }
  }
  return node.doc.asked.get(collection.id) ?? collection.modes[0]!.modeId;
}

export const isAlias = (value: unknown): value is { type: "VARIABLE_ALIAS"; id: string } => !!value && typeof value === "object" && (value as { type?: string }).type === "VARIABLE_ALIAS";

/** What a variable comes to for a node. It may point at another, and that at a third. */
export function valueOf(doc: Doc, id: string, node: N | null, depth = 0): unknown {
  const variable = doc.variables.get(id);
  if (!variable || depth > 30) return undefined;
  const collection = doc.collections.get(variable.collection)!;
  const value = variable.values[modeOf(node, collection)];
  if (isAlias(value)) return valueOf(doc, value.id, node, depth + 1);
  if (value && typeof value === "object" && "opacity" in value && "color" in value) {
    // A colour at an opacity: the opacity counts only when the colour is whole. [notes: A composed colour's opacity]
    const { color, opacity } = value as { color: unknown; opacity: unknown };
    const said = (isAlias(color) ? valueOf(doc, color.id, node, depth + 1) : color) as { r: number; g: number; b: number; a?: number };
    const much = (isAlias(opacity) ? valueOf(doc, opacity.id, node, depth + 1) : opacity) as number;
    const a = said?.a ?? 1;
    return { ...said, a: a < 1 ? a : Math.min(1, Math.max(0, much / 100)) };
  }
  return value;
}

/** Paints with the colours of their variables in them. */
export function paintsFor(node: N, paints: readonly Record<string, unknown>[]): Record<string, unknown>[] {
  return paints.map((paint) => {
    const alias = (paint.boundVariables as Record<string, { id: string }> | undefined)?.color;
    if (alias) {
      const found = valueOf(node.doc, alias.id, node) as { r: number; g: number; b: number; a?: number } | undefined;
      // The variable's own alpha takes the place of the paint's opacity. [notes: A bound paint takes its variable's alpha]
      if (found) return { ...paint, color: { r: found.r, g: found.g, b: found.b }, opacity: found.a ?? 1 };
    }
    const stops = paint.gradientStops as Record<string, unknown>[] | undefined;
    if (stops?.some((stop) => (stop.boundVariables as object | undefined) && "color" in (stop.boundVariables as object))) {
      return {
        ...paint,
        gradientStops: stops.map((stop) => {
          const from = (stop.boundVariables as Record<string, { id: string }> | undefined)?.color;
          const found = from && (valueOf(node.doc, from.id, node) as { r: number; g: number; b: number; a?: number } | undefined);
          return found ? { ...stop, color: { r: found.r, g: found.g, b: found.b, a: found.a ?? 1 } } : stop;
        }),
      };
    }
    return paint;
  });
}

export function effectsFor(node: N, effects: readonly Record<string, unknown>[]): Record<string, unknown>[] {
  return effects.map((effect) => {
    const bound = effect.boundVariables as Record<string, { id: string }> | undefined;
    if (!bound || !Object.keys(bound).length) return effect;
    const next: Record<string, unknown> = { ...effect };
    for (const [field, alias] of Object.entries(bound)) {
      const found = valueOf(node.doc, alias.id, node);
      if (found === undefined) continue;
      if (field === "color") next.color = { a: 1, ...(found as object) };
      else if (field === "offsetX") next.offset = { ...(next.offset as object), x: found };
      else if (field === "offsetY") next.offset = { ...(next.offset as object), y: found };
      else next[field] = found;
    }
    return next;
  });
}

/** Fills or strokes as they're seen: a style's, or its own, with the variables looked up. */
export function paintsOf(node: N, field: "fills" | "strokes"): Record<string, unknown>[] {
  const value = kept(node, field);
  const style = value.style ? node.doc.styles.get(value.style) : null;
  return paintsFor(node, ((style ? style.values.paints!.v : value.v) as Record<string, unknown>[]) ?? []);
}

export function effectsOf(node: N): Record<string, unknown>[] {
  const value = kept(node, "effects");
  const style = value.style ? node.doc.styles.get(value.style) : null;
  return effectsFor(node, ((style ? style.values.effects!.v : value.v) as Record<string, unknown>[]) ?? []);
}

export const isSeen = (paint: Record<string, unknown>) => paint.visible !== false && (paint.opacity as number | undefined) !== 0;

/** Whether something's own fill can be seen. A shadow's spread, and whom it falls from, depend on it. */
export const hasFill = (node: N) => node.type !== "TEXT" && node.type !== "GROUP" && paintsOf(node, "fills").some(isSeen);

/** Frame-like: has a flow, clips, has guides. */
export const isFramed = (type: NodeType) => type === "FRAME" || type === "COMPONENT" || type === "COMPONENT_SET" || type === "INSTANCE" || type === "SLOT";
export const hasCorners = (type: NodeType) => isFramed(type) || type === "RECTANGLE" || type === "SECTION";
export const hasSides = (type: NodeType) => isFramed(type) || type === "RECTANGLE";

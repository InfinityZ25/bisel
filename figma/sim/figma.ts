/*
 * The figma global itself.
 *
 *   const { figma, sim } = createFigma({ plan: "professional" });
 *
 * `figma` is what a plugin sees, and nothing else. `sim` is for whoever runs
 * it: what was said to people, what was sent to the UI, and what went by that
 * Figma would have let go without a word.
 */
import { createHash } from "node:crypto";
import type { PluginAPI } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import { colour } from "./colours.ts";
import { newSlotKeys, setOf } from "./components.ts";
import { Doc, MODES, N, type Options, isFramed, kept, kidsOf, nameOf } from "./document.ts";
import { type Note, no, notSimulated } from "./errors.ts";
import { type Ways, behind, expose } from "./expose.ts";
import { inspectDocument } from "./inspect.ts";
import { isGroup, settle } from "./layout.ts";
import { dynamic, drawnBox, give, shapeOfNode, skipping } from "./nodes.ts";
import { transformed, written } from "./paths.ts";
import { createStyle, giveStyle, moveStyle, stylesOf } from "./styles.ts";
import { fromSvg } from "./svg.ts";
import { mixed } from "./texts.ts";
import { insert, joinSet, remove, wrap } from "./tree.ts";
import { check, checkNumber, checkString, copied, frozen, shapeNamed } from "./validate.ts";
import { VARIABLES } from "./variables.ts";

export interface Setup extends Partial<Options> {
  /** Families Figma has and we don't: they're drawn as Geist, and whoever runs it is told. */
  fonts?: (string | { family: string; styles: string[] })[];
  /** What the menu item that started the plugin is called. [typings: PluginAPI.command] */
  command?: string;
  /** What's in the plugin's storage already. */
  storage?: Record<string, unknown>;
  editorType?: "figma";
}

interface Notice {
  text: string;
  error: boolean;
  timeout?: number;
}

export interface Sim {
  doc: Doc;
  /** What was shown at the foot of the window. */
  notices: Notice[];
  ui: {
    html: string | null;
    options: Record<string, unknown>;
    visible: boolean;
    /** What the plugin sent to its window. */
    sent: unknown[];
    /** Something said by the window, which reaches figma.ui.onmessage. */
    send(message: unknown): void;
  };
  opened: string[];
  versions: { title: string; description?: string }[];
  /** The message it closed with. Undefined while it runs. */
  closed: string | true | undefined;
  /** What would have gone by unnoticed: things Figma ignores, and things that surely weren't meant. */
  notes(): Note[];
  /** Sets off what a plugin listens for with figma.on. */
  fire(event: string, detail?: unknown): Promise<void>;
  storage: Map<string, unknown>;
}

const nodeIn = (value: unknown): N => behind<N>(value) ?? no(`Expected node, got ${value === null ? "null" : typeof value}`);
const SEEN = new Set(["selectionchange", "currentpagechange", "close", "run"]);

/** What may be sent to the window: no functions and no symbols, and a node is only its id. [notes: figma.ui.postMessage() sends Map, Set and Date as {}] */
function sendable(value: unknown): unknown {
  if (typeof value === "function") no("Cannot unwrap function");
  if (typeof value === "symbol") no("Cannot unwrap symbol");
  if (value instanceof Uint8Array) return new Uint8Array(value);
  if (Array.isArray(value)) return value.map(sendable);
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, sendable(item)]));
  return value;
}

/** The size and kind of a picture, from its first bytes. */
function sizeOf(bytes: Uint8Array): { width: number; height: number; type: string } | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length > 24 && view.getUint32(0) === 0x89504e47) return { width: view.getUint32(16), height: view.getUint32(20), type: "image/png" };
  if (bytes.length > 10 && view.getUint32(0) === 0x47494638) return { width: view.getUint16(6, true), height: view.getUint16(8, true), type: "image/gif" };
  if (bytes.length > 4 && view.getUint16(0) === 0xffd8) {
    for (let i = 2; i + 9 < bytes.length; ) {
      if (bytes[i] !== 0xff) return null;
      const marker = bytes[i + 1]!;
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { width: view.getUint16(i + 7), height: view.getUint16(i + 5), type: "image/jpeg" };
      i += 2 + view.getUint16(i + 2);
    }
  }
  return null;
}

export function createFigma(setup: Setup = {}): { figma: PluginAPI; sim: Sim } {
  const { fonts = [], command = "", storage = {}, plan = "professional", documentAccess = "dynamic-page", fileName = "Bisel" } = setup;
  if (!(plan in MODES)) throw new Error(`There's no plan called ${plan}: ${Object.keys(MODES).join(", ")}`);
  const doc = new Doc({ plan, documentAccess, fileName });
  for (const font of fonts) typeof font === "string" ? doc.fonts.standIn(font) : doc.fonts.standIn(font.family, font.styles);
  const legacy = documentAccess !== "dynamic-page";
  if (legacy) doc.allLoaded = true;

  const listeners = new Map<string, { run: (detail?: unknown) => unknown; once: boolean }[]>();
  const messages: { run: (message: unknown, props: object) => unknown; once: boolean }[] = [];
  let onmessage: ((message: unknown, props: object) => unknown) | undefined;
  const kept_ = new Map<string, unknown>(Object.entries(storage));

  const sim: Sim = {
    doc,
    notices: [],
    ui: {
      html: null,
      options: {},
      visible: false,
      sent: [],
      send(message) {
        const props = { origin: "null" };
        onmessage?.(message, props);
        for (const one of [...messages]) {
          if (one.once) messages.splice(messages.indexOf(one), 1);
          one.run(message, props);
        }
      },
    },
    opened: [],
    versions: [],
    closed: undefined,
    notes: () => [...doc.notes, ...inspectDocument(doc)],
    async fire(event, detail) {
      const list = listeners.get(event) ?? [];
      for (const one of [...list]) {
        if (one.once) list.splice(list.indexOf(one), 1);
        await one.run(detail);
      }
    },
    storage: kept_,
  };

  // "The .on API runs the callbacks asynchronously", and twice the same is once. [typings: PluginAPI.on]
  const waiting = new Set<string>();
  doc.heard = (event) => {
    if (waiting.has(event) || !listeners.get(event)?.length) return;
    waiting.add(event);
    queueMicrotask(() => {
      waiting.delete(event);
      void sim.fire(event);
    });
  };

  const make = (type: ConstructorParameters<typeof N>[1], change?: (node: N) => void) => {
    const node = new N(doc, type);
    change?.(node);
    insert(doc.current, doc.current.kids.length, node);
    return give(node);
  };

  const listen = (once: boolean) => (_: Doc, event: string, run: () => unknown) => {
    if (typeof run !== "function") no("Expected callback to be a function");
    if (event === "documentchange" && !doc.allLoaded) no("Cannot register documentchange handler in incremental mode without calling figma.loadAllPagesAsync first.");
    if (!SEEN.has(event)) notSimulated(`figma.on("${event}")`);
    const list = listeners.get(event) ?? [];
    list.push({ run, once });
    listeners.set(event, list);
  };

  const ui = expose<Sim>({
    self: sim,
    type: () => "UIAPI",
    called: () => "figma.ui",
    print: () => "[figma.ui]",
    ways: {
      show: { call: (self) => void (self.ui.visible = true) },
      hide: { call: (self) => void (self.ui.visible = false) },
      resize: { call: (self, width: number, height: number) => void Object.assign(self.ui.options, { width: Math.max(70, width), height: Math.max(0, height) }) },
      reposition: { call: (self, x: number, y: number) => void (self.ui.options.position = { x, y }) },
      close: {
        call: (self) => {
          self.ui.html = null;
          self.ui.visible = false;
        },
      },
      postMessage: {
        call: (self, message: unknown) => {
          const plain = sendable(message);
          if (self.ui.html === null) no("No UI to send a message to");
          self.ui.sent.push(plain);
        },
      },
      onmessage: { get: () => onmessage, set: (_, run: typeof onmessage) => void (onmessage = run) },
      on: { call: (_, __: string, run: (typeof messages)[0]["run"]) => void messages.push({ run, once: false }) },
      once: { call: (_, __: string, run: (typeof messages)[0]["run"]) => void messages.push({ run, once: true }) },
      off: {
        call: (_, __: string, run: unknown) => {
          const at = messages.findIndex((one) => one.run === run);
          if (at >= 0) messages.splice(at, 1);
        },
      },
    },
  });

  const view = { x: 0, y: 0, zoom: 1 };
  const viewport = expose<typeof view>({
    self: view,
    type: () => "ViewportAPI",
    called: () => "figma.viewport",
    print: () => "[figma.viewport]",
    ways: {
      center: { get: () => frozen({ x: view.x, y: view.y }), set: (_, value: { x: number; y: number }) => (check("center", shapeNamed("Vector"), value), void Object.assign(view, { x: value.x, y: value.y })) },
      zoom: { get: () => view.zoom, set: (_, value: number) => (checkNumber("zoom", value, 0), void (view.zoom = value)) },
      bounds: { get: () => frozen({ x: view.x - 720 / view.zoom, y: view.y - 450 / view.zoom, width: 1440 / view.zoom, height: 900 / view.zoom }) },
      scrollAndZoomIntoView: {
        call: (_, nodes: unknown[]) => {
          if (!Array.isArray(nodes)) no('Property "nodes" failed validation: Expected array');
          const boxes = nodes.map(nodeIn).map(drawnBox).filter((box) => box !== null);
          if (!boxes.length) return;
          const [l, t] = [Math.min(...boxes.map((b) => b.x)), Math.min(...boxes.map((b) => b.y))];
          const [r, b] = [Math.max(...boxes.map((x) => x.x + x.width)), Math.max(...boxes.map((x) => x.y + x.height))];
          view.x = (l + r) / 2;
          view.y = (t + b) / 2;
          view.zoom = Math.min(1, 1440 / Math.max(1, r - l), 900 / Math.max(1, b - t));
        },
      },
    },
  });

  const QUOTA = 5 * 1024 * 1024;
  const clientStorage = expose<typeof kept_>({
    self: kept_,
    type: () => "ClientStorageAPI",
    called: () => "figma.clientStorage",
    print: () => "[figma.clientStorage]",
    ways: {
      getAsync: { call: async (all, key: string) => copied(all.get(key)) },
      setAsync: {
        call: async (all, key: string, value: unknown) => {
          const plain = sendable(value);
          // [notes: figma.clientStorage has a 5 MB quota]
          const size = [...all].reduce((sum, [k, v]) => sum + (k === key ? 0 : k.length + JSON.stringify(v ?? null).length), key.length + JSON.stringify(plain ?? null).length);
          if (size > QUOTA) no(`Failed to set client storage key "${key}": Client storage quota (5 MB) exceeded for this plugin ID. Please use less client storage.`);
          all.set(key, plain);
        },
      },
      deleteAsync: { call: async (all, key: string) => void all.delete(key) },
      keysAsync: { call: async (all) => [...all.keys()] },
    },
  });

  const parse = (value: unknown) => {
    if (typeof value !== "string") {
      check("color", { is: "union", of: [{ is: "string" }, shapeNamed("RGBA"), shapeNamed("RGB")] }, value);
      return { a: 1, ...(value as { r: number; g: number; b: number }) };
    }
    return colour(value) ?? no(`failed to parse color: ${value}`);
  };
  const rgbOnly = ({ r, g, b }: { r: number; g: number; b: number }) => ({ r, g, b });
  const util = expose<Doc>({
    self: doc,
    type: () => "UtilAPI",
    called: () => "figma.util",
    print: () => "[figma.util]",
    ways: {
      rgb: { call: (_, value: unknown) => rgbOnly(parse(value)) },
      rgba: {
        call: (_, value: unknown, alpha?: number) => {
          if (alpha !== undefined) checkNumber("alphaOverride", alpha, 0, 1);
          const found = parse(value);
          return { ...rgbOnly(found), a: alpha ?? found.a };
        },
      },
      solidPaint: {
        call: (_, value: unknown, more?: Record<string, unknown>) => {
          const found = parse(value);
          const said = typeof value === "string" ? /^(#(.{4}|.{8})$|.*\/|rgba|hsla)/i.test(value) : "a" in (value as object);
          return { type: "SOLID", ...copied(more ?? {}), color: rgbOnly(found), opacity: said ? found.a : ((more?.opacity as number) ?? 1) };
        },
      },
    },
  });

  const variables = expose<Doc>({ self: doc, type: () => "VariablesAPI", called: () => "figma.variables", print: () => "[figma.variables]", ways: VARIABLES });
  const teamLibrary = expose<Doc>({
    self: doc,
    type: () => "TeamLibraryAPI",
    called: () => "figma.teamLibrary",
    print: () => "[figma.teamLibrary]",
    // There are no libraries here.
    ways: { getAvailableLibraryVariableCollectionsAsync: { call: async () => [] } },
  });

  const image = (hash: string) => {
    const it = doc.images.get(hash)!;
    return expose<typeof it>({
      self: it,
      type: () => "Image",
      called: () => "Image",
      print: () => `[Image ${hash}]`,
      ways: {
        hash: { get: () => hash },
        getBytesAsync: { call: async (self) => new Uint8Array(self.bytes) },
        getSizeAsync: { call: async (self) => ({ width: self.width, height: self.height }) },
      },
    });
  };
  const createImage = (bytes: Uint8Array) => {
    check("createImage", { is: "bytes" }, bytes);
    const size = sizeOf(bytes);
    if (!size) return no("Image type is unsupported");
    // "Images have a maximum size of 4096 pixels." [typings: PluginAPI.createImage]
    if (size.width > 4096 || size.height > 4096) no("Image is too large");
    const hash = createHash("sha1").update(bytes).digest("hex");
    doc.images.set(hash, { bytes: new Uint8Array(bytes), ...size });
    return image(hash);
  };

  const boolean = (how: string) => (_: Doc, nodes: unknown[], parent: unknown, index?: number) => {
    const parts = listOf(nodes);
    // "You can't apply them to sections or frames." [help: Boolean operations]
    for (const part of parts) if (isFramed(part.type) || part.type === "SECTION") doc.note("boolean-frame", "A boolean operation takes shapes and text, not frames", part);
    const group = wrap("BOOLEAN_OPERATION", parts, nodeIn(parent), index);
    group.set("booleanOperation", { v: how });
    group.set("name", { v: { UNION: "Union", SUBTRACT: "Subtract", INTERSECT: "Intersect", EXCLUDE: "Exclude" }[how] });
    // It's painted as the topmost of what it's made of. [help: Boolean operations]
    const top = how === "SUBTRACT" ? group.kids[0]! : group.kids.at(-1)!;
    for (const key of ["fills", "strokes", "strokeWeight", "effects"]) group.set(key, kept(top, key));
    return give(group);
  };
  const listOf = (nodes: unknown) => {
    if (!Array.isArray(nodes)) return no("First argument must be an array of at least one node");
    return nodes.map(nodeIn);
  };

  const styles = {
    Paint: "PAINT",
    Text: "TEXT",
    Effect: "EFFECT",
    Grid: "GRID",
  } as const;
  const styleWays: Ways<Doc> = {};
  for (const [name, type] of Object.entries(styles)) {
    styleWays[`create${name}Style`] = { call: () => createStyle(doc, type) };
    styleWays[`getLocal${name}StylesAsync`] = { call: async () => stylesOf(doc, type) };
    styleWays[`getLocal${name}Styles`] = { call: () => (legacy ? stylesOf(doc, type) : dynamic(`figma.getLocal${name}StylesAsync`)) };
    styleWays[`moveLocal${name}StyleAfter`] = { call: (_, target: unknown, reference: unknown) => moveStyle(doc, target, reference) };
  }

  /** A line between pages is a page as well. [typings: PluginAPI.createPage, Page limit error] */
  const room = () => {
    if (doc.options.plan === "starter" && doc.root.kids.length >= 3) no("The Starter plan only comes with 3 pages. Upgrade to Professional for unlimited pages.");
  };

  const byId = (id: string) => {
    const node = doc.nodes.get(id);
    return node && !node.removed ? give(node) : null;
  };

  const timers = new Set<NodeJS.Timeout>();
  const closed = () => {
    if (sim.closed !== undefined) no("The plugin has been closed");
  };

  const ways: Ways<Doc> = {
    ...styleWays,
    apiVersion: { get: () => "1.0.0" },
    editorType: { get: () => "figma" },
    mode: { get: () => "default" },
    command: { get: () => command },
    fileKey: { get: () => undefined },
    pluginId: { get: () => "0" },
    currentUser: { get: () => no("“currentuser” isn't in the permissions of the manifest") },
    mixed: { get: () => mixed },
    ui: { get: () => ui },
    util: { get: () => util },
    viewport: { get: () => viewport },
    clientStorage: { get: () => clientStorage },
    variables: { get: () => variables },
    teamLibrary: { get: () => teamLibrary },
    // Only in FigJam, and only for payments. [typings: PluginAPI.timer]
    timer: { get: () => undefined },
    root: { get: () => give(doc.root) },
    currentPage: {
      get: () => give(doc.current),
      set: (_, page: unknown) => {
        if (!legacy) dynamic("figma.setCurrentPageAsync");
        doc.current = nodeIn(page);
      },
    },
    setCurrentPageAsync: {
      call: async (_, page: unknown) => {
        const node = nodeIn(page);
        if (node.type !== "PAGE" || node.removed) no("page does not exist");
        if (node === doc.current) return;
        doc.current = node;
        node.loaded = true;
        doc.heard?.("currentpagechange");
        doc.heard?.("selectionchange");
      },
    },
    loadAllPagesAsync: {
      call: async () => {
        doc.allLoaded = true;
        for (const page of doc.root.kids) page.loaded = true;
      },
    },
    skipInvisibleInstanceChildren: { get: () => skipping.has(doc), set: (_, yes: boolean) => void (yes ? skipping.add(doc) : skipping.delete(doc)) },
    hasMissingFont: { get: () => false },

    getNodeByIdAsync: { call: async (_, id: string) => byId(id) },
    getNodeById: { call: (_, id: string) => (legacy ? byId(id) : dynamic("figma.getNodeByIdAsync")) },
    getStyleByIdAsync: { call: async (_, id: string) => (doc.styles.has(id) ? giveStyle(doc, doc.styles.get(id)!) : null) },
    getStyleById: { call: (_, id: string) => (legacy ? (doc.styles.has(id) ? giveStyle(doc, doc.styles.get(id)!) : null) : dynamic("figma.getStyleByIdAsync")) },

    createFrame: { call: () => make("FRAME") },
    createRectangle: { call: () => make("RECTANGLE") },
    createEllipse: { call: () => make("ELLIPSE") },
    createPolygon: { call: () => make("POLYGON") },
    createStar: { call: () => make("STAR") },
    createVector: { call: () => make("VECTOR") },
    createSlice: { call: () => make("SLICE") },
    createLine: { call: () => make("LINE", (node) => void (node.h = 0)) },
    createText: {
      call: () => {
        const text = new N(doc, "TEXT");
        text.w = 0;
        insert(doc.current, doc.current.kids.length, text);
        return give(text);
      },
    },
    createSection: { call: () => make("SECTION", (node) => void (node.w = node.h = 496)) },
    createComponent: { call: () => make("COMPONENT", (node) => void (node.key = doc.nextKey())) },
    createPage: {
      call: () => {
        room();
        const page = doc.page(`Page ${doc.root.kids.length + 1}`);
        return give(page);
      },
    },
    createPageDivider: {
      call: (_, name = "---") => {
        // [typings: PluginAPI.createPageDivider]
        if (name !== "---" && !/^(\*+|–+|—+| +)$/.test(name)) no("The name of a page divider must be all asterisks, all en dashes, all em dashes, or all spaces");
        room();
        const page = doc.page(name);
        page.set("divider", { v: true });
        return give(page);
      },
    },
    createComponentFromNode: {
      call: (_, value: unknown) => {
        const node = nodeIn(value);
        const fails = () => no("Cannot create component from node");
        if (["COMPONENT", "COMPONENT_SET", "PAGE", "DOCUMENT", "SECTION"].includes(node.type) || node.source) fails();
        for (let at = node.parent; at; at = at.parent) if (["COMPONENT", "COMPONENT_SET", "INSTANCE"].includes(at.type)) fails();
        settle(node);
        const parent = node.parent!;
        const at = parent.kids.indexOf(node);
        if (node.type === "FRAME") {
          // The frame becomes the component, children and all. [pencil: components/from-node]
          const component = new N(doc, "COMPONENT");
          Object.assign(component, { x: node.x, y: node.y, w: node.w, h: node.h, turn: node.turn, modes: node.modes, key: doc.nextKey(), data: node.data });
          for (const [key, value] of node.own) component.set(key, value);
          if (!component.own.has("clipsContent")) component.set("clipsContent", { v: true });
          component.set("name", { v: nameOf(node) });
          insert(parent, at, component);
          for (const kid of [...node.kids]) insert(component, component.kids.length, kid);
          remove(node);
          return give(component);
        }
        const component = new N(doc, "COMPONENT");
        Object.assign(component, { x: node.x, y: node.y, w: node.w, h: node.h, key: doc.nextKey() });
        component.set("name", { v: nameOf(node) });
        insert(parent, at, component);
        if (isGroup(node) && node.type === "GROUP") {
          component.set("fills", { v: [] });
          const [x, y] = [node.x, node.y];
          for (const kid of [...node.kids]) {
            insert(component, component.kids.length, kid);
            kid.x -= x;
            kid.y -= y;
          }
          return give(component);
        }
        insert(component, 0, node);
        node.x = node.y = 0;
        return give(component);
      },
    },
    combineAsVariants: {
      call: (_, nodes: unknown[], parent: unknown, index?: number) => {
        const list = listOf(nodes);
        if (!list.length) no("First argument must be an array of at least one node");
        // [guide: combineAsVariants requires ComponentNodes]
        if (list.some((node) => node.type !== "COMPONENT")) no("Cannot move node. A COMPONENT_SET node cannot have children of type other than COMPONENT");
        if (list.some((node) => setOf(node))) no("Cannot combine components that are variants already");
        const set = wrap("COMPONENT_SET", list, nodeIn(parent), index);
        for (const component of list) joinSet(set, component);
        newSlotKeys(set);
        return give(set);
      },
    },
    group: { call: (_, nodes: unknown[], parent: unknown, index?: number) => give(wrap("GROUP", listOf(nodes), nodeIn(parent), index)) },
    union: { call: boolean("UNION") },
    subtract: { call: boolean("SUBTRACT") },
    intersect: { call: boolean("INTERSECT") },
    exclude: { call: boolean("EXCLUDE") },
    ungroup: {
      call: (_, value: unknown) => {
        const node = nodeIn(value);
        const parent = node.parent;
        if (!parent || node.type === "INSTANCE" || node.source) no("Cannot ungroup this node");
        settle(node);
        const at = parent!.kids.indexOf(node);
        const kids = [...node.kids];
        kids.forEach((kid, i) => {
          insert(parent!, at + i, kid);
          if (!isGroup(node)) {
            kid.x += node.x;
            kid.y += node.y;
          }
        });
        if (!node.removed && node.parent) remove(node);
        return kids.map(give);
      },
    },
    flatten: {
      call: (_, nodes: unknown[], parent?: unknown, index?: number) => {
        const list = listOf(nodes);
        if (!list.length) no("First argument must be an array of at least one node");
        if (list.some((node) => node.turn || node.type === "TEXT")) notSimulated("flattening text, or anything turned");
        const flat: { windingRule: "NONZERO" | "EVENODD" | "NONE"; data: string }[] = [];
        const into = parent === undefined ? doc.current : nodeIn(parent);
        const add = (node: N, x: number, y: number) => {
          settle(node);
          if (isGroup(node)) return node.kids.forEach((kid) => add(kid, x + kid.x - node.x, y + kid.y - node.y));
          if (isFramed(node.type)) return kidsOf(node).forEach((kid) => add(kid, x + kid.x, y + kid.y));
          for (const { windingRule, list: outline } of shapeOfNode(node)) flat.push({ windingRule, data: written(transformed(outline, [1, 0, 0, 1, x, y])) });
        };
        for (const node of list) add(node, node.x, node.y);
        const vector = new N(doc, "VECTOR");
        // It's painted like the topmost of them.
        let top = list.at(-1)!;
        while (isGroup(top) || (isFramed(top.type) && kidsOf(top).length)) top = kidsOf(top).at(-1)!;
        for (const key of ["fills", "strokes", "strokeWeight", "strokeCap", "strokeJoin", "strokeAlign"]) vector.set(key, kept(top, key));
        insert(into, index ?? into.kids.length, vector);
        (give(vector) as { vectorPaths: unknown }).vectorPaths = flat;
        vector.set("name", { v: nameOf(list[0]!) });
        for (const node of list) if (!node.removed) remove(node);
        return give(vector);
      },
    },
    createNodeFromSvg: { call: (_, svg: string) => give(fromSvg(doc, svg)) },
    createImage: { call: (_, bytes: Uint8Array) => createImage(bytes) },
    createImageAsync: {
      call: async (_, src: string) => {
        checkString("createImageAsync", src);
        const found = /^data:image\/[\w+.-]+;base64,(.*)$/s.exec(src);
        if (!found) return notSimulated("createImageAsync from the network", "Use figma.createImage with the bytes, or a data: address");
        return createImage(new Uint8Array(Buffer.from(found[1]!, "base64")));
      },
    },
    getImageByHash: { call: (_, hash: string) => (doc.images.has(hash) ? image(hash) : null) },

    listAvailableFontsAsync: { call: async () => doc.fonts.list() },
    loadFontAsync: {
      call: async (_, name: { family: string; style?: string }) => {
        if (typeof name === "symbol") no("Cannot unwrap symbol");
        check("fontName", shapeNamed("FontNameInput"), name);
        const family = doc.fonts.families.get(name.family);
        const styles = family ? (name.style === undefined ? [...family.styles.keys()] : family.styles.has(name.style) ? [name.style] : []) : [];
        if (!styles.length) {
          // [notes: Font style names are exact and space-sensitive]
          const near = family && name.style ? [...family.styles.keys()].find((s) => s.replace(/\s/g, "").toLowerCase() === name.style!.replace(/\s/g, "").toLowerCase()) : undefined;
          throw new Error(`in loadFontAsync: The font "${name.family}${name.style ? ` ${name.style}` : ""}" could not be loaded${near ? `. This family calls it "${near}"` : ""}`);
        }
        if (family!.standIn) doc.note("font", `We don't have ${name.family}: it's measured and drawn as Geist`);
        for (const style of styles) doc.fonts.loaded.add(`${name.family}/${style}`);
      },
    },
    getFontFamilyVariationAxes: {
      call: (_, family: string) => {
        const found = doc.fonts.families.get(family);
        if (!found) return no(`Font family "${family}" is not available.`);
        return found.axes && [...found.axes];
      },
    },

    notify: {
      call: (_, message: string, options?: { timeout?: number; error?: boolean }) => {
        checkString("message", message);
        // "It is limited to 100 characters. Longer messages will be truncated." [typings: PluginAPI.notify]
        if (message.length > 100) doc.note("notify", `A notice longer than 100 characters is cut: “${message.slice(0, 40)}…”`);
        const notice: Notice = { text: message.slice(0, 100), error: options?.error ?? false, timeout: options?.timeout };
        sim.notices.push(notice);
        return { cancel: () => void sim.notices.splice(sim.notices.indexOf(notice), 1) };
      },
    },
    closePlugin: {
      call: (_, message?: string) => {
        if (message !== undefined) checkString("message", message);
        void sim.fire("close");
        sim.closed = message ?? true;
        sim.ui.html = null;
        for (const timer of timers) clearTimeout(timer);
      },
    },
    showUI: {
      call: (_, html: string, options: Record<string, unknown> = {}) => {
        checkString("html", html);
        sim.ui.html = html;
        sim.ui.options = { width: 300, height: 200, ...options };
        sim.ui.visible = options.visible !== false;
      },
    },
    openExternal: { call: (_, url: string) => void sim.opened.push(url) },
    commitUndo: { call: () => undefined },
    saveVersionHistoryAsync: {
      call: async (_, title: string, description?: string) => {
        if (!title) no("title must be a non-empty string");
        sim.versions.push({ title, description });
        return { id: String(sim.versions.length) };
      },
    },
    on: { call: listen(false) },
    once: { call: listen(true) },
    off: {
      call: (_, event: string, run: unknown) => {
        const list = listeners.get(event);
        const at = list?.findIndex((one) => one.run === run) ?? -1;
        if (at >= 0) list!.splice(at, 1);
      },
    },
    base64Encode: { call: (_, bytes: Uint8Array) => Buffer.from(bytes).toString("base64") },
    base64Decode: { call: (_, text: string) => new Uint8Array(Buffer.from(text, "base64")) },
    getFileThumbnailNodeAsync: { call: async () => (doc.root.own.get("thumbnail")?.v ? give(doc.root.own.get("thumbnail")!.v as N) : null) },
    setFileThumbnailNodeAsync: { call: async (_, node: unknown) => doc.root.set("thumbnail", { v: node === null ? null : nodeIn(node) }) },
    importComponentByKeyAsync: { call: async (_, key: string) => no(`Component with key "${key}" not found`) },
    importComponentSetByKeyAsync: { call: async (_, key: string) => no(`Component set with key "${key}" not found`) },
    importStyleByKeyAsync: { call: async (_, key: string) => no(`Style with key "${key}" not found`) },
    listAvailableShaders: { call: async () => [] },
  };

  const figma = expose<Doc>({
    self: doc,
    type: () => "PluginAPI",
    called: () => "figma",
    print: () => "[figma]",
    ways,
    alive: (_, member) => {
      if (member !== "closePlugin" && member !== "mixed") closed();
    },
  });
  return { figma: figma as PluginAPI, sim };
}

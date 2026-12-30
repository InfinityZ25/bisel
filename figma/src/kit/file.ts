/*
 * The file that's being written: what's in it already, what it can have on
 * this plan, and how everything of ours is found again the next time.
 */
import type { Report } from "../said.ts";
import type { Def, Family } from "./define.ts";

export type Scheme = "light" | "dark";

export interface Colour {
  /** The variable to bind, by day and by night. They're the same one where a collection may have two modes. */
  light: Variable;
  dark: Variable;
  /** What it shows, to pass along: bound a second time, Figma shows what it's handed. */
  values: Record<Scheme, RGBA>;
}

export interface FileState {
  families: Family[];
  defs: Map<string, Def>;
  colours: Map<string, Colour>;
  numbers: Map<string, { variable: Variable; value: number }>;
  effects: Map<string, Record<Scheme, EffectStyle>>;
  faces: Map<string, Record<Scheme, PaintStyle>>;
  texts: Map<string, TextStyle>;
  /** The colours' collection and its modes. Without a dark one, `dark` is null and the dark has a collection of its own. */
  modes: { colour: VariableCollection; light: string; dark: string | null } | null;
  font: { text: string; code: string; styles: Record<400 | 500 | 600, string>; codeStyle: string };
  /** Ids by our own keys, a group for each family. */
  known: Map<string, Record<string, string>>;
  /** Keys that were asked for on this run, so what's left over can be told. */
  seen: Set<string>;
  report: Report;
  /** Where a family's things live. */
  home: (family: string) => Promise<SectionNode | PageNode>;
  /** Where what's no longer in Bisel goes. */
  attic: (node: ComponentNode | ComponentSetNode) => Promise<void>;
  tell: (what: string) => void;
}

export let file: FileState;
/** What else has to be forgotten when another run begins. */
export const onOpen: (() => void)[] = [];

const DATA = "bisel";

/** Begins. Everything that was found in another file, or on another run, is forgotten. */
export function open(families: Family[], more: Partial<FileState> = {}): FileState {
  file = {
    families,
    defs: new Map(),
    colours: new Map(),
    numbers: new Map(),
    effects: new Map(),
    faces: new Map(),
    texts: new Map(),
    modes: null,
    font: { text: "Geist", code: "Geist Mono", styles: { 400: "Regular", 500: "Medium", 600: "SemiBold" }, codeStyle: "Regular" },
    known: new Map(),
    seen: new Set(),
    report: { made: {}, left: [], kept: [], missing: [], byHand: [] },
    home: async () => figma.currentPage,
    attic: async () => {},
    tell: () => {},
    ...more,
  };
  for (const family of families) {
    for (const def of family.components) {
      const other = file.defs.get(def.name);
      if (other) throw new Error(`Two components are called “${def.name}”: one in ${other.family} and one in ${def.family}`);
      file.defs.set(def.name, def);
    }
  }
  for (const forget of onOpen) forget();
  last = Date.now();
  return file;
}

// --- Finding things again ---

const parse = (text: string): Record<string, string> => {
  try {
    return JSON.parse(text || "{}") as Record<string, string>;
  } catch {
    return {};
  }
};

/** What's kept with the file. Where plugin data can't be written it's simply not there, and names have to do. */
export function recall(what: string): Record<string, string> {
  try {
    return parse(figma.root.getPluginData(`${DATA}:${what}`));
  } catch {
    return {};
  }
}
/** Whether anything can be. An agent's way in has no plugin data. */
export function remembers() {
  try {
    figma.root.getPluginData(DATA);
    return true;
  } catch {
    return false;
  }
}
export function remember(what: string, value: Record<string, string>) {
  try {
    const text = JSON.stringify(value);
    if (figma.root.getPluginData(`${DATA}:${what}`) !== text) figma.root.setPluginData(`${DATA}:${what}`, text);
  } catch {
    // Then it isn't, and names have to do.
  }
}

const groupOf = (key: string) => key.slice(0, key.indexOf("/"));
const known = (group: string) => {
  let ids = file.known.get(group);
  if (!ids) file.known.set(group, (ids = recall(`ids:${group}`)));
  return ids;
};

/** "button/set:Button" is what we made under that key before, or what `named` finds in its place. */
export async function find<T extends BaseNode>(key: string, types: string[], named?: () => T | null | undefined): Promise<T | null> {
  const id = known(groupOf(key))[key];
  const node = id ? await figma.getNodeByIdAsync(id) : null;
  if (node && !node.removed && types.includes(node.type)) return node as T;
  const other = named?.();
  if (other && types.includes(other.type)) {
    keep(key, other);
    return other;
  }
  return null;
}
export function keep(key: string, node: BaseNode) {
  file.seen.add(key);
  known(groupOf(key))[key] = node.id;
}
export function forget(key: string) {
  delete known(groupOf(key))[key];
}
/** Writes down what was made, so that the next run finds it. */
export function settleKeys() {
  for (const [group, ids] of file.known) remember(`ids:${group}`, ids);
}
export const keysOf = (group: string) => Object.keys(known(group));

export const count = (what: string, by = 1) => void (file.report.made[what] = (file.report.made[what] ?? 0) + by);
export const missing = (what: string) => {
  if (!file.report.missing.includes(what)) file.report.missing.push(what);
};
export const left = (what: string) => {
  if (!file.report.left.includes(what)) file.report.left.push(what);
};
export const kept = (what: string) => {
  if (!file.report.kept.includes(what)) file.report.kept.push(what);
};

// --- Letting Figma breathe ---

let last = 0;
let stopped = false;
export const stop = (yes: boolean) => void (stopped = yes);
export class Stopped extends Error {}

/**
 * Asked often, and nearly always answered at once. After a twentieth of a
 * second of work it lets Figma draw, and it's where a run can be ended.
 */
export function breathe(): Promise<void> | undefined {
  if (Date.now() - last < 50) return undefined;
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      last = Date.now();
      if (stopped) reject(new Stopped("Stopped, and what was made stays"));
      else resolve();
    }, 0);
  });
}

// --- Small things ---

export function rgba(hex: string): RGBA {
  const [r, g, b, a] = [1, 3, 5, 7].map((i) => (hex.length > i ? parseInt(hex.slice(i, i + 2), 16) / 255 : 1)) as [number, number, number, number];
  return { r, g, b, a };
}
export const rgb = ({ r, g, b }: RGBA): RGB => ({ r, g, b });
export const round = (n: number, by = 1000) => Math.round(n * by) / by || 0;

/** Whether everything that's said is so already. What Figma adds of its own doesn't count, and what's bound does. */
export function same(said: unknown, now: unknown): boolean {
  if (said === now) return true;
  if (typeof said === "number" && typeof now === "number") return Math.abs(said - now) < 1e-4;
  if (!said || !now || typeof said !== "object" || typeof now !== "object") return false;
  if (Array.isArray(said)) return Array.isArray(now) && said.length === now.length && said.every((one, i) => same(one, now[i]));
  const [a, b] = [said as Record<string, unknown>, now as Record<string, unknown>];
  if (Object.keys((b.boundVariables as object | undefined) ?? {}).length !== Object.keys((a.boundVariables as object | undefined) ?? {}).length) return false;
  return Object.keys(a).every((key) => same(a[key], b[key]) || (key === "boundVariables" && !Object.keys(a[key] as object).length));
}

/** Writes what isn't so yet. Nothing that's the same is written again, so a second run changes nothing. */
export function put<T extends object, K extends keyof T>(node: T, key: K, value: T[K]) {
  if (!same(value, node[key])) node[key] = value;
}

/*
 * Components: their variants, their properties and how they answer a hand.
 * One that's there already is changed and never made again, or every instance
 * of it, here and in other files, would lose it.
 */
import { type Def, type PropRef } from "./define.ts";
import { type Box } from "./el.ts";
import { breathe, count, file, find, forget, keep, kept, missing, onOpen, put, round, same } from "./file.ts";
import { type Tied, box, componentId, daylight } from "./mount.ts";
import { curves, springs } from "../data/motion.ts";
import { nameById } from "./icons.ts";

export interface Built {
  node: ComponentNode | ComponentSetNode;
  def: Def;
  variants: Map<string, ComponentNode>;
  /** Our names for its properties, and Figma's, which have a number behind them. */
  keys: Map<string, string>;
}

const built = new Map<string, Promise<Built>>();
/** Those that are being made now, each for the one before it. */
const making: string[] = [];
onOpen.push(() => {
  built.clear();
  making.length = 0;
});

// --- Variants ---

const nameOf = (variant: Record<string, string>) => Object.entries(variant).map(([key, value]) => `${key}=${value}`).join(", ");

export function variantsOf(def: Def): Record<string, string>[] {
  const all = Object.entries(def.variants).reduce<Record<string, string>[]>((list, [key, values]) => list.flatMap((one) => values.map((value) => ({ ...one, [key]: value }))), [{}]);
  return def.skip ? all.filter((one) => !def.skip!(one)) : all;
}

/** What was asked for, with the rest as it is by itself. What isn't there is said at once, with what is. */
export function valuesFor(def: Def, props: Record<string, string | boolean>) {
  const variant = { ...variantsOf(def)[0]! };
  const values = Object.fromEntries(Object.entries(def.properties).map(([key, { value }]) => [key, value]));
  for (const [key, value] of Object.entries(props)) {
    if (key in def.variants) {
      if (!def.variants[key]!.includes(value as string)) throw new Error(`${def.name} has no ${key} “${String(value)}”. There are: ${def.variants[key]!.join(", ")}`);
      variant[key] = value as string;
    } else if (key in values) {
      if (typeof value !== typeof values[key]) throw new Error(`“${key}” of ${def.name} is ${typeof values[key] === "boolean" ? "a yes or no" : "words"}, and it was given ${JSON.stringify(value)}`);
      values[key] = value;
    } else throw new Error(`${def.name} has no property “${key}”. It has: ${[...Object.keys(def.variants), ...Object.keys(def.properties)].join(", ")}`);
  }
  if (def.skip?.(variant)) throw new Error(`${def.name} has no variant with ${nameOf(variant)}`);
  return { variant, values };
}

export function mainOf(one: Built, variant: Record<string, string>): ComponentNode {
  const found = one.variants.get(nameOf(variant));
  if (!found) throw new Error(`${one.def.name} has no variant with ${nameOf(variant)}`);
  return found;
}
export function keyIn(one: Built, prop: string) {
  const key = one.keys.get(prop);
  if (!key) throw new Error(`${one.def.name} has no property “${prop}” in this file`);
  return key;
}

/** The component, made if it isn't there and put right if it is. Once in a run. */
export function ensure(def: Def): Promise<Built> {
  let promise = built.get(def.name);
  if (!promise) {
    making.push(def.name);
    promise = make(def).finally(() => void making.pop());
    built.set(def.name, promise);
  } else if (making.includes(def.name)) throw new Error(`${[...making.slice(making.indexOf(def.name)), def.name].join(" needs ")}, so neither can be made first. One of them has to take the other in a slot, or draw its own`);
  return promise;
}

/**
 * One that's in the file already, as it is there: for a piece that uses it and
 * hasn't got what it's drawn from. An instance of it will do everything but
 * be drawn larger.
 */
export async function known(name: string, home: (slug: string) => Promise<SectionNode>, order: { slug: string }[]) {
  if (built.has(name)) return;
  for (const slug of name.startsWith(".") ? ["parts"] : order.map((one) => one.slug)) {
    const there = await find<ComponentSetNode | ComponentNode>(`${slug}/${name}`, ["COMPONENT_SET", "COMPONENT"], () => undefined);
    const node = there ?? ((await home(slug)).findOne((one) => one.name === name && (one.type === "COMPONENT_SET" || (one.type === "COMPONENT" && one.parent?.type !== "COMPONENT_SET"))) as ComponentSetNode | null);
    if (!node) continue;
    const def: Def = { name, says: node.description, family: slug, variants: {}, properties: {}, draw: () => ({ kind: "box", flow: "row", kids: [{ kind: "text", text: name }] }) };
    const keys = new Map<string, string>();
    for (const [key, one] of Object.entries(node.componentPropertyDefinitions)) {
      if (one.type === "VARIANT") def.variants[key] = one.variantOptions!;
      else if (one.type !== "SLOT") {
        const value = one.type === "INSTANCE_SWAP" ? nameById(one.defaultValue as string) : one.defaultValue;
        def.properties[plain(key)] = { type: one.type, value, says: "" };
        keys.set(plain(key), key);
      }
    }
    const variants = new Map<string, ComponentNode>();
    if (node.type === "COMPONENT_SET") {
      // The usual one is what an instance is without being told, and the file knows which that is.
      const usual = node.defaultVariant.variantProperties!;
      for (const [key, values] of Object.entries(def.variants)) def.variants[key] = [usual[key]!, ...values.filter((value) => value !== usual[key])];
      for (const one of node.children as ComponentNode[]) variants.set(nameOf(Object.fromEntries(Object.keys(def.variants).map((key) => [key, one.variantProperties![key]!]))), one);
    } else variants.set("", node);
    file.defs.set(name, def);
    built.set(name, Promise.resolve({ node, def, variants, keys }));
    return;
  }
  missing(`“${name}” isn't in the file yet. Its piece comes first`);
}

const plain = (key: string) => key.replace(/#[^#]*$/, "");

async function make(def: Def): Promise<Built> {
  const group = def.family ?? "parts";
  const home = await file.home(group);
  const setKey = `${group}/${def.name}`;
  const combos = variantsOf(def);
  const single = !Object.keys(def.variants).length;
  const type = single ? "COMPONENT" : "COMPONENT_SET";
  const before = async (name: string) => find<ComponentNode | ComponentSetNode>(`${group}/${name}`, [type], () => home.findOne((one) => one.name === name && one.type === type) as ComponentSetNode | null);
  const old = (await before(def.name)) ?? (def.was ? await before(def.was) : null);
  if (old && old.name === def.was) forget(`${group}/${def.was}`);
  file.tell(def.name);

  const refs = Object.fromEntries(Object.entries(def.properties).map(([prop, { type, value }]) => [prop, { prop, type, value } as PropRef]));
  const tied: Tied[] = [];
  const variants = new Map<string, ComponentNode>();
  const fresh: ComponentNode[] = [];
  const there = new Map<string, ComponentNode>();
  if (old?.type === "COMPONENT_SET") for (const one of old.children) if (one.type === "COMPONENT") there.set(one.name, one);
  for (const variant of combos) {
    await breathe();
    const name = single ? def.name : nameOf(variant);
    let node = single ? (old as ComponentNode | null) : (there.get(name) ?? null);
    there.delete(name);
    if (!node) {
      node = figma.createComponent();
      node.name = name;
      home.appendChild(node);
      fresh.push(node);
      count("variants");
    }
    const drawn = def.draw(variant, refs);
    if (drawn.kind !== "box") throw new Error(`${def.name} has to draw a row, a column or a free box`);
    variants.set(nameOf(variant), node);
    await box(node, { ...drawn, name } as Box, { ...daylight, component: node, tied }, true);
  }

  let node: ComponentNode | ComponentSetNode;
  if (single) node = variants.get("")!;
  else if (old) {
    node = old;
    for (const one of fresh) node.appendChild(one);
    // A variant that's gone from the code is kept for whoever uses it, out of the way.
    for (const [name, one] of there) {
      one.name = `${def.name}, ${name}`;
      await retire(one);
    }
  } else {
    node = figma.combineAsVariants(fresh, home as BaseNode & ChildrenMixin);
    count("components");
  }
  if (single && !old) count("components");
  put(node, "name", def.name);
  keep(setKey, node);
  if (!single) layOut(node as ComponentSetNode, def, variants);

  const keys = await properties(node, def, tied, variants);
  put(node, "description", def.says);
  const page = def.link ?? `https://component.jcedeno.us/components/${def.family ?? ""}`;
  if (!def.name.startsWith(".") && !same([{ uri: page }], node.documentationLinks)) node.documentationLinks = [{ uri: page }];
  await answers(def, variants);
  return { node, def, variants, keys };
}

// --- Properties ---

async function properties(node: ComponentNode | ComponentSetNode, def: Def, tied: Tied[], variants: Map<string, ComponentNode>) {
  const keys = new Map<string, string>();
  const slots = new Map<string, string>();
  const now = node.componentPropertyDefinitions;
  for (const [key, { type }] of Object.entries(now)) {
    if (type === "SLOT") slots.set(plain(key), slots.get(plain(key)) ?? key);
    else if (type !== "VARIANT") keys.set(plain(key), key);
  }
  for (const [prop, { type, value, from }] of Object.entries(def.properties)) {
    const initial = type === "INSTANCE_SWAP" ? await componentId(String(value)) : value;
    const key = keys.get(prop);
    if (key && now[key]!.type === type) {
      if (now[key]!.defaultValue !== initial) node.editComponentProperty(key, { defaultValue: initial });
    } else {
      if (key) node.deleteComponentProperty(key);
      const liked = type === "INSTANCE_SWAP" ? { preferredValues: await likedOf(from ?? LIKED) } : undefined;
      keys.set(prop, node.addComponentProperty(prop, type, initial, liked));
    }
  }
  for (const [prop, key] of keys) {
    if (prop in def.properties) continue;
    node.deleteComponentProperty(key);
    keys.delete(prop);
  }
  const wanted = new Map<SceneNode, Record<string, string>>();
  for (const { node: layer, field, prop } of tied) wanted.set(layer, { ...wanted.get(layer), [field]: keys.get(prop)! });
  for (const [layer, refs] of wanted) if (!same(refs, layer.componentPropertyReferences) || !same(layer.componentPropertyReferences, refs)) layer.componentPropertyReferences = refs;

  // A slot has one property for all the variants, by its name.
  for (const variant of variants.values()) {
    for (const slot of variant.findAllWithCriteria({ types: ["SLOT"] })) {
      let at: BaseNode | null = slot.parent;
      while (at && at !== variant && at.type !== "INSTANCE") at = at.parent;
      if (at?.type === "INSTANCE") continue;
      const has = (slot.componentPropertyReferences as { slotContentId?: string } | null)?.slotContentId;
      const own = [...slots].find(([name]) => name === slot.name)?.[1];
      if (own && has !== own) {
        slot.componentPropertyReferences = { slotContentId: own } as never;
        if (has && node.componentPropertyDefinitions[has]) node.deleteComponentProperty(has);
      } else if (!own && has) slots.set(slot.name, has);
    }
  }
  return keys;
}
async function likedOf(names: string[]) {
  const out: { type: "COMPONENT"; key: string }[] = [];
  for (const name of names) {
    const { key } = (await figma.getNodeByIdAsync(await componentId(name))) as ComponentNode;
    if (!out.some((one) => one.key === key)) out.push({ type: "COMPONENT", key });
  }
  return out;
}
/** What's offered first when an icon's changed. The rest are a search away. */
const LIKED = ["plus", "check", "x", "search", "chevron-down", "chevron-right", "chevron-left", "arrow-right", "download", "upload", "send", "trash", "pencil", "copy", "settings", "bell", "star", "clock", "mail", "user", "calendar-days", "ellipsis", "info"];

// --- How a set is laid out ---

export interface Grid {
  /** Where each value of the first block down begins, and how much room it has. */
  down: { variant: Record<string, string>; y: number; h: number }[];
  across: { variant: Record<string, string>; x: number; w: number }[];
  /** The whole set's size. */
  w: number;
  h: number;
}
const AIR = 24;
const grids = new Map<string, Grid>();
export const gridOf = (name: string) => grids.get(name);

/** A table: what goes across along the top, and the rest down the side. The usual one is at the top left, where Figma looks for it. */
function layOut(set: ComponentSetNode, def: Def, variants: Map<string, ComponentNode>) {
  const axes = Object.keys(def.variants);
  const across = def.across ?? axes.slice(-1);
  const down = axes.filter((axis) => !across.includes(axis));
  const pick = (variant: Record<string, string>, of: string[]) => Object.fromEntries(of.map((axis) => [axis, variant[axis]!]));
  const lines = (of: string[]) => [...new Map(variantsOf(def).map((variant) => [nameOf(pick(variant, of)), pick(variant, of)])).values()];
  const [columns, rows] = [lines(across), lines(down)];
  const at = (column: Record<string, string>, row: Record<string, string>) => variants.get(nameOf(Object.fromEntries(axes.map((axis) => [axis, column[axis] ?? row[axis]!]))));
  // Even a small mark needs room above it for its column heading.
  const wide = columns.map((column) => Math.max(columns.length > 1 ? 64 : 0, ...rows.map((row) => at(column, row)?.width ?? 0)));
  const high = rows.map((row) => Math.max(...columns.map((column) => at(column, row)?.height ?? 0)));
  const grid: Grid = { down: [], across: [], w: AIR, h: 0 };
  let y = AIR;
  rows.forEach((row, r) => {
    let x = AIR;
    columns.forEach((column, c) => {
      const node = at(column, row);
      if (node) {
        put(node, "x", round(x + (wide[c]! - node.width) / 2));
        put(node, "y", round(y + (high[r]! - node.height) / 2));
      }
      if (!r) grid.across.push({ variant: column, x, w: wide[c]! });
      x += wide[c]! + AIR;
      grid.w = Math.max(grid.w, x);
    });
    grid.down.push({ variant: row, y, h: high[r]! });
    y += high[r]! + AIR;
  });
  grid.h = y;
  const { w, h } = grid;
  if (Math.abs(set.width - w) > 0.01 || Math.abs(set.height - h) > 0.01) set.resizeWithoutConstraints(w, h);
  put(set, "fills", []);
  put(set, "strokes", []);
  put(set, "clipsContent", false);
  grids.set(def.name, grid);
}

// --- What a hand does to it ---

const ease = (name: "ease-out"): Easing => {
  const [x1, y1, x2, y2] = curves[name] as [number, number, number, number];
  return { type: "CUSTOM_CUBIC_BEZIER", easingFunctionCubicBezier: { x1, y1, x2, y2 } };
};
/** How long and how, by the tokens' names. Figma counts in seconds. */
export function transition(how: "press" | "spring-fast" | "spring"): Transition {
  if (how === "press") return { type: "SMART_ANIMATE", easing: ease("ease-out"), duration: 0.15 };
  const [ms, stiffness, damping] = springs[`duration-${how}`] as [number, number, number];
  return { type: "SMART_ANIMATE", easing: { type: "CUSTOM_SPRING", easingFunctionSpring: { mass: 1, stiffness, damping, initialVelocity: 0 } }, duration: ms / 1000 };
}

async function answers(def: Def, variants: Map<string, ComponentNode>) {
  const { states, presses } = def;
  if (!states && !presses) return;
  for (const variant of variantsOf(def)) {
    const node = variants.get(nameOf(variant))!;
    const reactions: Reaction[] = [];
    const to = (trigger: Trigger["type"], change: Record<string, string>, how: Transition) => {
      const target = variants.get(nameOf({ ...variant, ...change }));
      if (target && target !== node) reactions.push({ trigger: { type: trigger } as Trigger, actions: [{ type: "NODE", destinationId: target.id, navigation: "CHANGE_TO", transition: how, preserveScrollPosition: false }] });
    };
    if (states) {
      const now = variant[states.prop];
      if (now === states.rest && states.hover) to("ON_HOVER", { [states.prop]: states.hover }, transition("press"));
      if ((now === states.rest || now === states.hover) && states.pressed) to("ON_PRESS", { [states.prop]: states.pressed }, transition("press"));
    }
    const off = states && ![states.rest, states.hover, states.pressed].includes(variant[states.prop]!);
    for (const { prop, from, to: next, with: how } of presses ?? []) if (variant[prop] === from && !off) to("ON_CLICK", { [prop]: next }, transition(how ?? "spring-fast"));
    if (!same(reactions, node.reactions) || node.reactions.length !== reactions.length) await node.setReactionsAsync(reactions);
  }
}

// --- What isn't in Bisel any more ---

/** Nothing that someone may be using is thrown away. It goes where it's plain that it's over. */
export async function retire(node: ComponentNode | ComponentSetNode) {
  kept(`“${node.name}” isn't in Bisel any more. It's under “No longer in Bisel”, so what uses it still works`);
  await file.attic(node);
}

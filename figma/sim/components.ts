/*
 * Components: their properties, their variants and slots, and what an instance
 * of one may say. [properties]
 */
import { type Definition, type Kept, N, choice, componentAround, instanceAround, isAlias, kept, kidsOf, later, mainOf, nameOf, ownerOf, parseVariant, read, references, resolved, setTrouble, valueOf, variantOf, variantWith } from "./document.ts";
import { no } from "./errors.ts";
import type { Ways } from "./expose.ts";
import { behind } from "./expose.ts";
import { flowOf, settle, touch } from "./layout.ts";
import { detach, fill, insert, instanceOf, plainName, show, slotAround } from "./tree.ts";
import { check, checkString, copied, frozen, shapeNamed } from "./validate.ts";
import { wordsOf } from "./text.ts";

const TYPES = ["BOOLEAN", "TEXT", "INSTANCE_SWAP", "VARIANT", "SLOT"];
const alias = (id: string) => ({ type: "VARIABLE_ALIAS", id });

/** The set a component is a variant of. */
export const setOf = (component: N | null) => (component?.parent?.type === "COMPONENT_SET" ? component.parent : null);

/** Only a set, or a component that isn't in one, has properties. [notes: componentPropertyDefinitions throws on variant COMPONENT nodes] */
function owner(node: N, why: string) {
  if (setOf(node)) no(why);
  return node;
}

/** Two variants that are the same make a set nobody can read. It isn't refused when it's made. [notes: combineAsVariants()] */
function sound(set: N | null, said = "Component set has existing errors") {
  const trouble = set && setTrouble(set);
  if (trouble) {
    set.doc.note("variant-errors", `The set “${nameOf(set)}” is in error: ${trouble}`, set);
    no(said);
  }
}

/** The variant Figma puts down first: the one at the top left. [notes: defaultVariant is the top-left variant by position] */
export function defaultVariant(set: N): N {
  const list = [...set.kids];
  settle(set);
  const top = Math.min(...list.map((v) => v.y));
  const row = list.filter((v) => v.y < top + (list.find((k) => k.y === top)?.h ?? 0) || v.y === top);
  return row.sort((a, b) => a.x - b.x)[0]!;
}

/** Each axis of a set with its values, in the order they turn up. */
export function axes(set: N): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const kid of set.kids) for (const [key, value] of Object.entries(variantOf(kid))) if (!(out[key] ??= []).includes(value)) out[key]!.push(value);
  return out;
}

function definitionsOf(node: N) {
  const out: Record<string, unknown> = {};
  if (node.type === "COMPONENT_SET") {
    const first = variantOf(defaultVariant(node));
    for (const [key, variantOptions] of Object.entries(axes(node))) out[key] = { type: "VARIANT", defaultValue: first[key], variantOptions };
  }
  for (const d of node.definitions.values()) {
    if (d.type === "SLOT") {
      // A slot has no default, and its description is null until it's given one. [notes: A SLOT property has no defaultValue]
      out[d.key] = { type: d.type, description: d.description ?? null, preferredValues: d.preferred, ...(d.slot ? { slotSettings: d.slot } : {}) };
      continue;
    }
    out[d.key] = {
      type: d.type,
      defaultValue: d.follows ? (valueOf(node.doc, d.follows, node) ?? d.value) : d.value,
      ...(d.type === "INSTANCE_SWAP" ? { preferredValues: d.preferred } : {}),
      ...(d.follows ? { boundVariables: { defaultValue: alias(d.follows) } } : {}),
    };
  }
  return frozen(out);
}

const WANTS: Record<string, string> = { BOOLEAN: "BOOLEAN", TEXT: "STRING", INSTANCE_SWAP: "STRING", VARIANT: "STRING" };

/** A default, or an instance's value: plain, or a variable. */
function valueFor(node: N, type: string, value: unknown, what: string): { value: string | boolean; follows?: string } {
  if (isAlias(value)) {
    const variable = node.doc.variables.get(value.id);
    if (!variable) return no(`The variable with id "${value.id}" does not exist`);
    if (variable.type !== WANTS[type] && !(type === "TEXT" && variable.type === "FLOAT")) no(`variable of resolved type '${variable.type}' cannot be bound to a ${type} property`);
    const now = valueOf(node.doc, value.id, node);
    return { value: type === "BOOLEAN" ? Boolean(now) : String(now), follows: value.id };
  }
  if (type === "BOOLEAN" ? typeof value !== "boolean" : typeof value !== "string") no(`Property "${what}" failed validation: Expected ${type === "BOOLEAN" ? "boolean" : "string"}, received ${value === null ? "null" : typeof value}`);
  if (type === "INSTANCE_SWAP") {
    const chosen = node.doc.nodes.get(value as string);
    if (chosen?.type !== "COMPONENT") no(`Property type mismatch: an INSTANCE_SWAP property takes the id of a component, and "${String(value)}" isn't one`);
  }
  return { value: value as string | boolean };
}

const freeName = (node: N, name: string) => {
  const taken = new Set([...node.definitions.values()].map((d) => plainName(d.key)));
  let said = name;
  for (let n = 2; taken.has(said); n++) said = `${name}${n}`;
  return said;
};

function options(value: unknown, type: string) {
  if (value === undefined) return {};
  check("options", shapeNamed("ComponentPropertyOptions"), value);
  const said = value as { preferredValues?: Definition["preferred"]; description?: string; slotSettings?: Record<string, unknown> };
  if (said.preferredValues && type !== "INSTANCE_SWAP" && type !== "SLOT") no(`preferredValues is not supported for ${type} properties`);
  if ((said.description !== undefined || said.slotSettings) && type !== "SLOT") no(`${said.description !== undefined ? "description" : "slotSettings"} is only supported for SLOT properties`);
  return said;
}

const settings = (value: Record<string, unknown>) => ({ stretchChildOnInsert: false, displayEmptyByDefault: false, minChildren: null, maxChildren: null, allowPreferredValuesOnly: false, ...value });

function add(node: N, name: string, type: string, value: unknown, more?: unknown): string {
  checkString("propertyName", name);
  check("type", { is: "literal", values: TYPES }, type);
  if (type === "VARIANT") {
    if (node.type !== "COMPONENT_SET") no("Can only add variant property to a component set");
    checkString("defaultValue", value);
    // [notes: addComponentProperty() rejects an empty string default for VARIANT]
    if (!value) no("Component property default value cannot be empty");
    if (name in axes(node)) no(`Node already has a variant property with name ${name}`);
    for (const kid of node.kids) kid.set("name", { v: `${nameOf(kid)}, ${name}=${value}` });
    later();
    return name;
  }
  owner(node, "Can only set component property definitions on a product component");
  const said = options(more, type);
  const key = `${name}#${node.doc.nextId()}`;
  const definition: Definition = { key, type: type as Definition["type"], value: null, preferred: copied(said.preferredValues ?? []) };
  if (type === "SLOT") {
    definition.description = said.description ?? null;
    if (said.slotSettings) definition.slot = settings(said.slotSettings);
  } else {
    const { value: plain, follows } = valueFor(node, type, value, "defaultValue");
    definition.value = plain;
    definition.follows = follows;
    if (type === "INSTANCE_SWAP") node.doc.nodes.get(plain as string)?.users.add(node);
  }
  node.definitions.set(key, definition);
  return key;
}

/** Everything that uses a property, in the component or in every variant. */
function* using(node: N): Generator<N> {
  for (const kid of node.kids) {
    yield kid;
    if (kid.type !== "INSTANCE") yield* using(kid);
  }
}

function rekey(node: N, from: string, to: string | null) {
  for (const user of using(node)) {
    const refs = user.own.get("references")?.v as Record<string, string> | undefined;
    if (!refs || !Object.values(refs).includes(from)) continue;
    const next = Object.fromEntries(Object.entries(refs).flatMap(([field, key]) => (key !== from ? [[field, key]] : to ? [[field, to]] : [])));
    if (!to) {
      // What it showed stays, as its own.
      if (refs.characters === from) user.set("characters", { v: wordsOf(user) });
      if (refs.visible === from) user.set("visible", { v: read(user, "visible") });
      if (user.type === "SLOT") user.type = "FRAME";
    }
    user.set("references", { v: next });
  }
  const components = node.type === "COMPONENT_SET" ? node.kids : [node];
  for (const component of components) {
    for (const instance of component.instances) {
      const said = instance.chosen.get(from);
      if (!said) continue;
      instance.chosen.delete(from);
      if (to) instance.chosen.set(to, said);
    }
  }
  later();
  touch(node);
}

function edit(node: N, key: string, value: Record<string, unknown>): string {
  check(
    "newValue",
    {
      is: "object",
      fields: {
        name: { shape: { is: "string" }, optional: true },
        defaultValue: { shape: { is: "any" }, optional: true },
        preferredValues: { shape: { is: "array", of: shapeNamed("InstanceSwapPreferredValue") }, optional: true },
        description: { shape: { is: "string" }, optional: true },
        slotSettings: { shape: shapeNamed("SlotSettings"), optional: true },
      },
    },
    value,
  );
  const definition = node.definitions.get(key);
  if (!definition) {
    if (node.type !== "COMPONENT_SET" || !(key in axes(node))) no(key.includes("#") ? `Could not find a component property with name: '${key}'` : "Invalid variant property name");
    if (value.defaultValue !== undefined) no("Cannot change defaultValue of a variant property");
    const name = value.name as string | undefined;
    if (!name || name === key) return key;
    if (name in axes(node)) no(`Node already has a variant property with name ${name}`);
    for (const kid of node.kids) {
      const has = variantOf(kid);
      kid.set("name", { v: Object.entries(has).map(([k, v]) => `${k === key ? name : k}=${v}`).join(", ") });
    }
    later();
    return name;
  }
  if (value.defaultValue !== undefined) {
    if (definition.type === "SLOT") no("defaultValue is not supported for SLOT properties");
    const { value: plain, follows } = valueFor(node, definition.type, value.defaultValue, "defaultValue");
    definition.value = plain;
    definition.follows = follows;
    if (definition.type === "INSTANCE_SWAP") node.doc.nodes.get(plain as string)?.users.add(node);
    later();
    touch(node);
  }
  if (value.preferredValues) {
    if (definition.type !== "INSTANCE_SWAP" && definition.type !== "SLOT") no("preferredValues is only supported for INSTANCE_SWAP and SLOT properties");
    definition.preferred = copied(value.preferredValues as Definition["preferred"]);
  }
  if (value.description !== undefined) {
    if (definition.type !== "SLOT") no("description is only supported for SLOT properties");
    definition.description = value.description as string;
  }
  if (value.slotSettings) {
    if (definition.type !== "SLOT") no("slotSettings is only supported for SLOT properties");
    definition.slot = settings({ ...definition.slot, ...(value.slotSettings as object) });
  }
  if (typeof value.name === "string" && value.name !== plainName(key)) {
    const next = renamed(node, key, value.name);
    // A slot and its layer have one name between them. [notes: Renaming a slot layer renames its property]
    if (definition.type === "SLOT") for (const user of using(node)) if (references(user).slotContentId === next) user.set("name", { v: value.name });
    return next;
  }
  return key;
}

function renamed(node: N, key: string, name: string) {
  const definition = node.definitions.get(key)!;
  const next = `${name}${key.slice(key.lastIndexOf("#"))}`;
  definition.key = next;
  node.definitions = new Map([...node.definitions].map(([k, d]) => [k === key ? next : k, d]));
  rekey(node, key, next);
  return next;
}

/** Put together in a set, slots get new keys: the ones from before are no use. [notes: createSlot() on each variant, Slots made before combining] */
export function newSlotKeys(set: N) {
  for (const definition of [...set.definitions.values()]) {
    if (definition.type !== "SLOT") continue;
    const from = definition.key;
    const next = `${plainName(from)}#${set.doc.nextId()}`;
    definition.key = next;
    set.definitions = new Map([...set.definitions].map(([k, d]) => [k === from ? next : k, d]));
    rekey(set, from, next);
  }
}

/** Renaming a slot's layer renames its property. */
export function slotRenamed(slot: N, name: string) {
  const component = componentAround(slot);
  const key = (slot.own.get("references")?.v as Record<string, string> | undefined)?.slotContentId;
  if (component && key && ownerOf(component).definitions.has(key)) renamed(ownerOf(component), key, name);
}

const FIELDS: Record<string, string> = { visible: "BOOLEAN", characters: "TEXT", mainComponent: "INSTANCE_SWAP", slotContentId: "SLOT" };

/** Ties a layer to its component's properties. [properties: componentPropertyReferences] */
function refer(node: N, value: unknown) {
  if (node.source) no("Cannot set component property references on an instance sublayer");
  const component = componentAround(node);
  const said = value as Record<string, string> | null;
  check("componentPropertyReferences", { is: "union", of: [{ is: "null" }, { is: "record", of: { is: "string" } }] }, value);
  for (let at = node.parent; at && at !== component; at = at.parent) if (at.type === "SLOT") no("Cannot set component property references on slot sublayer");
  if (said?.slotContentId !== undefined) {
    if (node.type !== "FRAME" && node.type !== "SLOT") no("Slot property cannot be applied to a non-frame node");
    if (flowOf(node) === "GRID") no('Slot property cannot be applied to frame nodes with "GRID" layoutMode');
    if (!component || [...using(node)].some((n) => n.type === "SLOT")) no("Slot property cannot be applied to this frame node");
  }
  if (!component) return no("Can only set component property references on a component sublayer");
  const known = ownerOf(component).definitions;
  for (const [field, key] of Object.entries(said ?? {})) {
    const type = FIELDS[field];
    if (!type) no(`Property "componentPropertyReferences" failed validation: Unrecognized key(s) in object: '${field}'`);
    const definition = known.get(key);
    if (!definition) return no(`Could not find a component property with name: '${key}'`);
    if (definition.type !== type) no(`Property type mismatch: ${field} takes a ${type} property, and '${key}' is ${definition.type}`);
    if (field === "characters" && node.type !== "TEXT") no("Property type mismatch: characters can only be set on a text node");
    if (field === "mainComponent" && node.type !== "INSTANCE") no("Property type mismatch: mainComponent can only be set on an instance");
  }
  if (said?.characters && wordsOf(node) !== known.get(said.characters)!.value) {
    node.doc.note("property-default", `“${wordsOf(node)}” is tied to a property whose default is “${String(known.get(said.characters)!.value)}”, so that's what it shows`, node);
  }
  node.set("references", { v: { ...said } });
  if (said?.slotContentId) {
    node.type = "SLOT";
    node.set("name", { v: plainName(said.slotContentId) });
  } else if (node.type === "SLOT") node.type = "FRAME";
  if (said?.mainComponent) node.doc.nodes.get(String(known.get(said.mainComponent)!.value))?.users.add(ownerOf(component));
  later();
  touch(node);
}

/** What an instance shows for each property. */
function saidBy(instance: N) {
  const main = mainOf(instance);
  if (!main) return {};
  sound(setOf(main), "Component set for node has existing errors");
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(setOf(main) ? variantOf(main) : {})) {
    const { follows } = instance.chosen.get(key) ?? {};
    out[key] = { type: "VARIANT", value, boundVariables: follows ? { value: alias(follows) } : {} };
  }
  for (const d of ownerOf(main).definitions.values()) {
    if (d.type === "SLOT") {
      out[d.key] = { type: "SLOT", preferredValues: d.preferred };
      continue;
    }
    const said = choice(instance, d.key)!;
    out[d.key] = {
      type: d.type,
      value: resolved(instance, said),
      ...(d.type === "INSTANCE_SWAP" ? { preferredValues: d.preferred } : {}),
      boundVariables: said.follows ? { value: alias(said.follows) } : {},
    };
  }
  return out;
}

function setProperties(instance: N, values: Record<string, unknown>) {
  check("properties", { is: "record", of: { is: "any" } }, values);
  const main = mainOf(instance)!;
  const set = setOf(main);
  sound(set, "Component set for node has existing errors");
  const known = ownerOf(main).definitions;
  const now = set ? variantOf(main) : {};
  const wanted = { ...now };
  const next = new Map<string, Kept>();
  let switches = false;
  // Nothing changes unless all of it can. [pencil: variants/set-properties]
  for (const [key, value] of Object.entries(values)) {
    if (key in now) {
      const { value: plain, follows } = valueFor(instance, "VARIANT", value, key);
      wanted[key] = plain as string;
      switches = true;
      if (follows) next.set(key, { follows });
      else next.set(key, {});
      continue;
    }
    const definition = known.get(key);
    if (!definition) return no(`Could not find a component property with name: '${key}'`);
    if (definition.type === "SLOT") no("Slot component property values cannot be edited");
    if (definition.type === "INSTANCE_SWAP" && typeof value === "string" && instance.doc.nodes.get(value)?.type !== "COMPONENT") no(`Unable to apply component property: ${plainName(key)}`);
    const { value: plain, follows } = valueFor(instance, definition.type, value, key);
    next.set(key, follows ? { v: plain, follows } : { v: plain });
  }
  const chosen = switches ? variantWith(set!, wanted) : main;
  if (!chosen) return no("Unable to find a variant with those property values");
  if (chosen !== main) show(instance, chosen, true);
  const before = [...kidsOf(instance)];
  for (const [key, value] of next) {
    if (value.v === undefined && !value.follows) {
      // A plain value for a variant is the variant itself.
      instance.chosen.delete(key);
      continue;
    }
    instance.chosen.set(key, value);
    if (known.get(key)?.type === "INSTANCE_SWAP" && value.v) instance.doc.nodes.get(value.v as string)?.users.add(instance);
    if (known.get(key)?.type === "TEXT") forget(before, key, "characters");
    if (known.get(key)?.type === "BOOLEAN") forget(before, key, "visible");
  }
  later();
  touch(instance);
}

/** A property's new value takes the place of what was written on the layer. */
function forget(kids: N[], key: string, field: string) {
  for (const kid of kids) {
    if (references(kid)[field] === key) kid.own.delete(field);
    if (kid.type !== "INSTANCE") forget(kidsOf(kid), key, field);
  }
}

const exposed = (node: N): N[] => kidsOf(node).flatMap((kid) => [...(kid.type === "INSTANCE" && kept(kid, "exposed").v ? [kid] : []), ...(kid.type === "INSTANCE" && !kept(kid, "exposed").v ? [] : exposed(kid))]);

/** The fields someone would call changed, by the names a plugin knows them. */
const PUBLIC: Record<string, string> = { runs: "styledTextSegments", references: "componentPropertyReferences", gridRow: "gridRowAnchorIndex", gridColumn: "gridColumnAnchorIndex" };

function overridesOf(instance: N) {
  const out: { id: string; overriddenFields: string[] }[] = [];
  const walk = (node: N) => {
    const fields = [...node.own.keys()].filter((key) => !["exposed"].includes(key) && (node.source || node === instance)).map((key) => PUBLIC[key] ?? key);
    if (node.sized.w !== undefined) fields.push("width", "height");
    if (node !== instance && node.main) fields.push("mainComponent");
    if (node !== instance && node.chosen.size) fields.push("componentProperties");
    if (fields.length) out.push({ id: node.id, overriddenFields: fields.sort() });
    if (!node.filled) for (const kid of kidsOf(node)) walk(kid);
  };
  walk(instance);
  return out;
}

function reset(node: N) {
  for (const kid of kidsOf(node)) {
    if (kid.type === "SLOT" && kid.filled) continue;
    kid.own.clear();
    kid.chosen.clear();
    kid.modes.clear();
    if (kid.main && kid.source) kid.main = null;
    later();
    reset(kid);
  }
}

/** Makes a slot in a component, and the property that goes with it. [typings: ComponentNode.createSlot] */
function createSlot(component: N): N {
  const holder = ownerOf(component);
  const slot = new N(component.doc, "SLOT");
  slot.set("name", { v: freeName(holder, "Slot") });
  insert(component, component.kids.length, slot);
  const key = `${nameOf(slot)}#${component.doc.nextId()}`;
  holder.definitions.set(key, { key, type: "SLOT", value: null, preferred: [], description: null });
  slot.set("references", { v: { slotContentId: key } });
  later();
  return slot;
}

function limits(slot: N) {
  const instance = instanceAround(slot);
  const main = instance && mainOf(instance);
  const definition = main && ownerOf(main).definitions.get(references(slot).slotContentId ?? "");
  if (!definition?.slot) return [];
  const { minChildren, maxChildren, allowPreferredValuesOnly } = definition.slot as { minChildren: number | null; maxChildren: number | null; allowPreferredValuesOnly: boolean };
  const kids = kidsOf(slot);
  const keys = new Set(definition.preferred.map((p) => p.key));
  const liked = (kid: N) => {
    const from = kid.type === "INSTANCE" ? mainOf(kid) : null;
    return !!from && (keys.has(from.key) || keys.has(ownerOf(from).key));
  };
  return [
    ...(minChildren !== null && kids.length < minChildren ? ["BELOW_MIN"] : []),
    ...(maxChildren !== null && kids.length > maxChildren ? ["ABOVE_MAX"] : []),
    ...(allowPreferredValuesOnly && kids.some((kid) => !liked(kid)) ? ["HAS_NON_PREFERRED"] : []),
  ];
}

const isLive = (node: N) => node.doc.options.documentAccess !== "dynamic-page";
const component = (value: unknown, what: string) => {
  const node = behind<N>(value);
  if (!node) return no(`Expected node, got ${value === null ? "null" : typeof value}`);
  if (node.type !== "COMPONENT") no(`Cannot ${what} main component to node that is not a component`);
  return node;
};

export const components = (give: (node: N) => object): Ways<N> => ({
  componentPropertyDefinitions: {
    get: (node) => {
      owner(node, "Can only get component property definitions of a component set or non-variant component");
      sound(node.type === "COMPONENT_SET" ? node : null);
      return definitionsOf(node);
    },
  },
  addComponentProperty: { call: (node, name: string, type: string, value: unknown, more?: unknown) => add(node, name, type, value, more) },
  editComponentProperty: { call: (node, key: string, value: Record<string, unknown>) => edit(owner(node, "Can only set component property definitions on a product component"), key, value) },
  deleteComponentProperty: {
    call: (node, key: string) => {
      owner(node, "Can only set component property definitions on a product component");
      if (node.type === "COMPONENT_SET" && key in axes(node)) no("Invalid component property name");
      if (!node.definitions.has(key)) no(`Could not find a component property with name: '${key}'`);
      rekey(node, key, null);
      node.definitions.delete(key);
    },
  },
  componentPropertyReferences: {
    // An object on any layer of a component or an instance, and null on the rest. [pencil: components/property-references]
    get: (node) => (node.type === "COMPONENT" || componentAround(node) || instanceAround(node) ? frozen({ ...references(node) }) : null),
    set: (node, value: unknown) => refer(node, value),
  },
  variantProperties: {
    get: (node) => {
      const from = node.type === "INSTANCE" ? mainOf(node) : node;
      const set = setOf(from);
      if (!set) return null;
      sound(set, node.type === "INSTANCE" ? "Component set for node has existing errors" : "Component set has existing errors");
      return frozen(parseVariant(nameOf(from!)));
    },
  },
  variantGroupProperties: {
    get: (node) => {
      sound(node);
      return frozen(Object.fromEntries(Object.entries(axes(node)).map(([key, values]) => [key, { values }])));
    },
  },
  defaultVariant: { get: (node) => give(defaultVariant(node)) },
  createInstance: {
    call: (node) => {
      const instance = instanceOf(node);
      insert(node.doc.current, node.doc.current.kids.length, instance);
      return give(instance);
    },
  },
  createSlot: { call: (node) => give(createSlot(node)) },
  getInstancesAsync: { call: async (node) => shownBy(node).map(give) },
  instances: {
    get: (node) => {
      if (!isLive(node)) no("Cannot call with documentAccess: dynamic-page. Use node.getInstancesAsync instead.");
      return shownBy(node).map(give);
    },
  },
  mainComponent: {
    get: (node) => {
      if (!isLive(node)) no("Cannot call with documentAccess: dynamic-page. Use node.getMainComponentAsync instead.");
      const main = mainOf(node);
      return main && give(main);
    },
    set: (node, value: unknown) => choose(node, component(value, "change"), false),
  },
  getMainComponentAsync: {
    call: async (node) => {
      const main = mainOf(node);
      return main && give(main);
    },
  },
  swapComponent: { call: (node, value: unknown) => choose(node, component(value, "swap"), true) },
  setProperties: { call: (node, values: Record<string, unknown>) => setProperties(node, values) },
  componentProperties: { get: (node) => frozen(saidBy(node)) },
  detachInstance: { call: (node) => give(detach(node)) },
  exposedInstances: { get: (node) => exposed(node).map(give) },
  isExposedInstance: {
    get: (node) => Boolean(kept(node, "exposed").v),
    set: (node, value: boolean) => {
      check("isExposedInstance", { is: "boolean" }, value);
      if (node.source) no("Can only expose primary instances.");
      if (!componentAround(node)) no("Instance must be contained within a component or component set to be exposed.");
      const main = mainOf(node)!;
      if (value && !ownerOf(main).definitions.size && !setOf(main) && !exposed(node).length) no("Can only expose instances that have exposed nested instances");
      node.set("exposed", { v: value });
    },
  },
  scaleFactor: { get: () => 1 },
  overrides: { get: (node) => frozen(overridesOf(node)) },
  removeOverrides: {
    call: (node) => {
      reset(node);
      for (const key of ["fills", "strokes", "effects", "opacity", "blendMode"]) node.own.delete(key);
      touch(node);
    },
  },
  resetOverrides: {
    call: (node) => {
      reset(node);
      touch(node);
    },
  },
  resetSlot: {
    call: (node) => {
      if (!node.source) return;
      if (node.filled) {
        node.filled = false;
        for (const kid of node.kids) kid.removed = true;
        node.kids = [];
      }
      later();
      touch(node);
    },
  },
  limitViolations: { get: limits },
});

/** What an instance shows, when a property decides that. */
function choose(node: N, main: N, keep: boolean) {
  const key = references(node).mainComponent;
  const around = key ? instanceAround(node) : null;
  const inside = key ? componentAround(node) : null;
  if (key && around) return setProperties(around, { [key]: main.id });
  if (key && inside) {
    ownerOf(inside).definitions.get(key)!.value = main.id;
    main.users.add(ownerOf(inside));
    later();
    touch(node);
    return;
  }
  if (slotAround(node)) fill(slotAround(node)!);
  show(node, main, keep);
}

/** Every instance of a component, wherever it is: placed, or inside another. */
function shownBy(main: N): N[] {
  const out: N[] = [];
  const walk = (node: N) => {
    for (const kid of kidsOf(node)) {
      if (kid.type === "INSTANCE" && mainOf(kid) === main) out.push(kid);
      walk(kid);
    }
  };
  for (const page of main.doc.root.kids) walk(page);
  return out;
}

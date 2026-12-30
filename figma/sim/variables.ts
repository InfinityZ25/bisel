/*
 * Variables: collections with their modes, and values that may be one another.
 * [variables]
 */
import { type Collection, type Doc, MODES, type N, type Variable, type VariableType, isAlias, noData, valueOf } from "./document.ts";
import { no, notSimulated } from "./errors.ts";
import { type Ways, behind, expose } from "./expose.ts";
import { data, dynamic } from "./nodes.ts";
import { EFFECT_FIELDS, GUIDE_FIELDS } from "./paints.ts";
import { check, checkString, copied, frozen, shapeNamed } from "./validate.ts";

const legacy = (doc: Doc) => doc.options.documentAccess !== "dynamic-page";

/** The scopes each type may have. [notes: Assigning scopes that don't fit the variable's type throws] */
const SCOPES: Record<VariableType, string[]> = {
  COLOR: ["ALL_SCOPES", "ALL_FILLS", "FRAME_FILL", "SHAPE_FILL", "TEXT_FILL", "STROKE_COLOR", "EFFECT_COLOR"],
  FLOAT: ["ALL_SCOPES", "TEXT_CONTENT", "CORNER_RADIUS", "WIDTH_HEIGHT", "GAP", "STROKE_FLOAT", "EFFECT_FLOAT", "OPACITY", "COLOR_OPACITY", "FONT_WEIGHT", "FONT_SIZE", "LINE_HEIGHT", "LETTER_SPACING", "PARAGRAPH_SPACING", "PARAGRAPH_INDENT"],
  STRING: ["ALL_SCOPES", "TEXT_CONTENT", "FONT_FAMILY", "FONT_STYLE"],
  BOOLEAN: ["ALL_SCOPES"],
  EASING: [],
  TIMING: [],
};

/** What a new variable says in every mode, before it's told anything. [notes: A new variable has a value in every mode] */
const START: Record<VariableType, unknown> = {
  COLOR: { r: 1, g: 1, b: 1, a: 1 },
  FLOAT: 0,
  STRING: "String value",
  BOOLEAN: false,
  TIMING: 0,
  EASING: { type: "CUSTOM_CUBIC_BEZIER", easingFunctionCubicBezier: { x1: 0.5, y1: 0, x2: 0.5, y2: 1 } },
};

const TYPES = Object.keys(START);
const alias = (id: string) => ({ type: "VARIABLE_ALIAS", id });

interface Thing<T> {
  doc: Doc;
  it: T;
}

const objects = new WeakMap<Variable | Collection, object>();
const giveVariable = (doc: Doc, it: Variable) => {
  let made = objects.get(it);
  if (!made) objects.set(it, (made = expose<Thing<Variable> & { data: Variable["data"] }>({ self: { doc, it, data: it.data }, type: () => "Variable", called: () => "Variable", ways: VARIABLE, id: () => it.id, print: () => `[Variable ${it.id} “${it.name}”]` })));
  return made;
};
const giveCollection = (doc: Doc, it: Collection) => {
  let made = objects.get(it);
  if (!made) objects.set(it, (made = expose<Thing<Collection> & { data: Collection["data"] }>({ self: { doc, it, data: it.data }, type: () => "VariableCollection", called: () => "VariableCollection", ways: COLLECTION, id: () => it.id, print: () => `[VariableCollection ${it.id} “${it.name}”]` })));
  return made;
};

function checkName(doc: Doc, collection: Collection, name: unknown, self?: Variable) {
  checkString("name", name);
  if (!(name as string).trim()) no("name cannot be empty");
  // Dots and braces are how a variable is written inside another's name. [pencil: variables/variable]
  if (/[.{}]/.test(name as string)) no("invalid variable name");
  if (collection.variables.some((id) => doc.variables.get(id) !== self && doc.variables.get(id)!.name === name)) no("duplicate variable name");
}

/** Whether pointing here would lead back to where it started. */
function loops(doc: Doc, from: string, to: string, done = new Set<string>()): boolean {
  if (from === to) return true;
  if (done.has(to)) return false;
  done.add(to);
  const target = doc.variables.get(to);
  if (!target) return false;
  return Object.values(target.values).some((value) => {
    const next = isAlias(value) ? [value.id] : value && typeof value === "object" && "opacity" in value ? [(value as { color?: unknown }).color, value.opacity].filter(isAlias).map((a) => a.id) : [];
    return next.some((id) => loops(doc, from, id as string, done));
  });
}

function setValue(doc: Doc, variable: Variable, modeId: string, value: unknown) {
  const collection = doc.collections.get(variable.collection)!;
  // [notes: setValueForMode() throws for a mode outside the variable's collection]
  if (typeof modeId !== "string" || !/^\d+:\d+$/.test(modeId)) no(`Invalid mode id ${String(modeId)}`);
  if (!collection.modes.some((mode) => mode.modeId === modeId)) no(`mode with id ${modeId} not defined for variable`);
  const mismatch = () => no(`Mismatched variable resolved type for mode ${modeId}`);
  const typed = (id: string) => {
    const target = doc.variables.get(id);
    return target?.type ?? no(`aliased variable with ID ${id} does not exist`);
  };
  if (isAlias(value)) {
    // [notes: An alias to a variable of another type throws]
    if (typed(value.id) !== variable.type) mismatch();
    if (loops(doc, variable.id, value.id)) {
      // [notes: An alias that would close a loop is ignored without an error]
      doc.note("alias-loop", `“${variable.name}” can't point to “${doc.variables.get(value.id)!.name}”: that leads back to itself, so Figma ignores it`);
      return;
    }
  } else if (variable.type === "COLOR") {
    if (!value || typeof value !== "object") mismatch();
    const said = value as Record<string, unknown>;
    if ("opacity" in said && "color" in said) {
      // [typings: VariableComposedColor] [notes: A composed colour's opacity]
      if (isAlias(said.color) ? typed(said.color.id) !== "COLOR" : !(said.color && typeof said.color === "object")) no("COMPOSE_COLOR's first argument must be a color or color variable");
      if (isAlias(said.opacity) ? typed(said.opacity.id) !== "FLOAT" : typeof said.opacity !== "number") no("COMPOSE_COLOR's second argument must be an opacity value or float variable");
      if (!isAlias(said.color) && !isAlias(said.opacity)) no('Property "newValue" failed validation: a colour at an opacity needs a variable in one of the two');
      if (!isAlias(said.color)) said.color = { a: 1, ...(said.color as object) };
    } else {
      check("newValue", shapeNamed("a" in said ? "RGBA" : "RGB"), value);
      value = { ...said, a: said.a ?? 1 };
    }
  } else if (variable.type === "EASING") check("newValue", shapeNamed("MotionEasing"), value);
  else {
    const wants = { FLOAT: "number", TIMING: "number", STRING: "string", BOOLEAN: "boolean" }[variable.type];
    if (typeof value !== wants || Number.isNaN(value)) mismatch();
  }
  variable.values[modeId] = copied(value);
  doc.epoch++;
}

const VARIABLE: Ways<Thing<Variable> & { data: Variable["data"] }> = {
  ...data<Thing<Variable> & { data: Variable["data"] }>((self) => self.data),
  id: { get: ({ it }) => it.id },
  key: { get: ({ it }) => it.key },
  name: {
    get: ({ it }) => it.name,
    set: ({ doc, it }, value: string) => {
      checkName(doc, doc.collections.get(it.collection)!, value, it);
      it.name = value;
    },
  },
  description: {
    get: ({ it }) => it.description,
    set: ({ it }, value: string) => {
      checkString("description", value);
      it.description = value;
    },
  },
  hiddenFromPublishing: {
    get: ({ it }) => it.hidden,
    set: ({ it }, value: boolean) => {
      check("hiddenFromPublishing", { is: "boolean" }, value);
      it.hidden = value;
    },
  },
  remote: { get: () => false },
  getPublishStatusAsync: { call: async () => "UNPUBLISHED" },
  variableCollectionId: { get: ({ it }) => it.collection },
  resolvedType: { get: ({ it }) => it.type },
  valuesByMode: { get: ({ it }) => frozen(copied(it.values)) },
  setValueForMode: { call: ({ doc, it }, modeId: string, value: unknown) => setValue(doc, it, modeId, value) },
  resolveForConsumer: {
    call: ({ doc, it }, consumer: unknown) => {
      const node = behind<N>(consumer);
      if (!node) no("Expected node");
      return frozen({ value: valueOf(doc, it.id, node), resolvedType: it.type });
    },
  },
  scopes: {
    get: ({ it }) => frozen([...it.scopes]),
    set: ({ it }, value: string[]) => {
      check("scopes", { is: "array", of: shapeNamed("VariableScope") }, value);
      if (it.type === "EASING" || it.type === "TIMING") no("Cannot set scopes on this variable type");
      if (value.some((scope) => !SCOPES[it.type].includes(scope)) || (it.type === "BOOLEAN" && !value.length)) no("Invalid scope for this variable type");
      if (new Set(value).size < value.length) no("Duplicate scopes");
      if (value.includes("ALL_SCOPES") && value.length > 1) no("If ALL_SCOPES is set, other scopes cannot be set");
      if (value.includes("ALL_FILLS") && value.some((scope) => /^(FRAME|SHAPE|TEXT)_FILL$/.test(scope))) no("If ALL_FILLS is set, other fill scopes cannot be set");
      it.scopes = [...value];
    },
  },
  codeSyntax: { get: ({ it }) => frozen({ ...it.syntax }) },
  setVariableCodeSyntax: {
    call: ({ it }, platform: string, value: string) => {
      check("platform", shapeNamed("CodeSyntaxPlatform"), platform);
      checkString("value", value);
      it.syntax[platform] = value;
    },
  },
  removeVariableCodeSyntax: {
    call: ({ it }, platform: string) => {
      check("platform", shapeNamed("CodeSyntaxPlatform"), platform);
      delete it.syntax[platform];
    },
  },
  remove: {
    call: ({ doc, it }) => {
      it.removed = true;
      const collection = doc.collections.get(it.collection)!;
      collection.variables = collection.variables.filter((id) => id !== it.id);
    },
  },
};

const COLLECTION: Ways<Thing<Collection> & { data: Collection["data"] }> = {
  ...data<Thing<Collection> & { data: Collection["data"] }>((self) => self.data),
  id: { get: ({ it }) => it.id },
  key: { get: ({ it }) => it.key },
  name: {
    get: ({ it }) => it.name,
    set: ({ it }, value: string) => {
      checkString("name", value);
      it.name = value;
    },
  },
  hiddenFromPublishing: {
    get: ({ it }) => it.hidden,
    set: ({ it }, value: boolean) => {
      check("hiddenFromPublishing", { is: "boolean" }, value);
      it.hidden = value;
    },
  },
  remote: { get: () => false },
  isExtension: { get: () => false },
  getPublishStatusAsync: { call: async () => "UNPUBLISHED" },
  modes: { get: ({ it }) => frozen(copied(it.modes)) },
  defaultModeId: { get: ({ it }) => it.modes[0]!.modeId },
  variableIds: { get: ({ it }) => frozen([...it.variables]) },
  addMode: {
    call: ({ doc, it }, name: string) => {
      checkString("name", name);
      const most = MODES[doc.options.plan];
      // [typings: VariableCollection.addMode]
      if (it.modes.length >= most) no(`Limited to ${most} modes only`);
      const mode = { modeId: doc.nextMode(), name };
      const last = it.modes.at(-1)!.modeId;
      it.modes.push(mode);
      // It starts as the last one was. [notes: a new mode copies the last mode's values]
      for (const id of it.variables) {
        const { values } = doc.variables.get(id)!;
        values[mode.modeId] = copied(values[last]);
      }
      doc.epoch++;
      return mode.modeId;
    },
  },
  renameMode: {
    call: ({ it }, modeId: string, name: string) => {
      checkString("newName", name);
      const mode = it.modes.find((m) => m.modeId === modeId);
      if (!mode) return no("Could not find mode");
      mode.name = name;
    },
  },
  removeMode: {
    call: ({ doc, it }, modeId: string) => {
      if (!it.modes.some((m) => m.modeId === modeId)) no("Could not find mode");
      if (it.modes.length === 1) no("Cannot remove the last mode of a collection");
      it.modes = it.modes.filter((m) => m.modeId !== modeId);
      for (const id of it.variables) delete doc.variables.get(id)!.values[modeId];
      doc.epoch++;
    },
  },
  extend: {
    call: ({ doc }) => {
      if (doc.options.plan !== "enterprise") no("Cannot create extended collections outside of enterprise plan.");
      notSimulated("extended variable collections");
    },
  },
  remove: {
    call: ({ doc, it }) => {
      it.removed = true;
      for (const id of it.variables) doc.variables.get(id)!.removed = true;
    },
  },
};

const variableIn = (doc: Doc, value: unknown): Variable => {
  const id = value && typeof value === "object" ? (value as { id?: string }).id : undefined;
  return (id ? doc.variables.get(id) : undefined) ?? no(`Expected node, got ${value === null ? "null" : typeof value}`);
};

/** A copy of a paint, an effect or a guide with a variable in it. The one that was passed in stays as it was. */
function bound(thing: unknown, field: string, variable: Variable | null) {
  const made = copied(thing) as Record<string, unknown>;
  const all = { ...(made.boundVariables as object | undefined) } as Record<string, unknown>;
  if (variable) all[field] = alias(variable.id);
  else delete all[field];
  made.boundVariables = all;
  return made;
}

export const VARIABLES: Ways<Doc> = {
  createVariableCollection: {
    call: (doc, name: string) => {
      checkString("name", name);
      if (!name) no("name cannot be empty");
      const collection: Collection = { id: `VariableCollectionId:${doc.nextId()}`, key: doc.nextKey(), name, modes: [{ modeId: doc.nextMode(), name: "Mode 1" }], variables: [], hidden: false, removed: false, data: noData() };
      doc.collections.set(collection.id, collection);
      return giveCollection(doc, collection);
    },
  },
  createVariable: {
    call: (doc, name: string, where: unknown, type: VariableType) => {
      if (typeof where === "string" && !legacy(doc)) no("Cannot call createVariable with a collection id in incremental mode. Please pass the collection node instead.");
      const id = typeof where === "string" ? where : (where as { id?: string } | null)?.id;
      const collection = id ? doc.collections.get(id) : undefined;
      if (!collection || collection.removed) return no("variable collection not found");
      check("resolvedType", { is: "literal", values: TYPES }, type);
      checkName(doc, collection, name);
      // [help: Overview of variables, collections, and modes]
      if (collection.variables.length >= 5000) no("Cannot create more than 5000 variables in a collection");
      const variable: Variable = { id: `VariableID:${doc.nextId()}`, key: doc.nextKey(), name, description: "", type, collection: collection.id, values: Object.fromEntries(collection.modes.map((mode) => [mode.modeId, copied(START[type])])), scopes: ["ALL_SCOPES"], syntax: {}, hidden: false, removed: false, data: noData() };
      doc.variables.set(variable.id, variable);
      collection.variables.push(variable.id);
      return giveVariable(doc, variable);
    },
  },
  createVariableAlias: { call: (doc, variable: unknown) => alias(variableIn(doc, variable).id) },
  createVariableAliasByIdAsync: { call: async (doc, id: string) => alias((doc.variables.get(id) ?? no("Variable not found")).id) },
  // They're still found once they're gone. [notes: A removed variable can still be aliased]
  getVariableByIdAsync: { call: async (doc, id: string) => (doc.variables.has(id) ? giveVariable(doc, doc.variables.get(id)!) : null) },
  getVariableCollectionByIdAsync: { call: async (doc, id: string) => (doc.collections.has(id) ? giveCollection(doc, doc.collections.get(id)!) : null) },
  getLocalVariablesAsync: { call: async (doc, type?: VariableType) => locals(doc, type) },
  getLocalVariableCollectionsAsync: { call: async (doc) => collections(doc) },
  getVariableById: { call: (doc, id: string) => (legacy(doc) ? (doc.variables.has(id) ? giveVariable(doc, doc.variables.get(id)!) : null) : dynamic("figma.variables.getVariableByIdAsync")) },
  getVariableCollectionById: { call: (doc, id: string) => (legacy(doc) ? (doc.collections.has(id) ? giveCollection(doc, doc.collections.get(id)!) : null) : dynamic("figma.variables.getVariableCollectionByIdAsync")) },
  getLocalVariables: { call: (doc, type?: VariableType) => (legacy(doc) ? locals(doc, type) : dynamic("figma.variables.getLocalVariablesAsync")) },
  getLocalVariableCollections: { call: (doc) => (legacy(doc) ? collections(doc) : dynamic("figma.variables.getLocalVariableCollectionsAsync")) },
  setBoundVariableForPaint: {
    call: (doc, paint: { type?: string }, field: string, variable: unknown) => {
      check("paint", shapeNamed("Paint"), paint);
      // [guide: setBoundVariable for paint fields only works on SOLID paints]
      if (paint.type !== "SOLID") no("Can only bind variables to solid paints");
      check("field", { is: "literal", values: ["color"] }, field);
      const found = variable === null ? null : variableIn(doc, variable);
      if (found && found.type !== "COLOR") no("can only bind color variables to color");
      return bound(paint, field, found);
    },
  },
  setBoundVariableForEffect: {
    call: (doc, effect: { type?: string }, field: string, variable: unknown) => {
      const blur = /_BLUR$/.test(String(effect?.type));
      const said = blur && !("blurType" in effect) ? { ...effect, blurType: "NORMAL" } : effect;
      check("effect", shapeNamed("Effect"), said);
      if (!/_(SHADOW|BLUR)$/.test(String(effect.type))) no("Variables cannot be bound to this type of effect");
      check("field", { is: "literal", values: blur ? ["radius"] : Object.keys(EFFECT_FIELDS) }, field);
      const found = variable === null ? null : variableIn(doc, variable);
      if (found && found.type !== EFFECT_FIELDS[field]) no(`can only bind ${EFFECT_FIELDS[field]!.toLowerCase()} variables to ${field}`);
      const made = bound(said, field, found);
      if (!blur) {
        // It loses its spread on the way. [notes: setBoundVariableForEffect() returns the effect with spread: 0]
        if ((effect as { spread?: number }).spread && field !== "spread") doc.note("spread-lost", "setBoundVariableForEffect() gives the effect back with a spread of 0. Set the spread again before it's used");
        made.spread = 0;
      }
      return made;
    },
  },
  setBoundVariableForLayoutGrid: {
    call: (doc, grid: unknown, field: string, variable: unknown) => {
      check("layoutGrid", shapeNamed("LayoutGrid"), grid);
      check("field", { is: "literal", values: GUIDE_FIELDS }, field);
      const found = variable === null ? null : variableIn(doc, variable);
      if (found && found.type !== "FLOAT") no(`can only bind float variables to ${field}`);
      return bound(grid, field, found);
    },
  },
  extendLibraryCollectionByKeyAsync: {
    call: async (doc) => {
      if (doc.options.plan !== "enterprise") no("Cannot create extended collections outside of enterprise plan.");
      notSimulated("extended variable collections");
    },
  },
  importVariableByKeyAsync: { call: async (_, key: string) => no(`could not find variable with key "${key}"`) },
};

const locals = (doc: Doc, type?: VariableType) => {
  if (type !== undefined) check("type", { is: "literal", values: TYPES }, type);
  return [...doc.collections.values()].filter((c) => !c.removed).flatMap((c) => c.variables.map((id) => doc.variables.get(id)!)).filter((v) => !type || v.type === type).map((v) => giveVariable(doc, v));
};
const collections = (doc: Doc) => [...doc.collections.values()].filter((c) => !c.removed).map((c) => giveCollection(doc, c));

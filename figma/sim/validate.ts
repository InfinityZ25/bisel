/*
 * Checks a value against what the typings say it may be, and complains the way
 * Figma does: it uses Zod, and words the problems a little differently.
 * [notes: styles and paints] [pencil: figma-api/validation]
 */
import apiJson from "./schema/api.json" with { type: "json" };
import { no } from "./errors.ts";
import type { Api, Shape } from "./schema/generate.ts";

export const api = apiJson as unknown as Api;

interface Problem {
  text: string;
  at: string;
}

const NAMED = new Map(Object.entries(api.shapes));

/** Numbers that have ends, wherever they are. By the name of the field. */
const BETWEEN: Record<string, [min: number, max: number]> = {
  // Colours, and the opacity of a paint, go from 0 to 1. [guide: Colors are 0–1 range] [typings: SolidPaint.opacity]
  r: [0, 1],
  g: [0, 1],
  a: [0, 1],
  opacity: [0, 1],
  position: [0, 1],
  lightIntensity: [0, 1],
  refraction: [0, 1],
  dispersion: [0, 1],
  // "Must be >= 0." [typings: DropShadowEffect.radius, BlurEffectBase.radius]
  radius: [0, Infinity],
  startRadius: [0, Infinity],
};

/** A blue is b, and so is a lightness in other spaces: only a colour with a red has a blue. */
const isColour = (value: object) => "r" in value && "g" in value;

const kindOf = (value: unknown) => {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  if (typeof value === "number" && !Number.isFinite(value)) return String(value);
  return typeof value;
};

const join = (at: string, key: string | number) => (typeof key === "number" ? `${at}[${key}]` : at ? `${at}.${key}` : key);

function unwrap(shape: Shape): Shape {
  while (shape.is === "ref") shape = NAMED.get(shape.name) ?? { is: "any" };
  return shape;
}

function problems(shape: Shape, value: unknown, at = ""): Problem[] {
  shape = unwrap(shape);
  const wrong = (text: string): Problem[] => [{ text, at }];
  const expected = (what: string) => wrong(value === undefined ? "Required value missing" : `Expected ${what}, received ${kindOf(value)}`);
  switch (shape.is) {
    case "any":
      return [];
    case "string":
    case "boolean":
    case "function":
      return typeof value === shape.is ? [] : expected(shape.is);
    case "number":
      if (typeof value !== "number" || Number.isNaN(value)) return expected("number");
      // A layout grid may have as many columns as fit. [typings: RowsColsLayoutGrid.count]
      if (!Number.isFinite(value) && !at.endsWith("count")) return expected("number");
      return [];
    case "null":
      return value === null ? [] : expected("null");
    case "undefined":
      return value === undefined ? [] : expected("undefined");
    case "bytes":
      return value instanceof Uint8Array ? [] : expected("Uint8Array");
    case "literal":
      if (shape.values.includes(value as string)) return [];
      if (value === undefined) return wrong("Required value missing");
      return wrong(`Invalid option: expected one of ${shape.values.map((v) => JSON.stringify(v)).join("|")}`);
    case "handle":
      return value !== null && typeof value === "object" ? [] : wrong(`Expected node, got ${kindOf(value)}`);
    case "array": {
      if (!Array.isArray(value)) return expected("array");
      const of = shape.of;
      return value.flatMap((item, i) => problems(of, item, join(at, i)));
    }
    case "tuple": {
      if (!Array.isArray(value)) return expected("array");
      if (value.length !== shape.of.length) {
        return wrong(`Too ${value.length > shape.of.length ? "big" : "small"}: expected array to have exactly ${shape.of.length} items`);
      }
      return shape.of.flatMap((of, i) => problems(of, value[i], join(at, i)));
    }
    case "record": {
      if (kindOf(value) !== "object") return expected("object");
      const of = shape.of;
      return Object.entries(value as object).flatMap(([key, item]) => problems(of, item, join(at, key)));
    }
    case "object": {
      if (kindOf(value) !== "object") return expected("object");
      const object = value as Record<string, unknown>;
      const found: Problem[] = [];
      for (const [key, field] of Object.entries(shape.fields)) {
        if (object[key] === undefined && field.optional) continue;
        found.push(...problems(field.shape, object[key], join(at, key)));
      }
      const extra = Object.keys(object).filter((key) => !(key in (shape as { fields: object }).fields) && object[key] !== undefined);
      // "Unrecognized key(s) in object: 'a' at [0].color" [guide: Paint color must not include a]
      if (extra.length) found.push({ text: `Unrecognized key(s) in object: ${extra.map((key) => `'${key}'`).join(", ")}`, at });
      if (!found.length) found.push(...ranges(object, at));
      return found;
    }
    case "union": {
      const options = shape.of.map(unwrap);
      const tried = options.map((option) => problems(option, value, at));
      if (tried.some((list) => !list.length)) return [];
      // Shapes that say which they are, by a type or a unit, are told apart by that, so the problem named is the one there is.
      if (value !== null && typeof value === "object") {
        const chosen = options
          .map((option, i) => ({ option, list: tried[i]! }))
          .filter(({ option }) => option.is === "object" && tells(option.fields, value as Record<string, unknown>));
        if (chosen.length) return chosen.sort((a, b) => a.list.length - b.list.length)[0]!.list;
        const kinds = options.flatMap((option) => (option.is === "object" ? kindsOf(option.fields) : []));
        const key = kinds[0]?.key;
        if (key) return [{ text: `Invalid option: expected one of ${kinds.map((k) => JSON.stringify(k.value)).join("|")}`, at: join(at, key) }];
        const same = options.findIndex((option) => option.is === "object" || option.is === "array");
        if (same >= 0) return tried[same]!;
      }
      const simple = options.filter((option) => option.is !== "object").length;
      if (simple === options.length || value === undefined) {
        if (value === undefined) return wrong("Required value missing");
        return wrong(`Expected ${options.map((option) => (option.is === "literal" ? option.values.map((v) => JSON.stringify(v)).join("|") : option.is)).join(" | ")}, received ${kindOf(value)}`);
      }
      const all = tried.flat().map((p) => `  ${p.text}${p.at ? ` at ${p.at}` : ""}`);
      return wrong(`Expected one of the following, but none matched:\n${[...new Set(all)].join("\n")}`);
    }
    default:
      return [];
  }
}

const KEYS = ["type", "pattern", "unit", "space", "blurType", "noiseType", "mediaAction"];

/** The fields that say which of several shapes something is. */
function kindsOf(fields: Record<string, { shape: Shape }>) {
  return KEYS.flatMap((key) => {
    const field = fields[key] && unwrap(fields[key].shape);
    return field?.is === "literal" ? field.values.map((value) => ({ key, value })) : [];
  });
}

function tells(fields: Record<string, { shape: Shape }>, value: Record<string, unknown>) {
  const keys = KEYS.filter((key) => fields[key] && unwrap(fields[key].shape).is === "literal");
  return keys.length > 0 && keys.every((key) => (unwrap(fields[key]!.shape) as { values: unknown[] }).values.includes(value[key]));
}

function ranges(object: Record<string, unknown>, at: string): Problem[] {
  const found: Problem[] = [];
  for (const [key, value] of Object.entries(object)) {
    const between = key === "b" && isColour(object) ? BETWEEN.r : BETWEEN[key];
    if (!between || typeof value !== "number") continue;
    if (value < between[0]) found.push({ text: `Too small: expected number to be >=${between[0]}`, at: join(at, key) });
    else if (value > between[1]) found.push({ text: `Too big: expected number to be <=${between[1]}`, at: join(at, key) });
  }
  return found;
}

/** Refuses, in Figma's words, a value that isn't what it should be. */
export function check(property: string, shape: Shape, value: unknown) {
  const found = problems(shape, value);
  if (!found.length) return;
  const text = found.map(({ text, at }) => (at ? `${text} at ${at}` : text)).join("; ");
  no(`Property "${property}" failed validation: ${text}`);
}

export const shapeNamed = (name: string): Shape => ({ is: "ref", name });

/** For a number on its own, with its ends. */
export function checkNumber(property: string, value: unknown, min = -Infinity, max = Infinity) {
  check(property, { is: "number" }, value);
  const wrong = (text: string) => no(`Property "${property}" failed validation: ${text}`);
  if ((value as number) < min) wrong(`Too small: expected number to be >=${min}`);
  if ((value as number) > max) wrong(`Too big: expected number to be <=${max}`);
}

export const checkString = (property: string, value: unknown) => check(property, { is: "string" }, value);

/** A copy nobody can change, which is what every array and object of Figma's is. [editing] */
export function frozen<T>(value: T): T {
  if (Array.isArray(value)) return Object.freeze(value.map(frozen)) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.freeze(Object.fromEntries(Object.entries(value).map(([k, v]) => [k, frozen(v)]))) as T;
  }
  return value;
}

/** A plain copy, to keep. Nothing the caller still holds can change it afterwards. */
export function copied<T>(value: T): T {
  if (Array.isArray(value)) return value.map(copied) as T;
  if (value && typeof value === "object" && [Object.prototype, null].includes(Object.getPrototypeOf(value))) {
    return Object.fromEntries(Object.entries(value).filter(([, v]) => v !== undefined).map(([k, v]) => [k, copied(v)])) as T;
  }
  return value;
}

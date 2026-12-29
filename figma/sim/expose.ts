/*
 * What a plugin is handed: an object that has exactly the members the typings
 * give it. What isn't in them doesn't exist, and what is and we haven't made
 * says so.
 */
import { inspect } from "node:util";
import { notSimulated, Refusal } from "./errors.ts";
import type { Member } from "./schema/generate.ts";
import { api } from "./validate.ts";

export interface Way<T> {
  get?: (self: T) => unknown;
  set?: (self: T, value: never) => void;
  call?: (self: T, ...args: never[]) => unknown;
}
export type Ways<T> = Record<string, Way<T>>;

/** Asked for by the language and by tools, never by a plugin on purpose. */
const QUIET = new Set(["then", "toJSON", "constructor", "asymmetricMatch", "nodeType", "$$typeof", "tagName", "hasAttribute", "@@__IMMUTABLE_ITERABLE__@@", "@@__IMMUTABLE_RECORD__@@", "valueOf", "toLocaleString", "inspect"]);

/** Adds where it was to what was refused: "in set_fills: …". [errors] */
export function said<R>(where: string, run: () => R): R {
  try {
    const out = run();
    if (out instanceof Promise) {
      return out.catch((error: unknown) => {
        throw named(where, error);
      }) as R;
    }
    return out;
  } catch (error) {
    throw named(where, error);
  }
}

function named(where: string, error: unknown) {
  if (!(error instanceof Refusal)) return error;
  const full = new Error(`in ${where}: ${error.message}`, { cause: error });
  Error.captureStackTrace(full, said);
  return full;
}

interface Exposed<T> {
  /** The interface it is in the typings, which may change: a frame that's made a component. */
  type: () => string;
  /** What errors call it: "RECTANGLE node". */
  called: () => string;
  self: T;
  ways: Ways<T>;
  /** Throws when it's gone, for everything but these. */
  alive?: (self: T, member: string) => void;
  /** What someone who prints it sees. */
  print: () => string;
  id?: () => string;
}

const inner = new WeakMap<object, unknown>();

/** The simulator's own object behind one a plugin holds. Undefined when it isn't one of ours. */
export const behind = <T>(value: unknown): T | undefined => (value && typeof value === "object" ? (inner.get(value) as T | undefined) : undefined);

export function expose<T>({ type, called, self, ways, alive, print, id }: Exposed<T>): object {
  const calls = new Map<string, unknown>();
  const memberOf = (key: string): Member | undefined => {
    const members = api.members[type()]!;
    return Object.hasOwn(members, key) ? members[key] : undefined;
  };
  // Node prints what's behind a proxy, so that's told how to say what it is.
  const base = Object.defineProperty({}, inspect.custom, { value: print, configurable: true, enumerable: false });
  const proxy: object = new Proxy(base, {
    get(_, key) {
      if (typeof key === "symbol") return key === inspect.custom ? print : undefined;
      const member = memberOf(key);
      if (!member) {
        if (QUIET.has(key)) return undefined;
        if (key === "toString") return print;
        if (key === "hasOwnProperty") return (name: string) => name === "id";
        // [guide: "no such property" errors]
        const from = called();
        throw new TypeError(from.startsWith("figma") ? `${from}.${key}: no such property '${key}' on ${from === "figma" ? "the figma global object" : from}` : `node.${key}: no such property '${key}' on ${from}`);
      }
      const way = ways[key];
      if (!way) notSimulated(`${type()}.${key}`);
      if (way.call) {
        let call = calls.get(key);
        if (!call) {
          call = (...args: never[]) =>
            said(key, () => {
              alive?.(self, key);
              return way.call!(self, ...args);
            });
          calls.set(key, call);
        }
        return call;
      }
      return said(`get_${key}`, () => {
        alive?.(self, key);
        return way.get!(self);
      });
    },
    set(_, key, value) {
      const member = typeof key === "string" ? memberOf(key) : undefined;
      // [guide: Setting a non-existent property throws "object is not extensible"]
      if (!member) throw new TypeError(`Cannot add property ${String(key)}, object is not extensible`);
      const way = ways[key as string];
      if (member.readonly || member.kind === "method") throw new TypeError(`no setter for property '${String(key)}' on ${called()}`);
      if (!way?.set) notSimulated(`setting ${type()}.${String(key)}`);
      said(`set_${String(key)}`, () => {
        alive?.(self, key as string);
        way.set!(self, value as never);
      });
      return true;
    },
    has: (_, key) => typeof key === "string" && !!memberOf(key),
    // Only its id is its own: everything else is asked for. [notes: SceneNode proxies strip silently to { id }]
    ownKeys: () => (id ? ["id"] : []),
    getOwnPropertyDescriptor: (_, key) => (key === "id" && id ? { value: id(), enumerable: true, configurable: true, writable: false } : undefined),
    deleteProperty: (_, key) => {
      throw new TypeError(`Cannot delete property '${String(key)}'`);
    },
    defineProperty: (_, key) => {
      throw new TypeError(`Cannot define property ${String(key)}, object is not extensible`);
    },
  });
  inner.set(proxy, self);
  return proxy;
}

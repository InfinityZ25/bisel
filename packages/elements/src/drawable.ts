/*
 * Data for a component in which there may be elements of the page's where React
 * has something to draw: an icon in a list of items, what a function returns
 * for a cell. The page is never handed what was made of it: events give back
 * its own items.
 */
import { h } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

import { boxes, copyOf } from "./children.js";

/** Where each such element is wanted, in the order it was asked for. */
const wanted = new WeakMap<Node, Element[]>();

/** An element that's there already, in the place where it's drawn. */
function Given({ node }: { node: Node }, ctx: object) {
  const ref = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const box = ref.current!;
    boxes.set(box, { ctx });
    // A component may show it here and there: in the bar and in the sheet. The latest has it, the others a copy, and it goes back when that one goes.
    if (!wanted.has(node)) wanted.set(node, []);
    const all = wanted.get(node)!;
    all.at(-1)?.replaceChildren(copyOf(node));
    all.push(box);
    box.replaceChildren(node);
    return () => {
      all.splice(all.indexOf(box), 1);
      if (node.parentNode === box) all.at(-1)?.replaceChildren(node);
    };
  }, [node]);
  return h("bisel-slot", { ref });
}

/** What was made of each thing, so that the same data is the same again and nothing's drawn twice. */
const made = new WeakMap<object, unknown>();
const origins = new WeakMap<object, unknown>();
/** Rows in groups in columns are four deep. Past this it's something that isn't for us, and may go round in circles. */
const DEEPEST = 7;

type Bag = Record<string, unknown>;
/** Not a date, a map or something of a library's own, and not what Preact draws. */
const isPlain = (value: object): value is Bag => Object.getPrototypeOf(value) === Object.prototype && value.constructor !== undefined && !("type" in value && "props" in value);

/** The same data with something to draw in place of each element in it, or the very same when there's none. */
export function drawable(value: unknown, depth = 0): unknown {
  if (typeof value === "function") {
    if (!made.has(value)) made.set(value, (...args: unknown[]) => drawable(value(...args.map(own))));
    return made.get(value);
  }
  if (typeof value !== "object" || value === null) return value;
  if (made.has(value)) return made.get(value);
  if (value instanceof Node) {
    const drawn = h(Given, { node: value });
    made.set(value, drawn);
    return drawn;
  }
  if (depth > DEEPEST) return value;
  let out: object = value;
  if (Array.isArray(value)) {
    const each = value.map((item) => drawable(item, depth + 1));
    if (each.some((item, index) => item !== value[index])) out = each;
  } else if (isPlain(value)) {
    for (const key in value) {
      const item = /^on[A-Z]/.test(key) ? value[key] : drawable(value[key], depth + 1);
      if (item !== value[key]) out = { ...out, [key]: item };
    }
  }
  made.set(value, out);
  if (out !== value) origins.set(out, value);
  return out;
}

/** What the page gave, for what was made of it. */
export function own(value: unknown): unknown {
  if (typeof value !== "object" || value === null) return value;
  if (origins.has(value)) return origins.get(value);
  if (!Array.isArray(value)) return value;
  const each = value.map(own);
  return each.some((item, index) => item !== value[index]) ? each : value;
}

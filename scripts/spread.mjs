/*
 * Writes out a selector that ends in a list. For `.a :is(.b, .c)` a browser has
 * to look at every element of the page, for `.a .b, .a .c` only at those of the
 * two classes. In the sources it's a list, because that reads better.
 */
import { transform } from "lightningcss";

import { last, named, written } from "./broad.mjs";

/** How much a selector weighs: ids, classes, tags. */
function weight(selector) {
  const sum = [0, 0, 0];
  const add = (other) => other.forEach((much, at) => (sum[at] += much));
  for (const part of selector) {
    if (part.type === "id") sum[0]++;
    else if (part.type === "class" || part.type === "attribute") sum[1]++;
    else if (part.type === "type" || part.type === "pseudo-element") sum[2]++;
    else if (part.type === "pseudo-class" && part.kind !== "where") {
      if (part.selectors && part.kind !== "nth-child" && part.kind !== "nth-last-child") add(part.selectors.map(weight).sort((one, other) => other[0] - one[0] || other[1] - one[1] || other[2] - one[2])[0]);
      else sum[1]++;
    }
  }
  return sum;
}

const not = (part) => ({ type: "pseudo-class", kind: "not", selectors: [[part]] });
/** In a list, all weigh as much as the heaviest. On its own one would weigh less, and another rule could win: what it lacks is made up by not being something nothing is. */
function padded(selector, heaviest) {
  const lacks = heaviest.map((much, at) => much - weight(selector)[at]);
  if (lacks[0] || lacks.some((much) => much < 0)) throw new Error(`This weighs so differently from the rest of its list that it has to be written out by hand: ${written(selector)}`);
  return [...selector, ...Array(lacks[1]).fill(not({ type: "class", name: "_" })), ...Array(lacks[2]).fill(not({ type: "type", name: "_" }))];
}

function spread(selector) {
  const end = last(selector);
  if (named(end)) return [selector];
  const at = selector.length - end.length + end.findIndex((part) => part.type === "pseudo-class" && ["is", "where"].includes(part.kind) && part.selectors?.length > 1);
  const list = selector[at];
  if (at < selector.length - end.length) return [selector];
  const heaviest = weight([list]);
  return list.selectors.flatMap((each) => spread(selector.with(at, { ...list, selectors: [list.kind === "is" ? padded(each, heaviest) : each] })));
}

export const spreadOut = (css) => transform({ filename: "styles.css", code: Buffer.from(css), visitor: { Selector: spread } }).code.toString();

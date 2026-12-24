/*
 * The selectors a browser has to try on every element of a page: the ones whose
 * last part names no class, id, attribute or tag. It keeps the others in drawers
 * by those names, and only opens the ones an element has.
 */
import { transform } from "lightningcss";

const NAMED = new Set(["class", "id", "attribute", "type"]);
/** Whether one compound, a list of parts, can go in a drawer. A list inside :is() can't, unless it's of one. */
export function named(parts) {
  return parts.some((part) => {
    if (NAMED.has(part.type)) return true;
    if (part.type !== "pseudo-class" || !["is", "where"].includes(part.kind) || part.selectors?.length !== 1) return false;
    return named(last(part.selectors[0]));
  });
}
export const last = (selector) => selector.slice(selector.findLastIndex((part) => part.type === "combinator" && part.value !== "pseudo-element") + 1);

export const written = (selector) =>
  selector.map((part) => {
    if (part.type === "combinator") return { descendant: " ", child: " > ", "next-sibling": " + ", "later-sibling": " ~ " }[part.value] ?? "";
    if (part.type === "class") return `.${part.name}`;
    if (part.type === "id") return `#${part.name}`;
    if (part.type === "type") return part.name;
    if (part.type === "universal") return "*";
    if (part.type === "attribute") return `[${part.name}${part.operation ? `="${part.operation.value}"` : ""}]`;
    const inside = part.selectors ? `(${part.selectors.map(written).join(", ")})` : "";
    return `${part.type === "pseudo-element" ? "::" : ":"}${part.kind === "custom" ? part.name : part.kind}${inside}`;
  }).join("");

export function broad(css) {
  const found = new Set();
  transform({
    filename: "styles.css",
    code: Buffer.from(css),
    visitor: { Selector: (selector) => void (named(last(selector)) || found.add(written(selector))) },
  });
  return [...found];
}

/**
 * What a panel, a table or a dialog has on while it opens, goes or is worked
 * from the keyboard. As it changes, the browser looks at everything inside for
 * what the rules under that attribute end in, whoever's they are.
 */
const SHARED = new Set(["data-instant", "data-leaving", "open"]);
const some = (parts, test) => parts.some((part) => test(part) || part.selectors?.some((inside) => some(inside, test)));
/** The rules under one of those that end in a tag or an attribute, which half a page has, and not in a class. */
export function careless(css) {
  const found = new Set();
  transform({
    filename: "styles.css",
    code: Buffer.from(css),
    visitor: {
      Selector: (selector) => {
        const subject = last(selector);
        const above = selector.slice(0, selector.length - subject.length);
        if (some(above, (part) => part.type === "attribute" && SHARED.has(part.name)) && !some(subject, (part) => part.type === "class" || part.type === "id")) found.add(written(selector));
      },
    },
  });
  return [...found];
}

if (import.meta.main) {
  const { readFileSync } = await import("node:fs");
  console.log(broad(readFileSync(process.argv[2] ?? "dist/styles.css", "utf8")).join("\n"));
}

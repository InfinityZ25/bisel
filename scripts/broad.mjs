/*
 * The selectors a browser has to try on every element of a page: the ones whose
 * last part names no class, id, attribute or tag. It keeps the others in drawers
 * by those names, and only opens the ones an element has.
 */
import { transform } from "lightningcss";

const NAMED = new Set(["class", "id", "attribute", "type"]);
/** Whether one compound, a list of parts, can go in a drawer. A list inside :is() can't, unless it's of one. */
function named(parts) {
  return parts.some((part) => {
    if (NAMED.has(part.type)) return true;
    if (part.type !== "pseudo-class" || !["is", "where"].includes(part.kind) || part.selectors?.length !== 1) return false;
    return named(last(part.selectors[0]));
  });
}
const last = (selector) => selector.slice(selector.findLastIndex((part) => part.type === "combinator" && part.value !== "pseudo-element") + 1);

const written = (selector) =>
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

if (import.meta.main) {
  const { readFileSync } = await import("node:fs");
  console.log(broad(readFileSync(process.argv[2] ?? "dist/styles.css", "utf8")).join("\n"));
}

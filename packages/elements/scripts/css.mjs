/*
 * Bisel's own stylesheets, for a page made of elements. There's an element
 * between one component and the next now, or two, and none of them has a box.
 * What a selector can't see past gets another beside it that does: `.a > svg`
 * also finds the svg that's in a slot, and :first-child also asks about the
 * element round what's drawn. What the elements themselves need is in
 * src/elements.css, and goes in with styles.css.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { Features, transform } from "lightningcss";

const root = resolve(import.meta.dirname, "..");
const from = resolve(root, "../../dist");

/* A selector as lightningcss has it: `.bar > svg:first-child` is a class, a combinator, a type and a pseudo-class. */
const child = { type: "combinator", value: "child" };
const any = { type: "universal" };
const slot = { type: "type", name: "bisel-slot" };
const drawn = { type: "attribute", name: "data-bisel" };
/** In :where() it weighs nothing, so what's added is as strong as what it's added to. */
const where = (...selectors) => ({ type: "pseudo-class", kind: "where", selectors });

/**
 * What may be between a component and what's right in it: a slot when that's
 * the page's, or an element when another draws it. Or one of those in a slot: an
 * element of the page's, or a thing to draw that came with some data.
 */
const BETWEEN = [[where([slot], [drawn])], [where([slot]), child, where([slot], [drawn])]];

/** Asks where something is among its neighbours. */
const PLACES = new Set(["first-child", "last-child", "nth-child", "nth-last-child", "only-child"]);
const asksPlace = (part) => part.type === "pseudo-class" && (PLACES.has(part.kind) || (part.kind === "not" && part.selectors.every((one) => one.length === 1 && PLACES.has(one[0].kind))));
/** Not the only thing drawn in an element, where everything is the first and the last. */
const notAlone = { type: "pseudo-class", kind: "not", selectors: [[where([drawn, child, any])]] };
/** What's drawn inside one svg, or by one component, never has an element in between. */
const INNER = new Set(["path", "stop", "i", "b", "canvas"]);
/** Classes at the root of a component that goes right inside another, which looks for it as its child. */
const ROOTS = new Set(["bisel-scene-layer", "bisel-lit", "bisel-wheel"]);

/** A selector in pieces: what's asked of one element, how it goes on to the next, what's asked of that. */
function piecesOf(selector) {
  const pieces = [[]];
  for (const part of selector) {
    if (part.type === "combinator") pieces.push(part, []);
    else pieces.at(-1).push(part);
  }
  return pieces;
}

/** The same selector and those it needs beside it, or nothing when it's fine by itself. */
export function past(selector) {
  if (selector.some((part) => part.type === "nesting")) return undefined;
  // In :where() or :is(), as Tailwind writes the lines between things.
  const [only] = selector;
  if (selector.length === 1 && (only.kind === "where" || only.kind === "is") && only.selectors?.some((one) => one.some((part) => part.type === "combinator"))) {
    return [{ ...only, selectors: only.selectors.flatMap((one) => past(one) ?? [one]) }];
  }
  const pieces = piecesOf(selector);
  if (pieces.some((piece) => Array.isArray(piece) && piece.some((part) => part.type === "type" && INNER.has(part.name)))) return undefined;
  const isChild = (index) => index >= 2 && pieces[index - 1].value === "child";
  const upTo = (index) => pieces.slice(0, index).flat();
  const from = (index) => pieces.slice(index).flat();

  // The first child of a group is what's drawn in the first element of it.
  const place = pieces.findIndex((piece) => Array.isArray(piece) && piece.some(asksPlace));
  if (place >= 0) {
    const asked = pieces[place].filter(asksPlace);
    const rest = pieces[place].filter((part) => !asked.includes(part));
    const isLast = (part) => part.type === "pseudo-element";
    // Counted among the buttons only, it's the last of them. Of elements that's the last of all.
    const round = asked.map((part) => (part.kind === "nth-last-child" && part.of ? { type: "pseudo-class", kind: "last-child" } : part));
    const itself = [...pieces[place].filter((part) => !isLast(part)), notAlone, ...pieces[place].filter(isLast), ...from(place + 1)];
    const inOne = [...round, child, ...(rest.length ? rest : [any]), ...from(place + 1)];
    const before = upTo(place);
    const all = [[...before, ...itself], [...before, where([drawn]), ...inOne]];
    if (isChild(place)) all.push([...before, where([slot]), child, ...itself], [...before, where([slot]), child, where([drawn]), ...inOne]);
    return all;
  }

  const last = pieces.length - 1;
  const other = pieces.findIndex((piece, index) => isChild(index) && (piece.some((part) => part.type === "class" && ROOTS.has(part.name)) || (index === last && ["type", "universal"].includes(piece[0]?.type))));
  return other < 0 ? undefined : [selector, ...BETWEEN.map((between) => [...upTo(other), ...between, child, ...from(other)])];
}

const targets = { chrome: 125 << 16, safari: 18 << 16, ios_saf: 18 << 16, firefox: 129 << 16 };
export const seesPast = (css) => transform({ filename: "a.css", code: Buffer.from(css), minify: true, visitor: { Selector: past } }).code.toString();
/** What the elements themselves need. */
export const own = () => transform({ filename: "elements.css", code: readFileSync(`${root}/src/elements.css`), minify: true, targets, include: Features.Nesting }).code.toString();

export function buildStyles() {
  const to = `${root}/dist`;
  mkdirSync(`${to}/loud`, { recursive: true });
  mkdirSync(`${to}/tailwind`, { recursive: true });
  const make = (name, more = "", as = name) => writeFileSync(`${to}/${as}`, `${seesPast(readFileSync(`${from}/${name}`, "utf8"))}${more}`);
  make("styles.css", own());
  for (const name of ["loud.css", "charts.css", ...readdirSync(`${from}/loud`).map((file) => `loud/${file}`)]) make(name);
  // TypeScript asks what's in a stylesheet that's imported. Nothing: package.json gives this as the type of each.
  writeFileSync(`${to}/css.d.ts`, "export {};\n");
  // For an app with Tailwind: Bisel's tokens as its utilities, and what's above without what Tailwind has itself.
  for (const name of ["tokens.css", "theme.css"]) copyFileSync(`${from}/styles/${name}`, `${to}/tailwind/${name}`);
  make("styles/components.css", own(), "tailwind/components.css");
  writeFileSync(`${to}/tailwind.css`, `/*
 * For apps that already use Tailwind CSS 4:
 *
 *   @import "tailwindcss";
 *   @import "@bisel/elements/tailwind.css";
 */
@layer theme, base, components, utilities;
@import "./tailwind/tokens.css";
@import "./tailwind/theme.css";
@import "./tailwind/components.css";
`);
}

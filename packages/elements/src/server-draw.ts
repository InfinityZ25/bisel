/*
 * Draws the elements that were found in a page. What's drawn is what the
 * element draws in a browser, from the same component, and round it is what
 * the element needs to take over without anything moving:
 *
 *   data-bisel="Save"          It's drawn. When all there was in it is text, that text.
 *   data-bisel-took='{…}'      The attributes that were given to what's drawn.
 *   <bisel-slot data-bisel-of="0">   Its children, where they're drawn. 1 and
 *                              up is what's in its parts, in their order, and
 *                              the parts themselves are among the children, empty.
 *   <template data-bisel-of="0">     Its children, last of all, when they aren't
 *                              drawn as they are: a menu that's shut.
 *
 * server-children.ts is the other half of this.
 */
import { Fragment, h, type ComponentChildren, type VNode } from "preact";
import { renderToString } from "preact-render-to-string";

import { native, read, STAYS, TAKEN } from "./attributes.js";
import { DRAWN, TOOK } from "./browser.js";
import type { Meta } from "./meta.js";
import { readData } from "./server-json.js";
import { OF } from "./server-marks.js";
import { attributesOf, kindsIn, Nesting, type Attribute, type Found, type Piece, textOf } from "./server-html.js";

type Bag = Record<string, unknown>;
export type Element = { Component: (props: never) => unknown; meta: Meta; adapt?: (props: Bag, host: Stand) => Bag };
/** What of an element a component's adapt() may ask for. */
type Stand = { _parts: Bag | null; childElementCount: number };
/** What's the same for all of a page. */
export type Page = {
  elements: Map<string, Element>;
  /** Ids that have a label, and ids of ours that could be labelled. */
  labelled: Set<string>;
  controls: Set<string>;
  problem: (tag: string, message: string) => void;
};
type Drawn = { html: string; /** What in it would end an open one round it. See Nesting. */ ends: number };

const inText = (text: string) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const inQuotes = (text: string) => inText(text).replace(/"/g, "&quot;");
/** Markup that's ready, among what Preact draws. It's how it takes in what was compiled beforehand. */
const markup = (html: string) => h(Fragment as never, { tpl: [html] });
const nothing = () => {};

/** What React is given for a style. A semicolon in quotes or brackets doesn't end anything. */
export function styleOf(text: string) {
  const style: Record<string, string> = {};
  for (const [, name, value] of text.matchAll(/([\w-]+)\s*:\s*((?:"[^"]*"|'[^']*'|\([^)]*\)|[^;"'(])+)/g)) {
    style[name.startsWith("--") ? name : name.toLowerCase().replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())] = value.trim();
  }
  return style;
}

/** An element's children, or what's in one of its parts. */
class Place {
  /** There's a slot with this in it. */
  isShown = false;
  /** What it holds, drawn. Of the parts it's only known at the end what's left in them. */
  private pieces?: (string | Found)[];
  ends = 0;
  constructor(readonly found: Found, readonly of: number, readonly name?: string, readonly bare = false) {}

  /** Draws what's in it, with the contexts there are where it's shown. */
  fill(page: Page, ctx: object) {
    if (this.pieces) return;
    this.ends = this.found.ends;
    this.pieces = this.found.pieces.map((piece) => {
      if (typeof piece === "string") return piece;
      if ("labels" in piece) return labelOf(piece.labels, page);
      if ("stray" in piece) return piece.is;
      if (this.found.parts.includes(piece)) return piece;
      const drawn = draw(piece, page, ctx);
      this.ends |= drawn?.ends ?? 0;
      return drawn?.html ?? written(piece);
    });
  }
  html(places: Place[]) {
    return this.pieces!.map((piece) => (typeof piece === "string" ? piece : partOf(piece, this.found, places))).join("");
  }
}
export const labelOf = (id: string, { controls }: Page) => (controls.has(id) ? `${id}-control` : id);
/** What stays of a part where it was written: only its tags, when what's in it is somewhere else. */
const partOf = (part: Found, owner: Found, places: Place[]) => (places[owner.parts.indexOf(part) + 1]?.isShown ? `${part.tagged}</${part.tag}>` : written(part));
/** One that isn't drawn, among what is: as it was, but for the ends of nothing. */
const written = (found: Found): string => `${found.tagged}${found.pieces.map(asWritten).join("")}</${found.tag}>`;
const asWritten = (piece: Piece) => (typeof piece === "string" ? piece : "labels" in piece ? piece.labels : "stray" in piece ? piece.is : written(piece));

/** Leaves a mark for each slot in what's drawn. What goes in it is put there afterwards, so the component's own markup can be read by itself. */
type Spot = { place: Place; copy: boolean };
function Slot({ place, spots, page }: { place: Place; spots: Spot[]; page: Page }, ctx: object) {
  place.fill(page, ctx);
  // Some draw what they hold twice, the second time for show.
  spots.push({ place, copy: place.isShown });
  place.isShown = true;
  return markup(`<!--${spots.length - 1}-->`);
}

/** Puts what each slot holds in its place, and sees whether a browser would read it as it's written. */
function putIn(own: string, spots: Spot[], places: Place[], option: (html: string) => string) {
  const nesting = new Nesting();
  const html = own.replace(/<!--(\d+)-->|<(\/?)([a-z][a-z\d]*)/g, (all, spot, closes, name) => {
    if (spot === undefined) {
      if (closes) nesting.end(name);
      else nesting.start(name);
      return all;
    }
    const { place, copy } = spots[spot];
    nesting.put(place.ends);
    const inside = place.html(places);
    if (place.bare) return option(inside);
    return `<bisel-slot${copy ? "" : ` ${OF}="${place.of}"`}${place.name ? ` name="${inQuotes(place.name)}"` : ""}>${inside}</bisel-slot>`;
  });
  return { html, ends: nesting.ends, torn: nesting.torn };
}

/** A list draws the choices it's given, and which of them is the one is for each of them to say. */
const chosen = (value: unknown) => (html: string) => (value === undefined ? html : html.replace(/<option\b([^>]*)>([^<]*)/gi, (_, attributes: string, words: string) => {
  const all = attributesOf(`${attributes}>`, 0, attributes.length + 1);
  const own = all.find((each) => each.name === "value")?.value ?? textOf(words).trim();
  return `<option${all.filter((each) => each.name !== "selected").map((each) => each.source).join("")}${own === String(value) ? " selected" : ""}>${words}`;
}));

/** One element with all that's in it, or nothing when it has to be left as it was written. */
export function draw(found: Found, page: Page, ctx: object = {}): Drawn | undefined {
  const { Component, meta, adapt } = page.elements.get(found.tag)!;
  const spots: Spot[] = [];
  const places = [new Place(found, 0, undefined, meta.bare), ...found.parts.map((part, index) => new Place(part, index + 1, part.tag === "bisel-part" ? slotOf(part) : undefined))];
  const slot = (place: Place, key?: number) => h(Slot as never, { place, spots, page, key });

  /** What a component is given for something in it: nothing, words as words, or a slot. */
  const content = (place: Place, takes?: string[]): ComponentChildren => {
    const { found } = place;
    if (place.of === 0) {
      const each = found.parts.flatMap((part, index) => (part.tag !== "bisel-part" || !slotOf(part) ? [places[index + 1]] : []));
      if (each.length) return each.map((one) => (takes?.includes(one.found.tag) ? piece(one) : h(Fragment, { key: one.of }, content(one))));
    }
    // One of many is always a slot, as in the element: then a change in it is only its own.
    if (found.elements || place.bare || (place.name?.includes(":") && (found.markup || found.text))) return slot(place);
    return textOf(found.text).replace(/\s+/g, " ").trim() || undefined;
  };
  /** One that isn't drawn by itself, but says how a piece of this one is. */
  const piece = (place: Place): VNode => {
    const { Component, meta } = page.elements.get(place.found.tag)!;
    const props = propsOf(place.found, meta, page);
    const inside = content(place);
    if (inside !== undefined && meta.children) props.children = inside;
    return h(Component as never, { ...props, key: place.of } as never);
  };

  let own;
  try {
    let props = propsOf(found, meta, page);
    let parts: Bag | null = null;
    for (const place of places) if (place.name) {
      const inside = content(place);
      if (inside !== undefined) (parts ??= {})[place.name] = inside;
    }
    for (const name in parts) {
      const named = name in meta.props ? name : meta.attrs[name];
      if (named) props[named] = parts[name];
      // renderItem is a part for each: <bisel-part slot="item:q-12">.
      const kind = name.split(":")[0];
      const prop = meta.each[kind];
      if (prop) props[prop] ??= (item: Bag | string) => parts![`${kind}:${(item as Bag)?.id ?? (item as Bag)?.value ?? item}`];
    }
    const inside = content(places[0], meta.takes);
    if (inside !== undefined && meta.children) props.children = inside;
    if (adapt) props = adapt(props, { _parts: parts, childElementCount: found.count });
    // Its rows or its series are still to come, from a script.
    if (meta.needs?.some((name) => props[name] === undefined)) return undefined;
    own = renderToString(h(Component as never, props as never), ctx as never);
  } catch (error) {
    page.problem(found.tag, String((error as Error)?.message ?? error));
    return undefined;
  }

  const { html, ends, torn } = putIn(own, spots, places, found.tag === "bisel-select" ? chosen(valueIn(found)) : (inside) => inside);
  const apart = torn | (ends & found.within);
  if (apart) {
    page.problem(found.tag, kindsIn(apart).map((name) => (name === "p" ? "It's in a <p>, and HTML can't have what it's made of in there. A <div> can hold it." : `HTML can't have a <${name}> in a <${name}>.`)).join(" "));
    return undefined;
  }
  const isText = !found.markup && !found.parts.length;
  const kept = !isText && (!places[0].isShown || places[0].bare);
  const children = kept ? `<template ${OF}="0">${found.pieces.map((each) => (typeof each === "object" && "tag" in each && each.isPart ? partOf(each, found, places) : asWritten(each))).join("")}</template>` : "";
  return { html: `<${found.tag}${attributesFor(found.attributes, isText ? textOf(found.text) : "")}>${html}${children}</${found.tag}>`, ends };
}
const slotOf = (part: Found) => part.attributes.find((each) => each.name === "slot")?.value || undefined;
const valueIn = (found: Found) => found.attributes.find((each) => each.name === "value")?.value;

/** Its own attributes, but for those that were given to what's drawn. */
function attributesFor(attributes: Attribute[], words: string) {
  const took = attributes.filter((each) => TAKEN.test(each.name));
  const stay = attributes.filter((each) => !took.includes(each) && each.name !== TOOK);
  return `${stay.map(({ source }) => ` ${source.replace(/^[\s/]+/, "")}`).join("")}${took.length ? ` ${TOOK}="${inQuotes(JSON.stringify(Object.fromEntries(took.map((each) => [each.name, each.value]))))}"` : ""} ${DRAWN}="${inQuotes(words)}"`;
}

/** What its attributes say, as the component takes it. The element works it out the same way in a browser. */
function propsOf(found: Found, meta: Meta, { labelled }: Page) {
  const props: Bag = {};
  const given: Bag = {};
  let heard: string[] = [];
  for (const { name, value } of found.attributes) {
    const prop = meta.attrs[name];
    if (prop) given[prop] = meta.props[prop].startsWith("data") ? readData(value, prop) : read(meta.props[prop], value, prop);
    else if (name === "class" && value) props.className = value;
    else if (name === "style") props.style = styleOf(value);
    else if (name === "listens") heard = value.split(" ");
    else if (name === "id" && meta.control && !found.inField && labelled.has(value)) props.id = `${value}-control`;
    else if (meta.rest && !STAYS.test(name)) {
      const [as, says] = native(name, value);
      props[as] = says;
    }
  }
  for (const prop in given) if (given[prop] !== undefined) props[prop] = given[prop];
  for (const prop in meta.starts) if (given[prop] !== undefined) props[meta.starts[prop]] ??= given[prop];
  if (meta.native && given[meta.native] !== undefined) {
    props[meta.native === "checked" ? "defaultChecked" : "defaultValue"] = given[meta.native];
    delete props[meta.native];
  }
  for (const event of meta.events) if (!meta.asks?.includes(event) || heard.includes(event.slice(2).replace(/([a-z\d])([A-Z])/g, "$1-$2").toLowerCase())) props[event] = nothing;
  return props;
}

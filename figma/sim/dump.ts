/*
 * The tree as JSON: what each node is, where it is, and whatever about it
 * isn't as it was made.
 */
import { type N, kidsOf, mainOf, modeOf, nameOf, ownerOf, read, references } from "./document.ts";
import { axes, setOf } from "./components.ts";
import { flowOf, isAbsolute, settle, sizing } from "./layout.ts";
import { WAYS } from "./nodes.ts";
import { runsOf, say, wordsOf } from "./text.ts";

const tidy = (n: number) => Math.round(n * 100) / 100;
/** The same places every time, so two dumps can be compared. */
const SHOWN = ["opacity", "blendMode", "fills", "strokes", "strokeAlign", "dashPattern", "cornerSmoothing", "effects", "clipsContent", "layoutWrap", "itemSpacing", "primaryAxisAlignItems", "counterAxisAlignItems", "minWidth", "maxWidth", "minHeight", "maxHeight", "constraints", "reactions", "locked", "rotation"];
const PLAIN: Record<string, unknown> = { opacity: 1, blendMode: "PASS_THROUGH", cornerSmoothing: 0, clipsContent: false, layoutWrap: "NO_WRAP", itemSpacing: 0, primaryAxisAlignItems: "MIN", counterAxisAlignItems: "MIN", locked: false, rotation: 0, strokeAlign: "INSIDE" };

export interface Dumped {
  id: string;
  type: string;
  name: string;
  children?: Dumped[];
  [key: string]: unknown;
}

const two = (n: number) => Math.round(n * 255).toString(16).padStart(2, "0");
type Said = Record<string, unknown>;
const hex = (c: { r: number; g: number; b: number; a?: number }, a = c.a ?? 1) => `#${two(c.r)}${two(c.g)}${two(c.b)}${a < 1 ? two(a) : ""}`;

/** Colours as people write them, and nothing that's as it always is. */
function short(value: unknown): unknown {
  if (typeof value === "number") return tidy(value);
  if (Array.isArray(value)) return value.map(short);
  if (!value || typeof value !== "object") return value;
  const it = value as Said;
  if ("r" in it && "g" in it) return hex(it as never);
  if (it.type === "SOLID") {
    const colour = `${hex(it.color as never, it.opacity as number)}${it.visible === false ? ", hidden" : ""}`;
    return it.blendMode === "NORMAL" ? colour : { color: colour, blendMode: it.blendMode };
  }
  return Object.fromEntries(Object.entries(it).filter(([key, v]) => !(key === "boundVariables" || (key === "visible" && v === true) || (key === "blendMode" && v === "NORMAL") || (key === "opacity" && v === 1) || (key === "spread" && v === 0) || (key === "showShadowBehindNode" && !v))).map(([key, v]) => [key, short(v)]));
}

const empty = (value: unknown) => value === null || value === undefined || (Array.isArray(value) && !value.length);

export function dump(node: N, deep = true): Dumped {
  const out: Dumped = { id: node.id, type: node.type, name: nameOf(node) };
  if (node.type !== "DOCUMENT" && node.type !== "PAGE") {
    settle(node);
    Object.assign(out, { x: tidy(node.x), y: tidy(node.y), width: tidy(node.w), height: tidy(node.h) });
    if (read(node, "visible") === false) out.visible = false;
    if (node.parent && flowOf(node.parent) !== "NONE") {
      if (isAbsolute(node)) out.absolute = true;
      else out.sizing = `${sizing(node, "H")} ${sizing(node, "V")}`;
    }
    const flow = flowOf(node);
    if (flow !== "NONE") {
      out.layout = flow;
      out.padding = ["paddingTop", "paddingRight", "paddingBottom", "paddingLeft"].map((key) => read(node, key));
      out.sizing ??= `${sizing(node, "H")} ${sizing(node, "V")}`;
    }
    for (const key of SHOWN) {
      if (!(key in WAYS) || (node.type === "TEXT" && key === "strokeAlign") || (flow === "NONE" && ["itemSpacing", "primaryAxisAlignItems", "counterAxisAlignItems", "layoutWrap"].includes(key))) continue;
      const value = WAYS[key]!.get!(node);
      if (empty(value) || value === PLAIN[key]) continue;
      if (key === "constraints" && JSON.stringify(value) === '{"horizontal":"MIN","vertical":"MIN"}') continue;
      if (key === "strokeAlign" && empty(WAYS.strokes!.get!(node))) continue;
      out[key] = typeof value === "symbol" ? "mixed" : short(value);
    }
    const radius = WAYS.cornerRadius!.get!(node);
    if (radius) out.cornerRadius = typeof radius === "symbol" ? ["topLeftRadius", "topRightRadius", "bottomRightRadius", "bottomLeftRadius"].map((key) => read(node, key)) : radius;
  }
  if (node.type === "TEXT") {
    out.characters = wordsOf(node);
    out.text = runsOf(node).map(({ end, look }) => ({ end, font: say(node, look, "fontName"), size: say(node, look, "fontSize"), lineHeight: say(node, look, "lineHeight"), letterSpacing: say(node, look, "letterSpacing"), style: node.doc.styles.get(String(look.textStyleId?.v))?.name }));
  }
  const refs = references(node);
  if (Object.keys(refs).length) out.references = refs;
  const bound = node.type === "PAGE" || node.type === "DOCUMENT" ? {} : (WAYS.boundVariables!.get!(node) as Record<string, unknown>);
  if (Object.keys(bound).length) {
    out.variables = Object.fromEntries(Object.entries(bound).map(([key, value]) => [key, named(node, value)]));
  }
  if (node.modes.size) out.modes = Object.fromEntries([...node.modes.keys()].map((id) => [node.doc.collections.get(id)!.name, node.doc.collections.get(id)!.modes.find((m) => m.modeId === modeOf(node, node.doc.collections.get(id)!))?.name]));
  if (node.type === "INSTANCE") {
    const main = mainOf(node);
    out.component = main && (setOf(main) ? `${nameOf(ownerOf(main))} / ${nameOf(main)}` : nameOf(main));
    out.properties = Object.fromEntries(Object.entries(WAYS.componentProperties!.get!(node) as Record<string, { value: unknown }>).map(([key, { value }]) => [key, value]));
  }
  if (node.type === "COMPONENT_SET") out.variants = axes(node);
  if ((node.type === "COMPONENT_SET" || node.type === "COMPONENT") && node.definitions.size) out.definitions = Object.fromEntries([...node.definitions.values()].map((d) => [d.key, { type: d.type, default: d.value }]));
  if (node.description) out.description = node.description;
  const kids = kidsOf(node);
  if (kids.length && deep) out.children = kids.map((kid) => dump(kid));
  return out;
}

function named(node: N, value: unknown): unknown {
  if (Array.isArray(value)) return value.map((v) => named(node, v));
  const id = (value as { id?: string })?.id;
  return id ? (node.doc.variables.get(id)?.name ?? id) : Object.fromEntries(Object.entries(value as object).map(([k, v]) => [k, named(node, v)]));
}

/** The variables and the styles, by name. */
export function tokens(node: N) {
  const { doc } = node;
  return {
    variables: Object.fromEntries(
      [...doc.collections.values()].filter((c) => !c.removed).map((c) => [
        c.name,
        Object.fromEntries(
          c.variables.map((id) => {
            const v = doc.variables.get(id)!;
            const value = (said: unknown): unknown => (said && typeof said === "object" && "id" in said ? `→ ${doc.variables.get(String(said.id))?.name}` : short(said));
            return [v.name, { type: v.type, scopes: v.scopes, ...(Object.keys(v.syntax).length ? { code: v.syntax } : {}), ...Object.fromEntries(c.modes.map((m) => [m.name, value(v.values[m.modeId])])) }];
          }),
        ),
      ]),
    ),
    styles: [...doc.styles.values()].map((s) => ({ type: s.type, name: s.name, description: s.description || undefined, ...Object.fromEntries(Object.entries(s.values).map(([key, value]) => [key, value.follows ? { follows: doc.variables.get(value.follows)?.name } : short(value.v)])) })),
  };
}

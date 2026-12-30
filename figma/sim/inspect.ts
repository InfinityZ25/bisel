/*
 * Goes over a finished file for what Figma would let go without a word and
 * nobody can have meant. None of it stops a plugin.
 */
import { type Doc, type N, effectsOf, hasFill, isFramed, kept, kidsOf, ownerOf, read, references, setTrouble, where } from "./document.ts";
import type { Note } from "./errors.ts";
import { flows, settle } from "./layout.ts";
import { runsOf, say, wordsOf } from "./text.ts";

/** Whether a shadow's spread is drawn. If it isn't, why. [notes: A shadow's spread is drawn only on rectangles, ellipses and clipped frames] */
export function spreadLost(node: N): string | null {
  if (node.type === "RECTANGLE" || node.type === "ELLIPSE") return null;
  if (!isFramed(node.type)) return `a ${node.type.toLowerCase()} has none`;
  if (!hasFill(node)) return "it has no fill that can be seen";
  if (!read(node, "clipsContent")) return "it doesn't clip its content";
  return null;
}

export function inspectDocument(doc: Doc): Note[] {
  const notes: Note[] = [];
  const add = (kind: string, text: string, node?: N) => notes.push({ kind, text: node ? `${text} (${where(node)})` : text, node: node?.id });
  const walk = (node: N) => {
    settle(node);
    if (!node.source) look(node);
    for (const kid of kidsOf(node)) walk(kid);
  };
  const look = (node: N) => {
    const effects = effectsOf(node).filter((effect) => effect.visible !== false);
    if (effects.some((effect) => effect.spread)) {
      const why = spreadLost(node);
      if (why) add("spread-lost", `The shadow's spread isn't drawn: ${why}`, node);
    }
    if (node.type === "COMPONENT" && !node.own.has("fills")) add("component-fill", "A new component is white. Give it its fills, or none", node);
    if (node.type === "TEXT") {
      if (!wordsOf(node)) add("empty-text", "A text says nothing", node);
      else if (node.w < 2 && node.h > 100) add("thread", `A text is ${node.w} wide and ${node.h} tall: it fills something that has no width`, node);
      for (const run of runsOf(node)) {
        const { family } = say(node, run.look, "fontName") as { family: string };
        if (family === "Inter") add("inter", "A text is still in Inter, which is what Figma starts with", node);
      }
    }
    if (node.type === "COMPONENT_SET") {
      const trouble = setTrouble(node);
      if (trouble) add("variant-errors", `The set is in error, and Figma can't read its properties: ${trouble}`, node);
      if (!flows(node)) {
        const kids = node.kids;
        // They're left on top of each other. [guide: combineAsVariants does NOT auto-layout]
        const over = kids.some((a, i) => kids.slice(i + 1).some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h));
        if (over) add("variants-overlap", "Variants lie on top of each other", node);
        if (kids.some((kid) => kid.x < 0 || kid.y < 0 || kid.x + kid.w > node.w + 0.5 || kid.y + kid.h > node.h + 0.5)) add("variants-outside", "Variants stick out of their set. Resize it to hold them", node);
      }
    }
    if ((node.type === "COMPONENT" && ownerOf(node) === node) || node.type === "COMPONENT_SET") {
      const used = new Set<string>();
      const use = (n: N) => {
        for (const key of Object.values(references(n))) used.add(key);
        if (n.type !== "INSTANCE") n.kids.forEach(use);
      };
      node.kids.forEach(use);
      // [guide: Linking Properties to Child Nodes (Required)]
      for (const definition of node.definitions.values()) if (!used.has(definition.key)) add("property-unused", `The property “${definition.key.replace(/#.*$/, "")}” does nothing: no layer refers to it`, node);
    }
    const cut = kept(node, "layoutGrow").v === 1 && node.parent && flows(node.parent) && node.w <= 1 && node.h <= 1;
    if (cut) add("no-room", "A layer that fills has no room, and is a pixel big", node);
  };
  for (const page of doc.root.kids) for (const kid of page.kids) walk(kid);
  for (const variable of doc.variables.values()) {
    if (!variable.removed && variable.scopes[0] === "ALL_SCOPES" && variable.type !== "BOOLEAN" && variable.type !== "EASING" && variable.type !== "TIMING") add("all-scopes", `“${variable.name}” is offered for everything. Say its scopes`);
  }
  for (const collection of doc.collections.values()) if (!collection.removed && collection.modes.some((mode) => /^Mode \d+$/.test(mode.name))) add("mode-name", `A mode of “${collection.name}” has no name of its own`);
  if (doc.fonts.missing.size) add("glyphs", `Geist doesn't have ${[...doc.fonts.missing].join(" ")}: Figma and the browser take them from another font, each its own`);
  return notes;
}

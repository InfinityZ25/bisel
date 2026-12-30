/*
 * A family's page. Every one has the same parts in the same order, so whoever
 * has read one knows where to look in the next. Quiet, with one loud thing at
 * the top: the component itself, large, in the lamp's light.
 */
import { gridOf } from "../kit/component.ts";
import type { CatalogEntry } from "../data/types.ts";
import type { Def, Docs, Family } from "../kit/define.ts";
import { type Box, type BoxSaid, type El, column, ellipse, free, line, path, rect, row, text, there, use } from "../kit/el.ts";
import { file, missing } from "../kit/file.ts";
import { curves, settled } from "../data/motion.ts";
import { times } from "../data/tokens.ts";
import { callouts, facts, redlines, walk } from "./measures.ts";

export const PAGE = 1440;
export const WIDE = 1200;
export const SIDE = 240;
export const REST = 912;

/** Where something's shown: the page's own ground with a line round it, as on the site. */
export const panel = (said: BoxSaid, ...kids: (El | null | false)[]): Box => column({ w: "fill", align: "center", justify: "center", pad: [48, 32], fill: "canvas", stroke: "line", radius: "well", ...said }, ...kids);

export const heading = (title: string, lead?: string): El => use(".Heading", { Title: title, ...(lead ? { Lead: lead } : { "Show lead": false }) });

/** A part of a page: what it is on the left, and what there is to see on the right. */
export const part = (title: string, lead: string | undefined, ...kids: (El | null | false)[]): Box => row({ name: title, w: "fill", gap: 48, align: "start" }, heading(title, lead), column({ name: "Content", w: "fill", gap: 24 }, ...kids));
/** The same with the words above, for what needs the whole width. */
export const wide = (title: string, lead: string | undefined, ...kids: (El | null | false)[]): Box => column({ name: title, w: "fill", gap: 24 }, use(".Heading", { Title: title, ...(lead ? { Lead: lead } : { "Show lead": false }) }, { w: 640 }), ...kids);

export const page = (...kids: (El | null | false)[]): Box => column({ w: PAGE, pad: [96, 120, 120, 120], gap: 96, fill: "canvas", radius: "well" }, ...kids);

/**
 * The one loud thing. A lamp over it, and the shadow that throws. `lit` has it
 * give light itself, which is only for what's on: a main button, a switch.
 */
export function stage(el: El, { zoom = 5, says, h = 480, name = "Stage", lit = false }: { zoom?: number; says?: string | undefined; h?: number; name?: string; lit?: boolean } = {}): Box {
  const middle = WIDE / 2;
  return column(
    { name, scheme: "dark", w: "fill", h, align: "center", justify: "center", radius: "well", clip: true, fill: ["canvas", { radial: { at: [0.5, 0], reach: [0.6, 1.15] }, stops: [[0, "lamp-accent", 0.2], [0.5, "lamp-accent", 0.06], [1, "lamp-accent", 0]] }] },
    // It falls in a cone, brightest where it comes from.
    path(`M ${middle - 90} -40 L ${middle + 90} -40 L ${middle + 470} ${h} L ${middle - 470} ${h} Z`, { name: "Light", at: [0, 0], pin: ["CENTER", "MIN"], fill: { linear: 180, stops: [[0, "lamp-accent", 0.34], [0.55, "lamp-accent", 0.07], [1, "lamp-accent", 0]] }, blur: 44 }),
    ellipse({ name: "Lamp", w: 300, h: 36, at: [middle - 150, -24], pin: ["CENTER", "MIN"], fill: { colour: "lamp-accent", share: 0.7 }, blur: 40 }),
    row(
      { name: "Lit", shadows: [...(lit ? [{ blur: 30, colour: "lamp-accent", share: 0.55 }, { blur: 120, colour: "lamp-accent", share: 0.42 }] : []), { y: 64, blur: 70, colour: "scrim" }] },
      { ...el, zoom, name: "Specimen" } as El,
    ),
    says ? text(says, { name: "Caption", size: "small", color: "ink-3", at: [28, h - 48], pin: ["MIN", "MAX"] }) : null,
  );
}

// --- The parts ---

const LABEL = 96;

/** The component's own set, with what goes down and across said beside it. */
function setOf(def: Def): Box {
  const axes = Object.keys(def.variants);
  const grid = gridOf(def.name);
  if (!grid || !axes.length) return panel({ name: `${def.name}, itself`, pad: 48 }, there(def.name));
  const across = def.across ?? axes.slice(-1);
  const down = axes.filter((axis) => !across.includes(axis));
  const indent = down.length * LABEL;
  const { w, h } = grid;
  if (indent + w > WIDE - 48) missing(`The set of ${def.name} is ${Math.round(indent + w - WIDE + 48)} pixels wider than its page. Say less with “across”`);
  const says = (variant: Record<string, string>, axis: string) => (variant[axis] === "Yes" || variant[axis] === "No" ? `${axis}: ${variant[axis]!.toLowerCase()}` : variant[axis]!);
  return panel(
    { name: `Every ${def.name}`, pad: [32, 24], align: "center" },
    column(
      { name: "Table", gap: 0 },
      free({ name: "Across", w: indent + w, h: 20 }, ...grid.across.map(({ variant, x, w: wide }, i) => text(across.map((axis) => says(variant, axis)).join(", "), { name: `Column ${i + 1}`, size: "small", weight: "control", color: "ink-2", align: "center", w: Math.max(wide, 64), at: [indent + x + wide / 2 - Math.max(wide, 64) / 2, 0] }))),
      row(
        { name: "Set", align: "start", gap: 0 },
        down.length
          ? free(
              { name: "Down", w: indent, h },
              ...grid.down.flatMap(({ variant, y, h: high }, r) =>
                down.flatMap((axis, a) => {
                  // Said once, where it begins.
                  const before = grid.down[r - 1]?.variant;
                  if (before && down.slice(0, a + 1).every((one) => before[one] === variant[one])) return [];
                  return [text(says(variant, axis), { name: `Row ${r + 1}, ${axis}`, size: "small", weight: a ? "text" : "control", color: a ? "ink-3" : "ink-2", w: LABEL - 8, at: [a * LABEL, y + high / 2 - 10] })];
                }),
              ),
            )
          : null,
        there(def.name),
      ),
    ),
  );
}

const KIND = { TEXT: "Words", BOOLEAN: "Yes or no", INSTANCE_SWAP: "Component" } as const;

/** Its properties as Figma's panel has them. The slots are among them, by the drawing. */
function propertiesOf(def: Def): Box {
  const refs = Object.fromEntries(Object.entries(def.properties).map(([prop, { type, value }]) => [prop, { prop, type, value }]));
  const slots = new Map<string, string>();
  for (const values of [Object.fromEntries(Object.entries(def.variants).map(([key, [first]]) => [key, first!]))]) for (const one of walk(def.draw(values, refs))) if (one.kind === "slot") slots.set(one.name!, one.says ?? "");
  const line = (name: string, kind: string, values: string, says: string) => use(".Property", { Name: name, Kind: kind, Values: values, Says: says }, { name, w: "fill" });
  return column(
    { name: `Properties of ${def.name}`, w: "fill", gap: 0 },
    ...Object.entries(def.variants).map(([name, values]) => line(name, "Variant", values.join(", "), def.variantsSay?.[name] ?? "")),
    ...Object.entries(def.properties).map(([name, { type, value, says }]) => line(name, KIND[type], type === "BOOLEAN" ? (value ? "Yes, until you turn it off" : "No, until you turn it on") : type === "INSTANCE_SWAP" ? `${file.defs.has(String(value)) ? "" : "icon/"}${String(value)}, or any other` : `“${String(value)}”`, says)),
    ...[...slots].map(([name, says]) => line(name, "Slot", "Whatever you put in it", says)),
  );
}

/** A curve as it is: how far along, against how long. */
export function curve(ease: string, w = 72, h = 40): El {
  const at = (t: number, v: number) => `${Math.round(t * w * 100) / 100} ${Math.round((1 - v) * h * 100) / 100}`;
  const bezier = curves[ease];
  const d = bezier ? `M ${at(0, 0)} C ${at(bezier[0]!, bezier[1]!)} ${at(bezier[2]!, bezier[3]!)} ${at(1, 1)}` : settled.map(([t, v], i) => `${i ? "L" : "M"} ${at(t, v)}`).join(" ");
  return free({ name: `Curve, ${ease}`, w, h }, line([0, h], [w, h], { name: "Time", stroke: "line-strong", strokeW: 1 }), line([0, 0], [w, 0], { name: "There", stroke: "line", strokeW: 1 }), path(d, { name: "Curve", stroke: "accent", strokeW: 2 }));
}

function motionOf(motion: NonNullable<Docs["motion"]>): Box {
  return column(
    { name: "Moves", w: "fill", gap: 0 },
    ...motion.map(({ what, time, ease, how }) =>
      row(
        { name: what, w: "fill", gap: 24, pad: [16, 0], stroke: "line", strokeW: [1, 0, 0, 0] },
        curve(ease),
        column({ name: "Words", w: "fill", gap: 2 }, text(what, { weight: "control", w: "fill" }), text(how, { size: "small", color: "ink-2", w: "fill" })),
        text(`${times[time]![0]} ms`, { weight: "title" }),
        text(`duration/${time.replace("duration-", "")}`, { size: "caption", mono: true, color: "ink-3", w: 160, align: "end" }),
      ),
    ),
  );
}

/** The whole page of a family. */
export function pageFor({ components, docs }: Family, entry: CatalogEntry): Box {
  const shown = components.filter(({ name }) => !name.startsWith("."));
  const keys = [...(entry.keys ?? []), ...(docs.keys ?? [])];
  const { anatomy } = docs;
  return page(
    use(".Header", { Group: entry.group, Title: entry.name, About: entry.about, Address: `component.jcedeno.us/components/${entry.slug}` }, { w: "fill" }),
    stage(docs.hero.draw(), { ...(docs.hero.zoom ? { zoom: docs.hero.zoom } : {}), says: docs.hero.says, lit: docs.hero.lit ?? false, ...(docs.hero.h ? { h: docs.hero.h } : {}) }),
    part(
      "When to use it",
      undefined,
      row(
        { name: "Lists", w: "fill", gap: 48, align: "start" },
        column({ name: "For", w: "fill", gap: 12 }, text("It's for", { weight: "control" }), ...docs.use.map((words, i) => use(".Point", { Mark: "Yes", Words: words }, { name: `For ${i + 1}`, w: "fill" }))),
        column({ name: "Instead", w: "fill", gap: 12 }, text("Something else is better", { weight: "control" }), ...docs.instead.map((words, i) => use(".Point", { Mark: "Elsewhere", Words: words }, { name: `Instead ${i + 1}`, w: "fill" }))),
      ),
    ),
    part(
      "Anatomy",
      "What it's made of, by the names its layers have.",
      panel({ name: "Drawing", pad: [88, 72], marks: (seen) => callouts(seen, anatomy.parts) }, { ...anatomy.draw(), zoom: anatomy.zoom ?? 3, name: "Specimen" } as El),
      row(
        { name: "Names", w: "fill", gap: 32, lines: 16, wrap: true, align: "start" },
        ...anatomy.parts.map(({ name, says }, i) =>
          row({ name, w: (REST - 32) / 2, gap: 12, align: "start" }, use(".Number", { Number: String(i + 1) }), column({ name: "Words", w: "fill", gap: 0 }, text(name, { weight: "control", w: "fill" }), text(says, { size: "small", color: "ink-2", w: "fill" }))),
        ),
      ),
    ),
    ...shown.map((def, i) => wide(i ? def.name : `Every ${def.name.toLowerCase()}`, `${def.says}${i ? "" : " This is the component itself: copy one, or take it from Assets."}`, setOf(def), propertiesOf(def))),
    part(
      "Sizes and spacing",
      "In pixels, with the variable each one follows.",
      ...docs.measures.map(({ name, draw, zoom = 4, notes = [] }) =>
        row(
          { name, w: "fill", gap: 32, align: "start" },
          panel({ name: "Drawing", pad: [64, 72], minH: 260, marks: redlines }, { ...draw(), zoom, name: "Specimen" } as El),
          column({ name: "Measures", w: 340, gap: 0 }, text(name, { weight: "control", name: "Name" }), rect({ name: "Room", w: 1, h: 8 }), ...facts(draw()).map(([What, Value, Token]) => use(".Measure", { What, Value, Token: Token || "–" }, { name: What, w: "fill" })), ...notes.map((words, n) => text(words, { name: `Note ${n + 1}`, size: "small", color: "ink-3", w: "fill" }))),
        ),
      ),
    ),
    part("Light and dark", "Both are designed. In the dark, light from above does what the shadow below does by day.", row({ name: "Both", w: "fill", gap: 24, align: "start" }, panel({ name: "Light", scheme: "light", pad: 32, minH: 220 }, docs.looks()), panel({ name: "Dark", scheme: "dark", pad: 32, minH: 220 }, docs.looks()))),
    docs.motion ? part("How it moves", "It answers a hand, or shows where something came from.", motionOf(docs.motion)) : null,
    part(
      "Do and don't",
      undefined,
      ...docs.advice.map(({ do: yes, dont, why }, i) =>
        row(
          { name: `Advice ${i + 1}`, w: "fill", gap: 24, align: "start" },
          ...([["Do", yes, why[0]], ["Don't", dont, why[1]]] as const).map(([Kind, draw, Why]) => column({ name: Kind, w: "fill", gap: 12 }, panel({ name: "Drawing", pad: 24, minH: 168 }, draw()), use(".Advice", { Kind, Why }, { w: "fill" }))),
        ),
      ),
    ),
    part("In use", "Pieces of screens, from an app that doesn't exist.", ...docs.scenes.map(({ name, says, draw }) => column({ name, w: "fill", gap: 12 }, panel({ name: "Drawing", pad: [48, 32] }, draw()), column({ name: "Words", w: "fill", gap: 0 }, text(name, { weight: "control" }), text(says, { size: "small", color: "ink-2", w: "fill" }))))),
    part(
      "Keyboard",
      undefined,
      column(
        { name: "Keys", w: "fill", gap: 0 },
        ...keys.map(([pressed, does]) => row({ name: pressed, w: "fill", gap: 24, pad: [10, 0], stroke: "line", strokeW: [1, 0, 0, 0] }, row({ name: "Pressed", w: 260, gap: 6, wrap: true, lines: 6 }, ...keysIn(pressed)), text(does, { color: "ink-2", w: "fill" }))),
      ),
    ),
    part("For everyone", "What it says to whoever can't see it, and does for whoever can't hold a mouse.", column({ name: "Points", w: "fill", gap: 12 }, ...docs.access.map((words, i) => use(".Point", { Mark: "Plain", Words: words }, { name: `Point ${i + 1}`, w: "fill" })))),
    part("In code", "The same thing under the same name, wherever it's built.", column({ name: "Code", w: "fill", gap: 12 }, ...([["React", "@bisel/react", docs.code.react], ["Any framework", "@bisel/elements", docs.code.element], ["React Native", "@bisel/native", docs.code.native]] as const).map(([Where, Package, Code]) => use(".Code", { Where, Package, Code }, { name: Where, w: "fill" })))),
  );
}

/** "↓ or ↑", "Home, End" and "Alt ← →" as keys, with the words between them as words. */
function keysIn(said: string): El[] {
  const keyNames: Record<string, string> = { "←": "Left", "→": "Right", "↑": "Up", "↓": "Down", "⌘": "Command" };
  let n = 0;
  return said.split(/(\s*,\s*|\s+or\s+|\s+and\s+)/).flatMap((bit): El[] => {
    const word = bit.trim();
    if (word === "," || !word) return [];
    if (word === "or" || word === "and") return [text(word, { name: `${word} ${++n}`, size: "small", color: "ink-3" })];
    const arrows = /^[←→↑↓\s]+$/.test(word) ? word.split(/\s+/) : [word];
    return arrows.map((one) => use(".Key", { Key: keyNames[one] ?? one }, { name: `Key ${++n}` }));
  });
}

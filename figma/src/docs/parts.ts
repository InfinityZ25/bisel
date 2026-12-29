/*
 * What these pages are made of. They're components too, so one change here,
 * or in the file, is a change on every page. A full stop keeps them out of
 * the library.
 */
import { type Docs, component, family, words, yes } from "../kit/define.ts";
import { column, icon, row, text } from "../kit/el.ts";

const number = component({
  name: ".Number",
  says: "What a drawing and its list have in common.",
  properties: { Number: words("1", "Which one") },
  draw: (_, p) => row({ w: 22, h: 22, justify: "center", radius: "control", fill: "inverse" }, text(p.Number, { size: "micro", weight: "title", color: "inverse-ink", figures: false })),
});

const heading = component({
  name: ".Heading",
  says: "Begins a part of a page: its name, and a line on it.",
  properties: { Title: words("Anatomy", "What this part is"), Lead: words("What it's made of, and what each thing in it is called.", "A line on it"), "Show lead": yes(true, "Whether there is one") },
  draw: (_, p) => column({ w: 240, gap: 6 }, text(p.Title, { size: "heading", w: "fill" }), text(p.Lead, { size: "body", color: "ink-2", w: "fill", show: p["Show lead"] })),
});

const header = component({
  name: ".Header",
  says: "The top of a page.",
  properties: { Group: words("Actions", "Where it is in the catalogue"), Title: words("Button", "What it's called"), About: words("Raised, with an edge that catches the light. It sinks when it's pressed.", "What it is, in a line or two"), Address: words("component.jcedeno.us/components/button", "Its page on the site") },
  draw: (_, p) =>
    column(
      { w: 1200, gap: 20 },
      row({ w: "fill", justify: "between" }, text(p.Group, { size: "body", weight: "control", color: "ink-3" }), row({ gap: 6, name: "Link" }, text(p.Address, { size: "small", weight: "control", color: "accent-ink" }), icon("arrow-up-right", { size: 14, color: "accent-ink" }))),
      text(p.Title, { size: "docs/title", w: "fill" }),
      text(p.About, { size: "docs/lead", color: "ink-2", w: "fill", maxW: 760 }),
    ),
});

const advice = component({
  name: ".Advice",
  says: "A word, a mark and a reason under a drawing. Never only a colour.",
  variants: { Kind: ["Do", "Don't"] },
  properties: { Why: words("One main button, for what most people came to do.", "The reason") },
  draw: ({ Kind }, p) =>
    row(
      { w: 440, gap: 8, align: "start" },
      row({ h: 20, name: "Mark" }, icon(Kind === "Do" ? "check" : "x", { size: 14, strong: true, color: Kind === "Do" ? "good" : "bad" })),
      text(Kind, { size: "small", weight: "title", color: Kind === "Do" ? "good" : "bad", name: "Word" }),
      text(p.Why, { size: "small", color: "ink-2", w: "fill" }),
    ),
});

const key = component({
  name: ".Key",
  says: "A key of a keyboard.",
  properties: { Key: words("Enter", "What's on it") },
  draw: (_, p) => row({ h: 24, minW: 24, pad: [0, 8], justify: "center", depth: "raised", radius: "mark" }, text(p.Key, { size: "caption", weight: "control", color: "ink-2" })),
});

const point = component({
  name: ".Point",
  says: "One line of a list, with a mark before it.",
  variants: { Mark: ["Yes", "Elsewhere", "Plain"] },
  properties: { Words: words("What most people came to do", "The line") },
  draw: ({ Mark }, p) =>
    row(
      { w: 420, gap: 10, align: "start" },
      row({ h: 22, name: "Mark" }, icon(Mark === "Yes" ? "check" : Mark === "Elsewhere" ? "arrow-right" : "minus", { size: 14, strong: true, color: Mark === "Yes" ? "good" : "ink-3" })),
      text(p.Words, { size: "body", color: "ink-2", w: "fill" }),
    ),
});

const property = component({
  name: ".Property",
  says: "One property of a component: its name, what it takes and what it's for.",
  properties: { Name: words("Variant", "What it's called"), Kind: words("Variant", "What it is"), Values: words("Primary, Secondary, Ghost, Danger", "What it takes"), Says: words("How much it asks for.", "What it's for") },
  draw: (_, p) =>
    row(
      { w: 912, gap: 24, pad: [12, 0], align: "start", stroke: "line", strokeW: [1, 0, 0, 0] },
      text(p.Name, { size: "body", weight: "control", w: 140 }),
      text(p.Kind, { size: "small", color: "ink-3", w: 90 }),
      text(p.Values, { size: "small", color: "ink-2", w: 270 }),
      text(p.Says, { size: "small", color: "ink-2", w: "fill" }),
    ),
});

const fact = component({
  name: ".Measure",
  says: "One measure: what, how much and what it's called.",
  properties: { What: words("Height", "What's measured"), Value: words("36", "In pixels"), Token: words("control/md", "The variable") },
  draw: (_, p) =>
    row(
      { w: 320, gap: 12, pad: [10, 0], stroke: "line", strokeW: [1, 0, 0, 0] },
      text(p.What, { size: "small", color: "ink-2", w: "fill" }),
      text(p.Value, { size: "small", weight: "title", color: "highlight-ink" }),
      text(p.Token, { size: "caption", mono: true, color: "ink-3", w: 128, align: "end", lines: 1 }),
    ),
});

const code = component({
  name: ".Code",
  says: "How it's said in code, for one of the three.",
  properties: { Where: words("React", "Which of them"), Package: words("@bisel/react", "The package it's in"), Code: words("<Button variant=\"primary\">Send quote</Button>", "The code") },
  draw: (_, p) =>
    row(
      { w: 912, gap: 24, pad: [16, 20], align: "start", fill: "surface", stroke: "line", radius: "card" },
      column({ w: 150, gap: 0, name: "Name" }, text(p.Where, { size: "body", weight: "control" }), text(p.Package, { size: "caption", mono: true, color: "ink-3" })),
      text(p.Code, { size: "small", mono: true, color: "ink-2", w: "fill" }),
    ),
});

export const parts = [number, heading, header, advice, key, point, property, fact, code];
/** They go together as a family does, only without a page about them. */
export const DOCS = family({ slug: "parts", components: parts, docs: {} as Docs });

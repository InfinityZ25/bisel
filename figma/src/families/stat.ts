import { component, family, words, yes } from "../kit/define.ts";
import { column, icon, row, slot, text, use } from "../kit/el.ts";

const inks = { Neutral: "ink", Accent: "accent-ink", Highlight: "highlight-ink", Good: "good", Warn: "warn", Bad: "bad" };
const stat = component({
  name: "Stat",
  says: "One figure with its meaning and a point of comparison.",
  variants: { Tone: ["Neutral", "Accent", "Highlight", "Good", "Warn", "Bad"], Selected: ["No", "Yes"] },
  across: ["Selected"],
  variantsSay: { Selected: "For a card that selects a series in a chart.", Tone: "Emphasise the one figure that calls for a decision." },
  properties: { Label: words("Sheets printed", "What's being counted."), Value: words("12,480", "Include a unit where the label leaves it open."), "Show note": yes(true, "A period or a comparison."), Note: words("Since Monday", "Where the figure comes from.") },
  draw: ({ Tone, Selected }, p) => row({ w: 220, pad: 16, gap: 12, ...(Selected === "Yes" ? { radius: "card", fill: "accent-soft", stroke: "accent", strokeW: 2, strokeAlign: "OUTSIDE" } : { depth: "card" }) },
    column({ name: "Figure", w: "fill", gap: 2 },
      text(p.Label, { size: "small", w: "fill", lines: 1, color: "ink-3" }),
      text(p.Value, { size: "heading", weight: "title", color: inks[Tone], figures: true, w: "fill", lines: 1 }),
      text(p.Note, { size: "small", color: "ink-3", w: "fill", show: p["Show note"] })),
    slot("Aside", { says: "A small chart, change or icon beside the figure." })),
});
const delta = component({
  name: "Delta",
  says: "Which way a number went and whether that helped.",
  variants: { Direction: ["Up", "Down", "Level"], Tone: ["Good", "Bad", "Neutral"] },
  variantsSay: { Direction: "The arithmetic, independent of the colour.", Tone: "Fewer errors can be as good as more orders." },
  properties: { Value: words("8%", "Size of the change, with its unit.") },
  draw: ({ Direction, Tone }, p) => {
    const color = Tone === "Neutral" ? "ink-2" : inks[Tone];
    return row({ gap: 2 }, icon({ Up: "arrow-up-right", Down: "arrow-down-right", Level: "arrow-right" }[Direction], { name: "Direction", size: 14, color, strong: true }), text(p.Value, { size: "small", weight: "control", color, figures: true }));
  },
});
const grid = component({
  name: "Stat grid",
  says: "A pair of related figures. Edit either card in place.",
  draw: () => row({ gap: 10 }, use("Stat", {}, { name: "First", expose: true }), use("Stat", { Label: "Sheets left", Value: "3,520", Note: "Of 16,000" }, { name: "Second", expose: true })),
});
const change = (Tone = "Good") => use("Delta", { Direction: "Down", Tone, Value: "−8%" });
const sample = () => use("Stat", { Label: "Waste", Value: "240 sheets", Note: "Against last week" }, { w: 260, fill: { Aside: [change()] } });
export default family({
  slug: "stat",
  components: [stat, delta, grid],
  docs: {
    hero: { draw: sample, zoom: 3.4, says: "The arrow points down. Less paper went to waste." },
    use: ["A single figure someone checks often", "A few related measures that fit on one line"],
    instead: ["For change over a long period use a chart", "For a part of a known total use a meter"],
    anatomy: { draw: sample, zoom: 2.5, parts: [
      { layer: "Label", name: "Name", says: "Read this before the number.", side: "top" },
      { layer: "Value", name: "Value", says: "The largest type, with figures of equal width." },
      { layer: "Note", name: "Note", says: "The comparison period or scope." },
      { layer: "Aside", name: "Aside", says: "Room for the direction and size of a change.", side: "top" },
    ] },
    measures: [{ name: "Card", draw: () => use("Stat"), zoom: 1.6 }, { name: "Change", draw: () => change(), zoom: 5 }],
    looks: sample,
    motion: [{ what: "A new value", time: "duration-roll", ease: "ease-out", how: "Digits turn in place. Keep the unit and comparison period steady." }],
    advice: [{ do: sample, dont: () => use("Stat", { Label: "Waste", Value: "240", "Show note": false }, { fill: { Aside: [change("Bad")] } }), why: ["Name the unit and the period. Lower waste is good.", "A bare number and a red arrow leave the reader guessing."] }],
    scenes: [
      { name: "A print run", says: "Give related totals the same weight and a common baseline.", draw: () => use("Stat grid") },
      { name: "Stock check", says: "Only the item below its reorder point calls for attention.", draw: () => column({ gap: 12 }, text("Black ink", { size: "title" }), row({ gap: 10 }, use("Stat", { Label: "On hand", Value: "2.4 kg", Tone: "Warn", Note: "Order below 3 kg" }, { name: "Stock" }), use("Stat", { Label: "On order", Value: "8 kg", Note: "Due on Friday" }, { name: "Order" }))) },
    ],
    keys: [["Tab", "Stops only on a figure that selects a series or opens a page"], ["Enter", "Opens the link or selects the figure"]],
    access: ["Give every value a label, including at small widths.", "When a card leads to detail it acts as a link. When it selects a series it acts as a pressed button."],
    code: { react: '<Stat label="Sheets printed" value="12,480" note="Since Monday" />', element: '<bisel-stat label="Sheets printed" value="12,480" note="Since Monday"></bisel-stat>', native: '<Stat label="Sheets printed" value="12,480" note="Since Monday" />' },
  },
});

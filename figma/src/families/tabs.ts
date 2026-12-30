import { component, family, swap, words, yes } from "../kit/define.ts";
import { column, icon, rect, row, text, use } from "../kit/el.ts";
import { answers, states } from "./choice.ts";

const tab = component({
  name: "Tab",
  says: "The name of one panel. The short line below belongs to the current one.",
  variants: { Current: ["No", "Yes"], State: states },
  variantsSay: { Current: "Set one current tab in every row.", State: "Keep the keyboard ring distinct from the line underneath." },
  states: answers,
  properties: {
    Label: words("Proofs", "Name the panel."), Count: words("3", "How many things the panel holds."), "Show count": yes(false, "Include the number beside the name."),
    Icon: swap("archive", "A familiar category."), "Show icon": yes(false, "Before the label."),
  },
  draw: ({ Current, State }, p) => {
    const on = Current === "Yes";
    const color = on || State === "Hover" || State === "Pressed" ? "ink" : "ink-3";
    return row({ h: 40, gap: 8, pad: [0, 8], ...(State === "Disabled" ? { opacity: "opacity/off" } : {}) },
      icon(p.Icon, { color, size: 16, show: p["Show icon"] }),
      text(p.Label, { weight: "control", color }),
      row({ name: "Total", h: 18, minW: 18, pad: [0, 6], fill: on ? "accent-soft" : "surface-3", radius: "control", justify: "center", show: p["Show count"] }, text(p.Count, { size: "micro", color: on ? "accent-ink" : "ink-2", weight: "control", figures: true })),
      on && rect({ name: "Underline", inset: [null, 8, 0, 8], h: 2, radius: "control", fill: "accent" }),
      State === "Focus" && rect({ name: "Focus", stroke: "focus", strokeW: 2, radius: "item", inset: 0 }));
  },
});
const tabs = component({
  name: "Tabs",
  says: "A row of panel names, with a shared baseline.",
  variants: { Items: ["Three", "Two", "Four"] },
  variantsSay: { Items: "Each tab can be edited through its exposed instance." },
  draw: ({ Items }) => row({ gap: 4 },
    rect({ name: "Baseline", h: 1, inset: [null, 8, 0, 8], fill: "line" }),
    ["Brief", "Proofs", "Files", "Notes"].slice(0, { Two: 2, Three: 3, Four: 4 }[Items]).map((Label, i) => use("Tab", { Label, Current: i === 1 ? "Yes" : "No", "Show count": i === 1 }, { name: `Tab ${i + 1}`, expose: true }))),
});
const sample = () => use("Tabs");
const current = () => use("Tab", { Current: "Yes", "Show count": true });
const pair = (a: string, b: string) => use("Tabs", { Items: "Two" }, { within: { "Tab 1": { Label: a }, "Tab 2": { Current: "Yes", Label: b, "Show count": false } } });

export default family({
  slug: "tabs",
  components: [tabs, tab],
  docs: {
    hero: { draw: sample, zoom: 4, says: "One line under the panel that's open." },
    use: ["Several views of one record", "A small set of pages with links when each has its own address"],
    instead: ["Two panels that need comparing belong side by side", "To change one value in a panel, use a segmented control"],
    anatomy: { draw: current, zoom: 5, parts: [
      { layer: "Label", name: "Panel name", says: "Keep each name brief and distinct.", side: "top" },
      { layer: "Total", name: "Count", says: "Optional. Useful when the number changes.", side: "top" },
      { layer: "Underline", name: "Current panel", says: "Spans the contents, with eight pixels clear at each end." },
    ] },
    measures: [{ name: "With count", draw: current, zoom: 3 }, { name: "Whole row", draw: sample, zoom: 1.5, notes: ["Leave 16 pixels before the panel. A coarse pointer gets 44 pixels of height."] }],
    looks: () => column({ gap: 16 }, sample(), use("Tab", { Current: "Yes", State: "Focus", "Show icon": true })),
    motion: [{ what: "Changing panel", time: "duration-spring-fast", ease: "spring", how: "The line travels to the new name and adjusts to its width. Keyboard changes are immediate." }],
    advice: [{ do: () => pair("Summary", "History"), dont: () => pair("Summary", "Delete order"), why: ["Each label names a place to look.", "An action belongs on a button."] }],
    scenes: [
      { name: "Proof log", says: "The number on the tab agrees with the visible records.", draw: () => column({ depth: "card", pad: 20, w: 360, gap: 16 }, text("Orchard catalogue", { size: "title" }), sample(), ["Cover", "Inside spread", "Colour chart"].map((name, i) => row({ name, w: "fill" }, text(name, { w: "fill" }), text(["14.20", "13.45", "11.05"][i], { figures: true, size: "small", color: "ink-3" })))) },
      { name: "Reading notes", says: "Two views can share one compact card.", draw: () => column({ depth: "card", pad: 20, gap: 16 }, pair("Details", "Notes"), text("Move the imprint to the back cover.")) },
    ],
    access: ["The selected tab names its panel. Tab moves into the content.", "When each tab is a link, mark the current page and keep the browser's usual link behaviour."],
    code: { react: '<Tabs label="Print job" items={panels} defaultValue="proofs" />', element: 'const tabs = document.createElement("bisel-tabs")\ntabs.label = "Print job"\ntabs.items = panels\ndocument.body.append(tabs)', native: '<Tabs label="Print job" items={panels} defaultValue="proofs" />' },
  },
});

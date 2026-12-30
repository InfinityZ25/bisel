import { component, family, swap, words, yes } from "../kit/define.ts";
import { column, icon, rect, row, text, use } from "../kit/el.ts";
import { answers, states } from "./choice.ts";

const sizes = ["Medium", "Small", "Large"] as const;
const metrics = { Medium: [32, 16, "small"], Small: [28, 14, "caption"], Large: [40, 18, "body"] } as const;
const segment = component({
  name: "Segment",
  says: "A choice inside the track. The current choice stands above it.",
  variants: { On: ["No", "Yes"], State: states, Size: sizes },
  variantsSay: { On: "One raised choice at a time.", State: "The focus ring sits inside the control.", Size: "Match the rest of the group." },
  across: ["State"],
  properties: { Label: words("Week", "A short, parallel label."), "Show label": yes(true, "Leave visible unless the symbol is familiar."), Icon: swap("calendar", "A symbol for this choice."), "Show icon": yes(false, "Put the symbol first.") },
  states: answers,
  draw: ({ On, Size, State }, p) => {
    const [h, pixels, size] = metrics[Size];
    const color = On === "Yes" || State === "Hover" || State === "Pressed" ? "ink" : "ink-2";
    return row({ h, pad: [0, 12], gap: 6, justify: "center", radius: "control", ...(On === "Yes" ? { depth: "raised" } : {}), ...(State === "Disabled" ? { opacity: "opacity/off" } : {}) },
      icon(p.Icon, { color, size: pixels, show: p["Show icon"] }), text(p.Label, { color, size, weight: "control", show: p["Show label"] }),
      State === "Focus" && rect({ name: "Focus", inset: 0, stroke: "focus", strokeW: 2, radius: "control" }));
  },
});
const options = ["Day", "Week", "Month", "Year"];
const strip = component({
  name: "Segmented",
  says: "One setting with a few short answers, all visible at once.",
  variants: { Options: ["Three", "Two", "Four"], Size: sizes },
  variantsSay: { Options: "Edit each exposed segment to name it and leave just one on.", Size: "Two pixels surround the raised face on every side." },
  draw: ({ Options, Size }) => row({ fill: "surface-3", radius: "control", pad: 2, shadows: [{ inset: true, y: 1, blur: 2, colour: "groove-shade" }, { inset: true, spread: 1, colour: "well-edge" }] },
    options.slice(0, { Two: 2, Three: 3, Four: 4 }[Options]).map((Label, i) => use("Segment", { Label, On: i === 1 ? "Yes" : "No", Size }, { name: `Segment ${i + 1}`, expose: true }))),
});
const sample = () => use("Segmented");
const pair = (a: string, b: string) => use("Segmented", { Options: "Two" }, { within: { "Segment 1": { Label: a }, "Segment 2": { Label: b } } });

export default family({
  slug: "segmented",
  components: [strip, segment],
  docs: {
    hero: { draw: sample, zoom: 4.5, says: "A single raised face slides along a shallow track." },
    use: ["The period of a chart", "A view or setting that changes in place"],
    instead: ["Tabs switch whole panels", "Longer choices with descriptions need a radio group"],
    anatomy: { draw: sample, parts: [
      { layer: "Segment 1", name: "Other option", says: "The label is quieter, with no raised face.", side: "top" },
      { layer: "Segment 2", name: "Selection", says: "A cut edge catches the light all the way round." },
      { layer: "Segment 3", name: "Next option", says: "Press it, drag to it or use the arrow keys.", side: "top" },
    ] },
    measures: [{ name: "Medium", draw: sample, zoom: 1.8 }, { name: "One segment", draw: () => use("Segment", { On: "Yes" }), zoom: 4, notes: ["A medium face is 32 pixels high in a 36 pixel control."] }],
    looks: () => column({ gap: 14 }, sample(), pair("List", "Grid")),
    motion: [{ what: "Sliding", time: "duration-spring-fast", ease: "spring", how: "A tap carries the raised face to the next label. During a drag it stays with the hand." }],
    advice: [{ do: () => pair("Day", "Week"), dont: () => pair("Day", "Show seven days"), why: ["Both labels answer the same question.", "The second sounds like an action and takes twice the room."] }],
    scenes: [
      { name: "Orders received", says: "Only the time span changes. The chart keeps its place.", draw: () => column({ depth: "card", pad: 20, gap: 20 }, row({ gap: 40 }, text("Orders", { size: "title" }), sample()), row({ gap: 8, align: "end" }, [32, 60, 48, 76, 84, 34, 22].map((h, i) => column({ name: options[0] + (i + 1), gap: 6, align: "center" }, rect({ w: 36, h, radius: "mark", fill: i === 4 ? "accent" : "accent-muted" }), text(["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"][i], { size: "caption", color: "ink-3" }))))) },
      { name: "Page setup", says: "A short choice leaves room for the question.", draw: () => row({ gap: 48, depth: "card", pad: 20 }, text("Orientation", { weight: "control" }), pair("Portrait", "Landscape")) },
    ],
    access: ["Name the group even if its question is out of view.", "Every icon alone needs a name. The selected option is read as a checked radio."],
    code: { react: '<Segmented label="Period" options={periods} defaultValue="week" />', element: 'const control = document.createElement("bisel-segmented")\ncontrol.label = "Period"\ncontrol.options = periods\ndocument.body.append(control)', native: '<Segmented label="Period" options={periods} defaultValue="week" />' },
  },
});

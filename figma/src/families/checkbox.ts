import { component, family, words, yes } from "../kit/define.ts";
import { column, rect, text, use } from "../kit/el.ts";
import { answers, choice, mark, states } from "./choice.ts";

const box = component({
  name: "Checkbox",
  says: "A choice you can make independently of the others.",
  variants: { On: ["No", "Yes", "Some"], State: states },
  variantsSay: { On: "Some stands for a mixture in a group of boxes.", State: "The edge answers the hand before release changes the mark." },
  across: ["On"],
  properties: {
    Label: words("Keep a proof", "What a tick includes."),
    "Show label": yes(true, "Turn off beside a row that already names the choice."),
    Description: words("We keep it for six weeks.", "A consequence the name leaves out."),
    "Show description": yes(true, "One more line under the label."),
  },
  states: answers,
  presses: [{ prop: "On", from: "No", to: "Yes", with: "spring-fast" }, { prop: "On", from: "Yes", to: "No" }, { prop: "On", from: "Some", to: "Yes" }],
  draw: ({ On, State }, p) => choice(false, On, State, p),
});
const check = (Label: string, On = "No", Description = "", State = "Rest") =>
  use("Checkbox", { Label, On, ...(Description ? { Description } : {}), State, "Show description": !!Description }, { name: Label });
const group = () => column({ name: "Sheets", gap: 12 }, check("All sheets", "Some"), column({ name: "Selection", pad: [0, 0, 0, 28], gap: 12 }, check("Plan", "Yes"), check("Sections"), check("Elevations", "Yes")));
const sample = () => use("Checkbox", { On: "Yes" });

export default family({
  slug: "checkbox",
  components: [box],
  docs: {
    hero: { draw: () => mark(false, "Yes", "Rest"), zoom: 11, lit: true, says: "A tick in two strokes. The short stroke arrives first." },
    use: ["Independent choices on a form", "A whole group with a mixture of ticks and empty boxes"],
    instead: ["A setting that takes effect at once can use a switch", "Use radios for exactly one answer"],
    anatomy: { draw: sample, parts: [
      { layer: "Box", name: "Box", says: "A square with a small radius leaves the circle to radios.", side: "top" },
      { layer: "Tick", name: "Tick", says: "The same two strokes straighten into a dash for some." },
      { layer: "Label", name: "Label", says: "A press here also changes the answer.", side: "top" },
      { layer: "Description", name: "Description", says: "What changes when this box is ticked." },
    ] },
    measures: [{ name: "Mixed", draw: () => mark(false, "Some", "Focus"), zoom: 8, notes: ["Allow 44 pixels under a finger, including space around the box."] }, { name: "With text", draw: sample, zoom: 1.6 }],
    looks: group,
    motion: [{ what: "Some to all", time: "duration-spring-fast", ease: "spring", how: "The two halves of the dash pivot at their join to form a tick." }],
    advice: [{ do: () => check("Print the cover", "Yes"), dont: () => check("Skip printing the cover", "No"), why: ["A tick includes the cover.", "An empty box and a negative verb make the answer hard to read."] }],
    scenes: [
      { name: "Preparing a set", says: "The parent reflects the sheets below it. One press adds the missing sheet.", draw: group },
      { name: "Print options", says: "A short explanation sits with the unavailable option.", draw: () => column({ w: 264, depth: "card", pad: 20, gap: 14 }, text("Proofs", { size: "title" }), sample(), check("Include trim marks", "Yes"), rect({ w: "fill", h: 1, fill: "line" }), check("Bind the set", "No", "Available from eight sheets.", "Disabled")) },
    ],
    keys: [["Space", "Changes the answer"], ["Tab", "Moves to the next available box"]],
    access: ["Give a box without visible text a name for a screen reader.", "A dash is read as mixed. An empty box is read as unchecked."],
    code: { react: '<Checkbox label="Keep a proof" defaultChecked />', element: '<bisel-checkbox label="Keep a proof" checked></bisel-checkbox>', native: '<Checkbox label="Keep a proof" defaultChecked />' },
  },
});

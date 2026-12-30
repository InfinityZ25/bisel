import { component, family, words, yes } from "../kit/define.ts";
import { column, row, text, use } from "../kit/el.ts";
import { answers, choice, mark, states } from "./choice.ts";

const radio = component({
  name: "Radio",
  says: "One answer in a group. Choosing another clears this one.",
  variants: { On: ["No", "Yes"], State: states },
  across: ["On"],
  variantsSay: { On: "One dot in the whole group.", State: "The focus ring marks the choice the keyboard will change." },
  properties: {
    Label: words("Uncoated", "One possible answer."),
    Description: words("A soft, absorbent sheet.", "How it differs from the rest."),
    "Show description": yes(true, "Add a line when the name needs it."),
  },
  states: answers,
  draw: ({ On, State }, p) => choice(true, On, State, p),
});
const options = [["Uncoated", "A soft, absorbent sheet."], ["Silk", "Crisp details with a low sheen."], ["Gloss", "Strong reflections in sunlight."]];
const group = component({
  name: "Radio group",
  says: "One question with two or three answers in view.",
  variants: { Items: ["Three", "Two"], Selected: ["First", "Second", "Third"] },
  variantsSay: { Items: "Keep the list short.", Selected: "Change this to move the dot between options." },
  skip: ({ Items, Selected }) => Items === "Two" && Selected === "Third",
  properties: { Label: words("Paper finish", "The question, once for the set.") },
  draw: ({ Items, Selected }, p) => column({ w: 240, gap: 8 }, text(p.Label, { weight: "control" }),
    options.slice(0, Items === "Three" ? 3 : 2).map(([Label, Description], i) => use("Radio", { Label, Description, On: ["First", "Second", "Third"][i] === Selected ? "Yes" : "No" }, { name: `Option ${i + 1}`, expose: true, w: "fill" }))),
});
const sample = () => use("Radio", { On: "Yes" });
const list = () => use("Radio group", { Selected: "Second" });
const paper = (Label: string, on: boolean) => use("Radio", { Label, On: on ? "Yes" : "No", "Show description": false }, { name: Label });
const delivery = (name: string, detail: string, on: boolean) => column({ name, w: 188, pad: 14, gap: 2, radius: "card", ...(on ? { fill: "accent-soft", stroke: "accent", strokeW: 2 } : { depth: "card" }) }, text(name, { weight: "control" }), text(detail, { w: "fill", color: "ink-2", size: "caption" }));

export default family({
  slug: "radio-group",
  components: [radio, group],
  docs: {
    hero: { draw: () => row({ gap: 10 }, mark(true, "No", "Rest"), mark(true, "Yes", "Rest"), mark(true, "No", "Rest")), zoom: 9, says: "One dot answers the question." },
    use: ["One answer from a short list", "Choices that need explanation before anyone can choose"],
    instead: ["A long list belongs in a select", "Use checkboxes when several answers can be true"],
    anatomy: { draw: sample, parts: [
      { layer: "Circle", name: "Circle", says: "The outline stays visible for every answer.", side: "top" },
      { layer: "Dot", name: "Dot", says: "A solid centre marks the chosen option." },
      { layer: "Label", name: "Answer", says: "Pressing the name selects it.", side: "top" },
      { layer: "Description", name: "Difference", says: "Give the same kind of detail for every option." },
    ] },
    measures: [{ name: "Chosen", draw: () => mark(true, "Yes", "Rest"), zoom: 9, notes: ["The dot measures 7 pixels inside a circle of 18."] }, { name: "The group", draw: list, zoom: 1.5 }],
    looks: list,
    motion: [{ what: "Choosing", time: "duration-spring-fast", ease: "spring", how: "The new dot grows from its centre while the previous one fades." }],
    advice: [{ do: () => column({ gap: 8 }, paper("Portrait", true), paper("Landscape", false)), dont: () => column({ gap: 8 }, paper("Printed copy", true), paper("Email copy", false)), why: ["One sheet has one orientation.", "A reader may want both copies. Allow two ticks."] }],
    scenes: [
      { name: "At the printer", says: "The finish is easier to choose when the qualities are side by side.", draw: () => column({ depth: "card", pad: 20 }, list()) },
      { name: "Collecting the order", says: "With cards the whole chosen answer takes the accent edge.", draw: () => column({ gap: 10 }, text("Delivery", { weight: "control" }), row({ gap: 8 }, delivery("Collect", "From our counter after four.", true), delivery("Courier", "Next working day, before six.", false))) },
    ],
    keys: [["Tab", "Enters the group at its chosen answer or leaves the group"], ["Arrows", "Choose another available option"]],
    access: ["Give the group a visible question. Screen readers announce it with the option.", "A finger can press the whole label. Keep at least 44 pixels for each row."],
    code: { react: '<RadioGroup label="Paper finish" options={papers} defaultValue="silk" />', element: 'const group = document.createElement("bisel-radio-group")\ngroup.label = "Paper finish"\ngroup.options = papers\ndocument.body.append(group)', native: '<RadioGroup label="Paper finish" options={papers} defaultValue="silk" />' },
  },
});

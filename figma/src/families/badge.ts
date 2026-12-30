import { component, family, swap, words, yes } from "../kit/define.ts";
import { column, ellipse, free, icon, path, row, spring, text, use } from "../kit/el.ts";

const tones = ["Neutral", "Accent", "Highlight", "Good", "Warn", "Bad"] as const;
function colours(tone: string) {
  const key = tone.toLowerCase();
  return tone === "Neutral"
    ? { fill: "surface-3", ink: "ink-2", dot: "ink-3" }
    : { fill: key + "-soft", ink: tone === "Accent" || tone === "Highlight" ? key + "-ink" : key, dot: key };
}
const badge = component({
  name: "Badge",
  says: "A few words that say where something stands.",
  variants: { Tone: tones, Size: ["Medium", "Small"] },
  variantsSay: { Tone: "Neutral for most states. Save the strong colours for news that changes what someone does.", Size: "Small fits next to a line of text." },
  properties: { Label: words("In print", "Name the state."), "Show dot": yes(false, "A glance at the colour before the words."), "Show icon": yes(false, "A mark instead of a dot."), Icon: swap("clock", "A familiar sign of the state.") },
  draw: ({ Tone, Size }, p) => {
    const { fill, dot, ink } = colours(Tone);
    const small = Size === "Small";
    return row({ fill, h: small ? 18 : 22, gap: small ? 4 : 6, pad: [0, small ? 6 : 8], radius: "control" },
      ellipse({ name: "Dot", w: 6, h: 6, fill: dot, show: p["Show dot"] }),
      icon(p.Icon, { color: ink, size: 14, show: p["Show icon"] }),
      text(p.Label, { size: small ? "micro" : "caption", color: ink, weight: "control" }));
  },
});
const count = component({
  name: "Count",
  says: "How many there are, beside their name.",
  variants: { Tone: tones },
  variantsSay: { Tone: "Use the accent when the count needs attention." },
  properties: { Label: words("12", "A short number.") },
  draw: ({ Tone }, p) => row({ h: 18, minW: 18, radius: "control", justify: "center", pad: [0, 6], fill: colours(Tone).fill }, text(p.Label, { size: "micro", color: colours(Tone).ink, weight: "control", figures: true })),
});
const tag = component({
  name: "Tag",
  says: "A word someone uses to file things.",
  variants: { Colour: ["Grey", "Brown", "Orange", "Yellow", "Green", "Blue", "Purple", "Pink", "Red"] },
  variantsSay: { Colour: "Keep the same colour for the same word everywhere." },
  properties: { Label: words("Proof", "The name of a category."), "Show remove": yes(false, "In a filter or editor where a tag can come off.") },
  draw: ({ Colour }, p) => {
    const fill = "tag-" + (Colour === "Grey" ? "gray" : Colour.toLowerCase());
    const color = fill + "-ink";
    return row({ fill, h: 22, pad: [0, 6], radius: "mark" }, text(p.Label, { color, size: "caption", weight: "control" }),
      row({ name: "Remove", w: 14, justify: "end", opacity: 60, show: p["Show remove"] }, icon("x", { color, size: 12, strong: true })));
  },
});
const stage = component({
  name: "Stage",
  says: "A compact record of how far one task has come.",
  variants: { Progress: ["Half", "None", "Quarter", "Three quarters", "Done"], Tone: ["Accent", "Neutral", "Highlight", "Good", "Warn", "Bad"] },
  variantsSay: { Progress: "A dashed circle starts the sequence. A tick closes it.", Tone: "Choose one colour across a list." },
  draw: ({ Progress, Tone }) => {
    const fill = colours(Tone).dot;
    const angle = { None: 0, Quarter: 90, Half: 180, "Three quarters": 270, Done: 360 }[Progress];
    return free({ w: 14, h: 14 },
      ellipse({ name: "Edge", at: [0.125, 0.125], w: 13.75, h: 13.75, stroke: fill, strokeW: 1.5, ...(angle === 0 ? { dash: [2.4, 1.45] } : {}) }),
      angle === 360 ? [ellipse({ name: "Done", w: 13, h: 13, at: [0.5, 0.5], fill }), path("M 4.2 7.2 L 6.2 9.2 L 9.9 5.2", { name: "Tick", stroke: "surface", strokeW: 1.75, cap: "ROUND" })]
        : angle > 0 && ellipse({ name: "Share", at: [3, 3], w: 8, h: 8, fill, arc: [-90, angle - 90, 0] }));
  },
});
const status = (Label = "In print", Tone = "Accent") => use("Badge", { Label, Tone, "Show dot": true }, { name: Label });
const order = (name: string, Progress: string, Label: string, Tone: string) => row({ name, w: "fill", gap: 10 }, use("Stage", { Progress, Tone }), text(name), spring(), status(Label, Tone));
const orders = () => column({ name: "Orders", w: 308, gap: 14 }, order("Folding maps", "Done", "Ready", "Good"), order("Exhibition guides", "Half", "In print", "Accent"), order("Price lists", "None", "Awaiting proof", "Neutral"));
const tags = () => row({ gap: 6 }, ...["Blue", "Orange", "Purple"].map((Colour, i) => use("Tag", { Label: ["Booklets", "Recycled stock", "A5"][i], Colour, "Show remove": true }, { name: Colour })));
export default family({
  slug: "badge",
  components: [badge, count, tag, stage],
  docs: {
    hero: { draw: () => status(), zoom: 9, says: "The state stays legible even without the dot." },
    use: ["A status beside a name", "Tags for filing, counts for lists and stages for work in hand"],
    instead: ["A badge has no action. To change a state, offer a button or a menu.", "A full sentence of news belongs in a notice"],
    anatomy: { draw: () => status(), zoom: 6, parts: [
      { layer: "Dot", name: "Dot", says: "Six pixels of colour. An icon can take its place.", side: "top" },
      { layer: "Label", name: "State", says: "The smallest number of words that still make sense." },
    ] },
    measures: [{ name: "Beside a title", draw: () => status() }, { name: "Beside a row", draw: () => use("Badge", { Size: "Small" }) }, { name: "Tag with remove", draw: () => use("Tag", { Colour: "Purple", "Show remove": true }) }],
    looks: orders,
    motion: [{ what: "Status changes", time: "duration-base", ease: "ease-out", how: "The dot and background take their new colour together as the words change." }],
    advice: [{ do: () => status("Awaiting proof", "Warn"), dont: () => status("Attention", "Warn"), why: ["The state tells the printer what's missing.", "The warning gives no reason to pause."] }],
    scenes: [{ name: "Print queue", says: "Each row can be read as a sentence.", draw: () => column({ depth: "card", pad: 20, gap: 16 }, row({ gap: 8 }, text("Afternoon run", { size: "title" }), use("Count", { Label: "3" })), orders()) }, { name: "Filtering an archive", says: "A straight edge separates removable categories from the rounded states.", draw: () => column({ gap: 10 }, text("Showing jobs with", { weight: "control" }), tags()) }],
    keys: [["Enter or Space", "Removes the tag when its cross has focus"]],
    access: ["Name each remove button for its tag.", "If a stage stands alone, give it a label. Beside the same status in words it can stay decorative."],
    code: { react: '<Badge tone="accent" dot>In print</Badge>', element: '<bisel-badge tone="accent" dot>In print</bisel-badge>', native: '<Badge tone="accent" dot>In print</Badge>' },
  },
});

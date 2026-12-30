import { component, family, words, yes } from "../kit/define.ts";
import { column, free, rect, row, text, use } from "../kit/el.ts";
import { answers, states } from "./choice.ts";
import { amounts } from "./reading.ts";

const shade = [{ inset: true, y: 1, blur: 1.5, colour: "groove-shade" }, { inset: true, spread: 1, colour: "groove-rim" }];
function rail(width: number, high: number, state: string, low?: number) {
  const held = state === "Pressed";
  const size = held ? 22 : 20;
  const height = held ? 8 : 6;
  // The thumb's centre stops one radius short of the end, even at full travel.
  const x = (value: number) => 10 + (width - 20) * value / 100;
  const start = low === undefined ? 0 : x(low);
  const thumb = (value: number, name: string) => row({ name, at: [x(value) - size / 2, 12 - size / 2], w: size, h: size, depth: "grip",
    ...(held ? { shadows: [{ spread: 5, colour: "accent-soft" }] } : {}),
    ...(state === "Hover" ? { stroke: "line-strong", strokeAlign: "OUTSIDE" } : {}) },
    state === "Focus" && rect({ name: "Focus", inset: -4, stroke: "focus", strokeW: 2, radius: "control" }));
  return free({ name: "Rail", w: width, h: 24 },
    free({ name: "Track", at: [0, 12 - height / 2], w: width, h: height, radius: "control", fill: "groove", clip: true, shadows: shade },
      rect({ name: "Fill", at: [start, 0], w: x(high) - start, h: height, fill: "accent" })),
    low !== undefined && thumb(low, "Lower thumb"), thumb(high, "Thumb"));
}
const slider = component({
  name: "Slider",
  says: "A number adjusted by feel, one step at a time or in a single sweep.",
  variants: { Full: amounts, State: states },
  across: ["State"],
  variantsSay: { Full: "Position along the track, in per cent.", State: "The thumb and the track grow a little while held." },
  states: answers,
  properties: { "Show label": yes(true, "Show the name and reading together."), Label: words("Opacity", "What the thumb changes."), Value: words("%", "The unit after the reading.") },
  draw: ({ Full, State }, p) => column({ w: 168, gap: 4, ...(State === "Disabled" ? { opacity: "opacity/off" } : {}) },
    row({ name: "Reading", w: "fill", show: p["Show label"] },
      text(p.Label, { size: "small", weight: "control", w: "fill", lines: 1 }), text(Full, { name: "Position", size: "small", figures: true }), text(p.Value, { size: "small" })),
    rail(168, Number(Full), State)),
});
const range = component({
  name: "Range slider",
  says: "A lower and upper bound. Only the interval between the thumbs takes the accent.",
  variants: { From: ["20", "0", "40"], To: ["80", "60", "100"] },
  variantsSay: { From: "Lower end of the interval in per cent.", To: "Upper end of the interval in per cent." },
  draw: ({ From, To }) => rail(244, Number(To), "Rest", Number(From)),
});
const fader = component({
  name: "Fader",
  says: "A standing slider with a metal cap and a line to read against the scale.",
  variants: { Full: amounts },
  variantsSay: { Full: "Read the centre of the cap from bottom to top." },
  draw: ({ Full }) => {
    const top = 140 * (1 - Number(Full) / 100);
    return free({ w: 44, h: 176 },
      [0, 37].map((x) => Array.from({ length: 11 }, (_, i) => rect({ name: `Mark ${x ? "right" : "left"} ${i}`, w: 7, h: 1, at: [x, 18 + i * 13.9], fill: "line-strong" }))),
      free({ name: "Slot", w: 6, h: 176, at: [19, 0], radius: "control", fill: "groove", clip: true, shadows: shade },
        rect({ name: "Fill", w: 6, h: 158 - top, at: [0, top + 18], fill: "accent" })),
      free({ name: "Cap", w: 28, h: 36, at: [8, top], radius: 6, stroke: "metal-ring", strokeAlign: "OUTSIDE", fill: { linear: 180, stops: [[0, "metal-high"], [0.46, "metal"], [0.54, "metal-low"], [1, "metal-face"]] }, shadows: [{ y: 2, blur: 4, colour: "groove-shade" }, { inset: true, y: 1, colour: "bevel-light" }] },
        rect({ name: "Index", at: [0, 17], h: 2, w: 28, fill: "accent" })));
  },
});
const sample = () => use("Slider");
const level = (Label: string, Full: string) => use("Slider", { Label, Full }, { name: Label });
const mixing = () => row({ gap: 20 }, ["Keys", "Bass", "Voice", "Room"].map((name, i) => column({ name, gap: 12, align: "center" }, use("Fader", { Full: ["60", "40", "80", "20"][i] }), text(name, { size: "caption", color: "ink-2" }))));
export default family({
  slug: "slider",
  components: [slider, range, fader],
  docs: {
    hero: { draw: () => rail(168, 60, "Pressed"), zoom: 5.5, says: "The track deepens under the hand. Let go and the thumb settles." },
    use: ["Adjusting a setting while seeing or hearing the result", "Choosing an interval with two ends"],
    instead: ["Use a number field when the exact figure matters", "For a value nobody can edit, use a meter"],
    anatomy: { draw: sample, zoom: 4, parts: [
      { layer: "Label", name: "Name", says: "The setting being adjusted.", side: "top" },
      { layer: "Position", name: "Reading", says: "Give the value a unit.", side: "top" },
      { layer: "Fill", name: "Filled length", says: "Runs to the centre of the thumb." },
      { layer: "Thumb", name: "Thumb", says: "The light face belongs to the part you can move." },
    ] },
    measures: [{ name: "At rest", draw: sample, zoom: 2, notes: ["The grip measures 20 pixels. The groove underneath it measures 6."] }, { name: "Two ends", draw: () => use("Range slider"), zoom: 1.5 }, { name: "Metal cap", draw: () => use("Fader"), zoom: 1.5 }],
    looks: () => column({ gap: 12 }, sample(), use("Slider", { Label: "Grain", Full: "20", State: "Focus" })),
    motion: [{ what: "Taking hold", time: "duration-press", ease: "ease-out", how: "The grip grows by a tenth. The track deepens to eight pixels." }],
    advice: [{ do: () => level("Opacity", "60"), dont: () => level("Tax rate", "20"), why: ["The change is visible in the image.", "A financial rate needs an exact number."] }],
    scenes: [
      { name: "Print preview", says: "A reading beside the name stays visible while the thumb is covered.", draw: () => column({ gap: 16, depth: "card", pad: 20 }, text("Texture", { size: "title" }), level("Grain", "20"), level("Opacity", "80")) },
      { name: "The mixing desk", says: "Each cap crosses the same scale. The line shows the reading.", draw: () => row({ depth: "card", pad: 24 }, mixing()) },
    ],
    access: ["Name both ends of a range separately.", "Allow an arrow key or a tap on the track to do what dragging does. Say the unit with the value."],
    code: { react: '<Slider aria-label="Opacity" defaultValue={60} />', element: '<bisel-slider aria-label="Opacity" value="60"></bisel-slider>', native: '<Slider aria-label="Opacity" defaultValue={60} />' },
  },
});

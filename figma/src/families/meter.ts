import { arcPath } from "../../../src/lib/ring.ts";
import { component, family, type PropRef } from "../kit/define.ts";
import { column, ellipse, free, path, rect, row, text, use } from "../kit/el.ts";
import { amounts, heading, properties, tones } from "./reading.ts";

function ring(full: string, fill: string, p: Record<string, PropRef>) {
  // Same 128 px dial as Meter. Its arc is measured along the middle of the 11 px band.
  const middle = 56;
  return column({ w: 128, align: "center", gap: 8 },
    free({ name: "Ring", w: 128, h: 128 },
      ellipse({ name: "Rail", w: 127, h: 127, at: [0.5, 0.5], fill: "surface-3", arc: [0, 360, 97 / 127], stroke: "well-edge", strokeW: 1, strokeAlign: "CENTER" }),
      full !== "0" && path(arcPath(0, 2 * Math.PI * middle * Number(full) / 100, middle, 11, 5.5, 5.5), { name: "Fill", at: [64, 64], fill }),
      column({ name: "Reading", w: 86, h: 86, at: [21, 21], align: "center", justify: "center" }, text(full + "%", { name: "Share", size: "heading", weight: "title", figures: true }), text(p.Value, { size: "caption", show: p["Show total"], color: "ink-3" }))),
    text(p.Label, { size: "small", color: "ink-2", w: "fill", align: "center", show: p["Show label"] }));
}
const meter = component({
  name: "Meter",
  says: "A quantity within a known capacity. It can rise or fall.",
  variants: { Shape: ["Bar", "Ring"], Tone: tones, Full: amounts },
  across: ["Shape"],
  variantsSay: { Shape: "Bars compare well in rows. A ring makes room for a figure inside.", Tone: "Use a warning only where a threshold matters.", Full: "Percentage of capacity. The reading follows the shape." },
  properties: properties("Storage", "of 50 GB"),
  draw: ({ Shape, Tone, Full }, p) => {
    const fill = Tone === "Accent" ? "chart-1" : Tone.toLowerCase();
    if (Shape === "Ring") return ring(Full, fill, p);
    return column({ w: 244, gap: 8 }, heading(p, Full),
      free({ name: "Rail", w: "fill", h: 12, fill: "surface-3", radius: "control", shadows: [{ inset: true, spread: 1, colour: "well-edge" }, { inset: true, y: 1, blur: 1.5, colour: "groove-shade" }] },
        Full !== "0" && rect({ name: "Fill", at: [2, 2], w: 240 * Number(Full) / 100, h: 8, fill, radius: "control", pin: ["SCALE", "MIN"] })));
  },
});
const sample = () => use("Meter");
const round = () => use("Meter", { Shape: "Ring", "Show label": false });
const storage = (Label: string, Full: string, Tone = "Accent") => use("Meter", { Label, Full, Tone }, { name: Label });
const breakdown = () => column({ gap: 16 }, storage("Photographs", "80"), storage("Sketches", "40"), storage("Proofs", "20"));
export default family({
  slug: "meter",
  components: [meter],
  docs: {
    hero: { draw: round, zoom: 2.7, says: "A two-pixel margin follows the fill all the way round." },
    use: ["Storage taken out of a fixed allowance", "How full several containers are on the same scale"],
    instead: ["Progress shows a job moving towards completion", "A figure without a maximum belongs in a stat"],
    anatomy: { draw: sample, zoom: 2.6, parts: [
      { layer: "Label", name: "Quantity", says: "What the capacity is for.", side: "top" },
      { layer: "Share", name: "Reading", says: "The amount in use as a share of the whole.", side: "top" },
      { layer: "Fill", name: "Used", says: "The coloured part sits inside the rail." },
      { layer: "Rail", name: "Capacity", says: "The full length corresponds to the maximum." },
    ] },
    measures: [{ name: "Bar", draw: sample, zoom: 1.5, notes: ["An 8 pixel fill sits in a 12 pixel groove."] }, { name: "Ring", draw: round, zoom: 2, notes: ["The band measures 11 pixels at the standard diameter of 128."] }],
    looks: breakdown,
    motion: [{ what: "Quantity changes", time: "duration-spring", ease: "spring", how: "Each part moves to its new share as the number changes. Adjacent parts keep a gap." }],
    advice: [{ do: () => storage("Proofs on disk", "60"), dont: () => storage("Printing proofs", "60"), why: ["Disk space has a fixed capacity and can be freed.", "A print run is a task. Show its progress instead."] }],
    scenes: [
      { name: "Archive volumes", says: "Three equal allowances, compared on the same scale.", draw: () => column({ depth: "card", gap: 16, pad: 20 }, text("50 GB per volume", { size: "title" }), breakdown()) },
      { name: "Space running low", says: "State the limit and the remedy alongside the colour.", draw: () => row({ depth: "card", pad: 20, gap: 20 }, use("Meter", { Shape: "Ring", Full: "80", Tone: "Warn", "Show label": false, "Show total": true }), column({ gap: 4 }, text("10 GB left", { size: "title" }), text("Archive old proofs to make room.", { size: "small", color: "ink-2" }))) },
    ],
    keys: [["Tab", "Passes over the meter. Keep its reading available without having to focus it."]],
    access: ["Supply a name even if the label is hidden.", "A meter reports its amount and range. Describe each part in words when a bar is split."],
    code: { react: '<Meter label="Storage" value={30} max={50} detailed />', element: '<bisel-meter label="Storage" value="30" max="50" detailed></bisel-meter>', native: '<Meter label="Storage" value={30} max={50} detailed />' },
  },
});

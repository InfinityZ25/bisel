import { component, family } from "../kit/define.ts";
import { column, ellipse, free, rect, row, slot, text, use } from "../kit/el.ts";
import { amounts, heading, properties, tones } from "./reading.ts";

const progress = component({
  name: "Progress",
  says: "How much of a job is done. A moving piece stands in when the total is unknown.",
  variants: { Tone: tones, Full: [...amounts, "Unknown"] },
  across: ["Tone"],
  variantsSay: { Tone: "The usual accent becomes green at completion.", Full: "Sets the bar and its reading. Unknown leaves out the percentage." },
  properties: properties("Packing files", "of 20 files"),
  draw: ({ Tone, Full }, p) => {
    const done = Full === "100" && Tone === "Accent";
    const moving = Full === "Unknown";
    return column({ w: 220, gap: 6 }, heading(p, Full, done),
      free({ name: "Track", w: "fill", h: 6, clip: true, fill: "surface-3", radius: "control", shadows: [{ inset: true, y: 1, blur: 1.5, colour: "groove-shade" }] },
        Full !== "0" && rect({ name: "Bar", w: moving ? 88 : 220 * Number(Full) / 100, h: 6, at: [moving ? 66 : 0, 0], radius: "control", fill: done ? "good" : Tone.toLowerCase(), pin: ["SCALE", "MIN"] })));
  },
});
const spinner = component({
  name: "Spinner",
  says: "A short wait where space is tight. It stands still in the design.",
  draw: () => free({ w: 16, h: 16 },
    ellipse({ name: "Circle", at: [0.875, 0.875], w: 14.25, h: 14.25, arc: [0, 360, 10.75 / 14.25], fill: "ink", opacity: 20 }),
    ellipse({ name: "Quarter", at: [0.875, 0.875], w: 14.25, h: 14.25, arc: [-90, 0, 10.75 / 14.25], fill: "ink" })),
});
const skeleton = component({
  name: "Skeleton",
  says: "Space reserved for lines of text.",
  variants: { Lines: ["Three", "Two", "One"] },
  variantsSay: { Lines: "Approximate the space the words will take." },
  draw: ({ Lines }) => {
    const n = { Three: 3, Two: 2, One: 1 }[Lines];
    return column({ w: 240, gap: 10 }, Array.from({ length: n }, (_, i) => rect({ name: `Line ${i + 1}`, w: 2.4 * (i === n - 1 && n > 1 ? 62 : 96 - (i * 7) % 15), h: 12, radius: "mark", fill: "surface-3" })));
  },
});
const placeholder = component({
  name: "Placeholder",
  says: "The space where a piece of content is about to appear.",
  variants: { Ready: ["No", "Yes"] },
  variantsSay: { Ready: "Change to Yes and put the real content in its place." },
  draw: ({ Ready }) => column({ w: 240 }, Ready === "No" ? use("Skeleton", {}, { expose: true }) : slot("Content", { w: "fill", says: "The text or other content that has arrived." }, text("Files are kept for seven days. Save a copy before the link expires.", { w: "fill" }))),
});
const sample = () => use("Progress");
const queued = (Label: string, Full: string) => use("Progress", { Label, Full }, { name: Label });
const queue = () => column({ gap: 16 }, queued("Cover", "100"), queued("Pages", "60"), queued("Index", "Unknown"));
export default family({
  slug: "progress",
  components: [progress, spinner, skeleton, placeholder],
  docs: {
    hero: { draw: sample, zoom: 4, says: "What the app is doing, and how far it has got." },
    use: ["A task with a known or an unknown end", "Reserving space for slow content"],
    instead: ["Use a meter for storage already in use", "A task that finishes at once needs only its result"],
    anatomy: { draw: sample, zoom: 3, parts: [
      { layer: "Label", name: "Task", says: "Name what's happening.", side: "top" },
      { layer: "Share", name: "Reading", says: "A number only when it can be measured.", side: "top" },
      { layer: "Bar", name: "Completed work", says: "Starts at the leading edge for a known amount." },
      { layer: "Track", name: "Whole job", says: "Stays put through the last step." },
    ] },
    measures: [{ name: "Detailed", draw: sample, zoom: 1.7 }, { name: "Spinner", draw: () => use("Spinner"), zoom: 9 }],
    looks: queue,
    motion: [{ what: "The total arrives", time: "duration-spring", ease: "spring", how: "The moving piece becomes the measured bar. Its two ends settle from where they were." }],
    advice: [{ do: () => queued("Checking links", "Unknown"), dont: () => queued("Checking links", "0"), why: ["Show activity while the total is unknown.", "Zero suggests nothing has started."] }],
    scenes: [
      { name: "Exporting a book", says: "Separate jobs can be at different stages.", draw: () => column({ depth: "card", pad: 20, gap: 16 }, text("Export", { size: "title" }), queue()) },
      { name: "Waiting for notes", says: "The final line is shorter. The area below stays in place.", draw: () => column({ depth: "card", pad: 20, gap: 16 }, row({ gap: 8 }, use("Spinner"), text("Reading notes", { weight: "control" })), use("Placeholder")) },
    ],
    keys: [["Tab", "Moves past a progress bar to the next control, such as Cancel"]],
    access: ["Name a progress bar even when its reading is hidden.", "Leave the current value unset for an unknown wait. Keep skeleton shapes out of the reading order."],
    code: { react: '<Progress label="Packing files" value={12} max={20} detailed />', element: '<bisel-progress label="Packing files" value="12" max="20" detailed></bisel-progress>', native: '<Progress label="Packing files" value={12} max={20} detailed />' },
  },
});

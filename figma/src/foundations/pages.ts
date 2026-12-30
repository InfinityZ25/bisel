/* The pages about what everything stands on, and the first ones someone opens. */
import { colours, numbers, times } from "../data/tokens.ts";
import { moves, settled, springs } from "../data/motion.ts";
import { type as sizes } from "../data/styles.ts";
import { icons } from "../data/icons.ts";
import { type Box, type El, type TextSaid, column, ellipse, free, icon, line, path, rect, row, text, there, use, zoomed } from "../kit/el.ts";
import { file, round } from "../kit/file.ts";
import { depths, faces } from "../data/styles.ts";
import { parts } from "../docs/parts.ts";
import { REST, curve, page, panel, part, stage, wide } from "../docs/page.ts";
import { moved } from "../kit/path.ts";
import type { Layout } from "../pages.ts";
import { FEATHER, FONT, LUCIDE } from "./licences.ts";

const header = (Title: string, About: string, Address = "component.jcedeno.us/docs/style", Group = "Foundations") => use(".Header", { Group, Title, About, Address }, { w: "fill" });
const small = (words: string, how: TextSaid = {}) => text(words, { size: "small", color: "ink-2", w: "fill", ...how });
const code = (words: string, how: TextSaid = {}) => text(words, { size: "caption", mono: true, color: "ink-3", ...how });
/** A list, a line over each. */
const lined = (name: string, ...kids: El[]) => row({ name, w: "fill", gap: 24, pad: [14, 0], stroke: "line", strokeW: [1, 0, 0, 0] }, ...kids);

// --- Colour ---

/** OKLCH as sRGB, drawn in where the screen has no such colour. */
function hexOf(l: number, c: number, h: number): string {
  for (let chroma = c; ; chroma -= 0.004) {
    const [a, b] = [chroma * Math.cos((h * Math.PI) / 180), chroma * Math.sin((h * Math.PI) / 180)];
    const [x, y, z] = [(l + 0.3963377774 * a + 0.2158037573 * b) ** 3, (l - 0.1055613458 * a - 0.0638541728 * b) ** 3, (l - 0.0894841775 * a - 1.291485548 * b) ** 3];
    const all = [4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z];
    if (chroma > 0.004 && all.some((v) => v < -0.001 || v > 1.001)) continue;
    return `#${all.map((v) => Math.round(255 * Math.min(1, Math.max(0, v <= 0.0031308 ? 12.92 * v : 1.055 * Math.max(0, v) ** (1 / 2.4) - 0.055))).toString(16).padStart(2, "0")).join("")}ff`;
  }
}

/** The wheel, with the three colours where their angles put them. */
function wheel(): El {
  const [R, wide, many] = [168, 40, 90];
  const at = (hue: number, r: number): [number, number] => [R + r * Math.cos(((hue - 90) * Math.PI) / 180), R + r * Math.sin(((hue - 90) * Math.PI) / 180)];
  const mark = (hue: number, colour: string, big: boolean) => {
    const size = big ? 52 : 38;
    const [x, y] = at(hue, R - wide / 2);
    return [
      line([R, R], at(hue, R - wide - 6), { name: `To ${colour}`, stroke: "ink-3", strokeW: 1.5, at: [0, 0] }),
      row({ name: colour, w: size, h: size, at: [x - size / 2, y - size / 2], justify: "center", depth: "grip" }, ellipse({ name: "Colour", w: size - 14, h: size - 14, fill: colour })),
    ];
  };
  return free(
    { name: "Wheel", w: R * 2, h: R * 2 },
    ...Array.from({ length: many }, (_, i) => ellipse({ name: `Hue ${(i * 360) / many}`, w: R * 2, h: R * 2, at: [0, 0], fill: { hex: hexOf(0.7, 0.13, (i * 360) / many) }, arc: [(i * 360) / many - 90 - 180 / many, (i * 360) / many - 90 + 180 / many + 0.4, 1 - wide / R] })),
    ...mark(301, "highlight", false),
    ...mark(61, "third", false),
    ...mark(241, "accent", true),
    ellipse({ name: "Middle", w: 7, h: 7, at: [R - 3.5, R - 3.5], fill: "ink" }),
  );
}
const turned = (token: string, name: string, words: string) => row({ name, w: 300, gap: 14, align: "start" }, ellipse({ name: "Colour", w: 14, h: 14, fill: token }), column({ name: "Words", w: "fill", gap: 2 }, text(name, { weight: "title", w: "fill" }), text(words, { size: "small", color: "ink-3", w: "fill" })));

/** As people paste it. */
function hexIn(name: string, scheme: "light" | "dark") {
  const { r, g, b, a } = file.colours.get(name)!.values[scheme];
  return `#${[r, g, b, ...(a < 0.999 ? [a] : [])].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`;
}
/** By day on the left and by night on the right, each with its own variable. */
const swatch = (name: string, w = 64, h = 44) =>
  row(
    { name: "Swatch", w, h, radius: "item", clip: true, stroke: "line-strong" },
    rect({ name: "Light", w: w / 2, h, fill: name }),
    free({ name: "In the dark", scheme: "dark", w: w / 2, h }, rect({ name: "Dark", w: w / 2, h, fill: name })),
  );
const swatches = (folder: string, only?: (name: string) => boolean) =>
  row(
    { name: folder, w: "fill", gap: 24, lines: 20, wrap: true, align: "start" },
    ...colours.filter((one) => one.folder === folder && !one.own && (!only || only(one.name))).map(({ name, says }) => row({ name, w: (REST - 24) / 2, gap: 14, align: "start" }, swatch(name), column({ name: "Words", w: "fill", gap: 0 }, text(name, { weight: "control", w: "fill" }), small(says), code(`${hexIn(name, "light")}  ${hexIn(name, "dark")}`)))),
  );
const strip = (from: string, count: number, says: string) => column({ name: from, w: "fill", gap: 8 }, row({ name: "Colours", w: "fill", gap: 0, radius: "item", clip: true }, ...Array.from({ length: count }, (_, i) => rect({ name: `${from}-${i + 1}`, w: "fill", h: 48, fill: `${from}-${i + 1}` }))), row({ name: "Words", w: "fill", gap: 12 }, text(`${from}-1 to ${from}-${count}`, { weight: "control" }), small(says)));

/** WCAG's contrast, from the values that are in the file. */
function contrast(ink: string, ground: string, scheme: "light" | "dark") {
  const light = (token: string) => {
    const { r, g, b } = file.colours.get(token)!.values[scheme];
    const [x, y, z] = [r, g, b].map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  };
  const [a, b] = [light(ink), light(ground)];
  return Math.floor(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 10) / 10;
}
const inks = ["ink", "ink-2", "ink-3", "accent-ink"];
const grounds = ["canvas", "surface", "surface-2", "surface-3", "well"];
const contrasts = (scheme: "light" | "dark") =>
  column(
    { name: scheme === "light" ? "By day" : "By night", scheme, w: "fill", fill: "canvas", stroke: "line", radius: "well", pad: 16, gap: 8 },
    ...grounds.map((ground) => row({ name: ground, w: "fill", gap: 0, pad: [10, 14], radius: "item", fill: ground }, code(ground, { w: 84 }), ...inks.map((ink) => row({ name: ink, w: "fill", justify: "end" }, text(`Aa ${contrast(ink, ground, scheme)}`, { size: "small", weight: "control", color: ink }))))),
  );

export const colour = () =>
  page(
    header("Colour", "One colour, and the rest by angles. Warm paper by day, near black by night, and every ink can be read on every surface.", "component.jcedeno.us/themes"),
    stage(row({ name: "One colour, and two more", gap: 88 }, wheel(), column({ name: "Which", gap: 28 }, turned("accent", "The main colour, at 241°", "Selected, current, or do this. Never decoration."), turned("highlight", "The highlight, 60° on", "Look here: what a search matched, something new."), turned("third", "The third, 180° on", "For charts and small marks, when two aren't enough."))), { zoom: 1, h: 480 }),
    part("Sixty, thirty, ten", "If a view looks loud, count.", row({ name: "Shares", w: "fill", h: 132, gap: 0, radius: "well", clip: true, stroke: "line" }, ...([["Page and surfaces", 60, "canvas", "ink-2"], ["Ink and lines", 30, "ink", "canvas"], ["Colour", 10, "accent", "on-accent"]] as const).map(([name, share, fill, ink]) => column({ name, w: (REST * share) / 100, h: 132, pad: [16, 16], justify: "end", fill }, text(String(share), { size: "heading", color: ink }), share > 20 ? text(name, { size: "small", color: ink }) : null)))),
    part("Surfaces", "By day on the left of each, and by night on the right. The name is the token's own.", swatches("Surface")),
    part("Ink", "Three steps, and there's no fourth. Each number is its contrast, and 4.5 is the least words may have.", swatches("Ink"), row({ name: "Contrast", w: "fill", gap: 24, align: "start" }, contrasts("light"), contrasts("dark"))),
    part("The accent", "It means selected, current, or do this.", swatches("Accent")),
    part("Highlight and third", "The same colour, turned round the wheel. Change one and they come along.", swatches("Highlight")),
    part("Good, warn and bad", "Always beside a word or an icon. They don't turn with the wheel.", swatches("State")),
    part("Tags", "Nine that belong to whoever uses the app, and mean what they decide.", row({ name: "Tags", w: "fill", gap: 12, lines: 12, wrap: true }, ...["gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red"].map((tone) => row({ name: tone, h: 22, pad: [0, 8], radius: "mark", fill: `tag-${tone}` }, text(tone[0]!.toUpperCase() + tone.slice(1), { size: "caption", weight: "control", color: `tag-${tone}-ink` })))), row({ name: "Tags in the dark", scheme: "dark", w: "fill", gap: 12, pad: 16, lines: 12, wrap: true, fill: "canvas", radius: "card" }, ...["gray", "brown", "orange", "yellow", "green", "blue", "purple", "pink", "red"].map((tone) => row({ name: tone, h: 22, pad: [0, 8], radius: "mark", fill: `tag-${tone}` }, text(tone[0]!.toUpperCase() + tone.slice(1), { size: "caption", weight: "control", color: `tag-${tone}-ink` }))))),
    part("In charts", "Kinds tell things apart, the ramp says how much, and the split goes from one thing to its opposite.", strip("kind", 8, "Always in this order. One's light and the next dark, so neighbours are told apart without seeing their hue."), strip("ramp", 7, "From next to nothing to the most. What's near nothing is near the surface."), strip("split", 7, "Through neither, in the middle.")),
  );

// --- Type ---

const SAMPLES: Record<string, string> = { display: "Alder dining table", heading: "$2,480.00", title: "What the piece is made of", body: "Oiled, with the knot at the left end kept.", small: "Promised for 19 February", caption: "Three drawings", micro: "Home" };
export const type = () =>
  page(
    header("Type", "Seven sizes of Geist, from 28 pixels to 11. Two weights do nearly everything."),
    stage(text("Aa Gg 142", { size: "display", color: "ink" }), { zoom: 5.4, h: 420, says: "Geist, at more than five times the size of a page's title." }),
    part("Seven sizes", "There's one for each job, and no other.", column({ name: "Sizes", w: "fill" }, ...sizes.map(({ name, size, line: leading, says }) => lined(name, code(name, { w: 80 }), text(SAMPLES[name]!, { size: name, w: "fill" }), text(`${size} on ${leading}`, { size: "small", color: "ink-2", w: 80 }), text(says, { size: "small", color: "ink-3", w: 260 }))))),
    part("Weights", "400 for what's read, 500 for controls and labels, 600 for titles and figures.", row({ name: "Weights", w: "fill", gap: 24 }, ...([["Regular", "text", "Running text"], ["Medium", "control", "Controls and labels"], ["SemiBold", "title", "Titles and figures"]] as const).map(([name, weight, says]) => panel({ name, pad: 28, gap: 6, align: "start" }, text("Pilar Soto", { size: "display", weight }), text(name, { weight: "control" }), small(says))))),
    part(
      "Figures",
      "What stands under each other lines up, and amounts are at the end of the row.",
      panel(
        { name: "Amounts", pad: [28, 32], align: "start" },
        column({ name: "List", w: "fill" }, ...([["Timber", "1,140.00"], ["Hours", "1,111.50"], ["Oil and felt", "228.50"]] as const).map(([what, much], i) => row({ name: what, w: "fill", pad: [8, 0], ...(i ? { stroke: "line", strokeW: [1, 0, 0, 0] as [number, number, number, number] } : {}) }, text(what, { color: "ink-2", w: "fill" }), text(much, { figures: true })))),
      ),
      small("The styles called Figures are for these. Tabular numbers can't be turned on by a plugin: open each of those styles once and turn them on, under Details."),
    ),
    part("Rules", undefined, column({ name: "Rules", w: "fill", gap: 12 }, ...["Sentence case. No capitals for decoration, and no small words spaced out over a title.", "Under a finger, text in a field is 16 pixels, or an iPhone zooms the page.", "Code and what's copied from it are in Geist Mono, at the same sizes."].map((Words, i) => use(".Point", { Mark: "Plain", Words }, { name: `Rule ${i + 1}`, w: "fill" })))),
  );

// --- Corners and space ---

/** One corner of a well with a card in it, so large that their centre can be seen to be one. */
function corners(): El {
  const by = 7;
  const [W, H, gap, outer, inner] = [420, 250, 10 * by, 24 * by, 14 * by];
  const arc = (r: number, x: number, y: number) => `M ${x} ${y + H} L ${x} ${y + r} C ${x} ${round(y + r * 0.4477)} ${round(x + r * 0.4477)} ${y} ${x + r} ${y} L ${x + W} ${y}`;
  const c = outer;
  const reach = round(c - outer * Math.SQRT1_2);
  return free(
    { name: "One centre", w: W, h: H, clip: true },
    path(`${arc(outer, 1, 1)} L ${W + 40} ${H + 40} L 1 ${H + 40} Z`, { name: "Well", at: [0, 0], fill: "surface-3", stroke: "line-field", strokeW: 1.5 }),
    path(`${arc(inner, gap, gap)} L ${W + 40} ${H + 40} L ${gap} ${H + 40} Z`, { name: "Card", at: [0, 0], fill: "surface", stroke: "line-field", strokeW: 1.5 }),
    ellipse({ name: "Round 24", w: outer * 2, h: outer * 2, at: [c - outer, c - outer], stroke: "accent-ink", strokeW: 1, dash: [3, 5] }),
    ellipse({ name: "Round 14", w: inner * 2, h: inner * 2, at: [c - inner, c - inner], stroke: "accent-ink", strokeW: 1, dash: [3, 5] }),
    line([c, c], [reach, reach], { name: "To the edge", at: [0, 0], stroke: "accent-ink", strokeW: 2 }),
    ellipse({ name: "Centre", w: 9, h: 9, at: [c - 4.5, c - 4.5], fill: "accent-ink" }),
    text("14 inside, 24 outside", { size: "title", at: [c + 18, c - 12] }),
    line([W - 60, 2], [W - 60, gap - 1], { name: "Between", at: [0, 0], stroke: "accent-ink", strokeW: 2 }),
    text("10", { size: "title", at: [W - 48, gap / 2 - 12] }),
  );
}

export const space = () =>
  page(
    header("Corners and space", "An outer corner is the inner one plus the space between them, so both are drawn from the same centre."),
    stage(corners(), { zoom: 1.3, h: 440, says: "A card in a well, at nine times their size." }),
    part("Corners", "Six that belong together, and round ends for what's pressed and typed in.", row({ name: "Corners", w: "fill", gap: 16, lines: 16, wrap: true, align: "start" }, ...numbers.filter(({ name }) => name.startsWith("corner/")).map(({ name, value, says }) => column({ name, w: (REST - 48) / 4, gap: 10 }, free({ name: "Drawing", w: (REST - 48) / 4, h: 108, clip: true }, rect({ name: "Corner", at: [1, 1], w: 320, h: name === "corner/control" ? 72 : 220, fill: "surface", stroke: "line-field", strokeW: 1.5, radius: name.slice(7) })), column({ name: "Words", w: "fill", gap: 0 }, row({ name: "Name", w: "fill", justify: "between" }, text(name.slice(7), { weight: "control" }), text(value > 500 ? "Round" : String(value), { size: "small", weight: "title", color: "highlight-ink" })), text(says, { size: "small", color: "ink-2", w: "fill" })))))),
    part("Space", "Steps of four, with twos in between for what's small. The number is in pixels.", column({ name: "Spaces", w: "fill" }, ...numbers.filter(({ name, value }) => name.startsWith("space/") && value > 0).map(({ name, value }) => row({ name, w: "fill", h: 32, gap: 24, stroke: "line", strokeW: [1, 0, 0, 0] }, code(name, { w: 100 }), rect({ name: "Space", w: value, h: 12, fill: "highlight" }))))),
    part("How tall things are", "A button and a field of the same size stand level. Under a finger none is less than 44.", column({ name: "Heights", w: "fill" }, ...numbers.filter(({ name }) => name.startsWith("control/")).map(({ name, value, finger, says }) => lined(name, code(name, { w: 100 }), row({ name: "With a mouse", w: 170 }, row({ name: "Control", w: 120, h: name, justify: "center", depth: "raised" }, text(String(value), { size: "small", weight: "control" }))), row({ name: "Under a finger", w: 170 }, row({ name: "Control", w: 120, h: finger!, justify: "center", depth: "raised" }, text(String(finger), { size: "small", weight: "control" }))), small(says))))),
    part("The focus", "Two pixels, two away. It never fades in, and it's never left out.", panel({ name: "Drawing", pad: 56 }, zoomed(3, row({ name: "A button with the keyboard on it", h: "control/md", pad: [0, 16], depth: "raised-focus" }, text("Save draft", { weight: "control" }))))),
  );

// --- Depth and edge ---

const LAYERS: [name: string, says: string][] = [["Face", "The material, and nothing else yet."], ["Shade", "A little darker towards the bottom."], ["Light", "One bright pixel along the top."], ["Rim", "A fainter line just inside the edge."], ["Cut", "The dark hairline round it."], ["Shadow", "What it casts on the page."]];
/** A button with only the first so many of its layers. */
function built(count: number): El {
  const has = (name: string) => LAYERS.findIndex(([one]) => one === name) < count;
  return row(
    {
      name: `With ${LAYERS[count - 1]![0].toLowerCase()}`, h: 36, pad: [0, 16], radius: "control",
      fill: has("Shade") ? { face: "raised" } : "control",
      shadows: [...(has("Cut") ? [{ inset: true, spread: 1, colour: "bevel-ring" }] : []), ...(has("Light") ? [{ inset: true, y: 2, colour: "bevel-light" }] : []), ...(has("Shade") ? [{ inset: true, y: -2, colour: "bevel-shade" }] : []), ...(has("Rim") ? [{ inset: true, spread: 2, colour: "bevel-inner" }] : []), ...(has("Shadow") ? [{ y: 1, blur: 2, colour: "raised-drop" }, { y: 2, blur: 3, spread: -1, colour: "raised-fall" }] : [])],
    },
    text("Press me", { weight: "control" }),
  );
}
const FIVE: [depth: string, name: string, says: string][] = [["well", "Well", "A recess that holds cards."], ["field", "Field", "You type here. Flat, and never raised."], ["card", "Card", "One subject lying on the page."], ["raised", "Raised", "You press this."], ["floating", "Floating", "Temporary, over everything."]];
const five = (scheme: "light" | "dark") =>
  row({ name: scheme === "light" ? "By day" : "By night", scheme, w: "fill", gap: 20, pad: [40, 40], justify: "center", fill: "canvas", stroke: "line", radius: "well" }, ...FIVE.map(([depth, name]) => row({ name, w: 132, h: 104, justify: "center", depth, radius: "card" }, text(name, { size: "small", weight: "control", color: "ink-2" }))));

export const depth = () =>
  page(
    header("Depth and edge", "What you can press has an edge that catches the light, and nothing else does. The rest follows from that."),
    stage(built(6), { zoom: 6.4, h: 460, says: "A button at more than six times its size. Six layers make it." }),
    part("Six layers", "Each says one thing about it. Without the light it's a drawing of a button, and without the cut it's a stain.", row({ name: "Layers", w: "fill", gap: 16, lines: 24, wrap: true, align: "start" }, ...LAYERS.map(([name, says], i) => column({ name, w: (REST - 32) / 3, gap: 10 }, panel({ name: "Drawing", h: 132, pad: 0 }, zoomed(2.3, built(i + 1))), column({ name: "Words", w: "fill", gap: 0 }, text(i ? `and ${name.toLowerCase()}` : name, { weight: "control" }), small(says)))))),
    part("Five depths", "Each with one meaning. Never two answers for the same height.", five("light"), five("dark"), column({ name: "Meanings", w: "fill" }, ...FIVE.map(([key, name, says]) => lined(name, text(name, { weight: "control", w: 140 }), small(says), code(key === "field" ? "a stroke of line-field" : `Depth/${depths.find((one) => one.key === key)?.name}`))))),
    part("In this file", "Put the style on a frame that clips and has a fill, or Figma leaves out the hairlines.", column({ name: "Effect styles", w: "fill" }, text("Effect styles", { weight: "title" }), rect({ name: "Room", w: 1, h: 8 }), ...depths.map(({ name, says }) => lined(name, text(`Depth/${name}`, { size: "small", weight: "control", w: 220 }), small(says)))), column({ name: "Colour styles", w: "fill" }, text("Colour styles", { weight: "title" }), rect({ name: "Room", w: 1, h: 8 }), ...faces.map(({ name, key, says }) => lined(name, text(`Face/${name}`, { size: "small", weight: "control", w: 220 }), row({ name: "Face", w: 64, h: 28, radius: "control", fill: { face: key }, stroke: "line-strong" }), small(says))))),
    part(
      "Rules",
      undefined,
      column({ name: "Rules", w: "fill", gap: 12 }, ...["There's one sun, straight over the page. Shadows fall away from it and edges facing it are bright. Never draw a shadow with a sideways step.", "Don't put a line round something that already has depth. Lines are for dividers and fields.", "Pointed at and pressed, the face changes. The edge stays as it is.", "In a list of places, only the current one is raised.", "In the dark, things are raised by light from above and not by a shadow below."].map((Words, i) => use(".Point", { Mark: "Plain", Words }, { name: `Rule ${i + 1}`, w: "fill" }))),
    ),
  );

// --- Motion ---

const value = (t: number) => {
  const i = settled.findIndex(([at]) => at >= t);
  if (i <= 0) return settled[Math.max(0, i)]![1];
  const [[a, x], [b, y]] = [settled[i - 1]!, settled[i]!];
  return x + ((y - x) * (t - a)) / (b - a || 1);
};
/** Where a thing is, a frame at a time. Close together is slow. */
function trail(): El {
  const [W, many, size] = [760, 12, 56];
  const far = W - size;
  const curveOf = settled.map(([t, v], i) => `${i ? "L" : "M"} ${round(size / 2 + t * far, 100)} ${round(168 - v * 140, 100)}`).join(" ");
  return free(
    { name: "Arriving", w: W, h: 290 },
    line([size / 2, 168], [W - size / 2, 168], { name: "Time", at: [0, 0], stroke: "line-strong", strokeW: 1 }),
    line([size / 2, 28], [W - size / 2, 28], { name: "There", at: [0, 0], stroke: "line-strong", strokeW: 1, dash: [2, 6] }),
    path(curveOf, { name: "How far along", at: [0, 0], stroke: "lamp-accent", strokeW: 3 }),
    ...Array.from({ length: many + 1 }, (_, i) => i / many).map((t, i) => ellipse({ name: `After ${Math.round(t * 440)} ms`, w: size, h: size, at: [round(value(t) * far), 214], depth: "grip", opacity: i === many ? 100 : 10 + i * 5 })),
  );
}
export const motion = () =>
  page(
    header("Motion", "It answers someone, or shows where something came from. Anything else is left out."),
    stage(trail(), { zoom: 1.25, h: 520, says: "Something arriving in 440 ms, drawn a twelfth at a time. It's most of the way there in a third of it, and never goes too far." }),
    part("What moves", "The table the code goes by. The times are variables, and so are the curves where Figma has them.", column({ name: "Moves", w: "fill" }, ...moves.map(([what, ms, token, ease, how]) => lined(what, curve(ease.startsWith("ease-out") || ease === "ease-drawer" ? ease : "spring", 48, 28), column({ name: "Words", w: "fill", gap: 0 }, text(what, { weight: "control", w: "fill" }), small(how)), text(`${ms} ms`, { size: "small", weight: "title", w: 60, align: "end" }), code(token ? `duration/${token.slice(9)}` : "–", { w: 150, align: "end" }))))),
    part(
      "The spring, in a prototype",
      "Choose Custom spring and give it these. Bisel's own are on every component already.",
      row({ name: "Springs", w: "fill", gap: 16 }, ...Object.entries(springs).sort((a, b) => a[1][0]! - b[1][0]!).map(([name, [ms, stiffness, damping]]) => panel({ name, pad: 24, gap: 14, align: "start" }, text(({ "duration-spring-fast": "What's small", "duration-spring": "What's large", "duration-roll": "Digits" } as Record<string, string>)[name] ?? name, { size: "title" }), column({ name: "Numbers", w: "fill" }, ...([["Mass", 1], ["Stiffness", stiffness], ["Damping", damping], ["Takes", `${ms} ms`]] as const).map(([what, much]) => row({ name: what, w: "fill", pad: [6, 0], stroke: "line", strokeW: [1, 0, 0, 0] }, small(what), text(String(much), { size: "small", weight: "title" }))))))),
    ),
    part("Three ways to move", "Bisel settles. A theme can flow instead, or bounce a little. In milliseconds.", column({ name: "Ways", w: "fill" }, lined("Which", text("Time", { size: "small", color: "ink-3", w: "fill" }), ...["Settled", "Fluid", "Lively"].map((name) => text(name, { size: "small", weight: "control", w: 100, align: "end" }))), ...Object.entries(times).filter(([name]) => name.startsWith("duration-")).map(([name, all]) => lined(name, code(`duration/${name.slice(9)}`, { w: "fill" }), ...all.map((ms, i) => text(String(ms), { name: `Way ${i + 1}`, size: "small", color: i ? "ink-3" : "ink", w: 100, align: "end" })))))),
    part("Rules", undefined, column({ name: "Rules", w: "fill", gap: 12 }, ...["What follows a hand has no duration: it's where the hand is.", "Holding is slow and letting go is quick.", "From the keyboard nothing moves.", "With less motion asked for, movement becomes a fade. It doesn't disappear, because the change still needs to be seen.", "Leaving is quicker than arriving."].map((Words, i) => use(".Point", { Mark: "Plain", Words }, { name: `Rule ${i + 1}`, w: "fill" })))),
  );

// --- Icons ---

/** One of them on the grid it's drawn on. */
function drawing(name: string): El {
  const by = 15;
  const { d } = icons.find((one) => one.name === name)!;
  const all = 24 * by;
  return free(
    { name: "On its grid", w: all, h: all },
    ...Array.from({ length: 13 }, (_, i) => [line([i * 2 * by, 0], [i * 2 * by, all], { name: `Down ${i}`, at: [0, 0], stroke: "line", strokeW: 1 }), line([0, i * 2 * by], [all, i * 2 * by], { name: `Across ${i}`, at: [0, 0], stroke: "line", strokeW: 1 })]).flat(),
    rect({ name: "Room round it", at: [2 * by, 2 * by], w: 20 * by, h: 20 * by, stroke: "ink-3", strokeW: 1, dash: [4, 6], radius: 2 * by }),
    path(moved(d, by), { name: "Line", at: [0, 0], stroke: "ink", strokeW: 1.75 * by }),
    path(moved(d, by), { name: "Its middle", at: [0, 0], stroke: "lamp-accent", strokeW: 2 }),
  );
}
export const iconPage = () =>
  page(
    header("Icons", "Lucide's, 16 pixels beside text and 18 in navigation. These are the ones Bisel and its site use.", "lucide.dev"),
    stage(drawing("send"), { zoom: 1.1, h: 480, says: "Send, on the grid of 24 it's drawn on." }),
    part("Sizes", "A line keeps its weight when an icon's made larger, so each size has its own: 1.75 on a drawing of 24.", row({ name: "Sizes", w: "fill", gap: 16 }, ...([[14, "In a small button"], [16, "Beside text"], [18, "In navigation"], [20, "In a large button"], [24, "Alone"]] as const).map(([size, says]) => panel({ name: String(size), pad: [28, 12], gap: 10 }, row({ name: "Icon", h: 24 }, icon("bell", { size })), text(String(size), { size: "small", weight: "title" }), text(says, { size: "caption", color: "ink-3" }))), panel({ name: "Strong", pad: [28, 12], gap: 10 }, row({ name: "Icon", h: 24 }, icon("check", { size: 14, strong: true })), text("14, strong", { size: "small", weight: "title" }), text("Checks and arrows", { size: "caption", color: "ink-3" })))),
    part("How to use them", undefined, column({ name: "Rules", w: "fill", gap: 12 }, ...["Change one for another with the Icon property of whatever it's in. Its colour stays.", "An icon with no words has a name, and the name is shown on hover.", "Once you've made one larger, bind its line to the variable for that size, icon-line/18."].map((Words, i) => use(".Point", { Mark: "Plain", Words }, { name: `Rule ${i + 1}`, w: "fill" })))),
    wide("Every icon", `${icons.length} of them, each a component. The rest are at lucide.dev.`, panel({ name: "Icons", pad: [40, 24] }, row({ name: "All", w: "fill", gap: 0, lines: 24, wrap: true, justify: "start", align: "start" }, ...icons.map(({ name }) => column({ name, w: 144, gap: 10, align: "center" }, there(`icon/${name}`), text(name, { size: "micro", weight: "text", color: "ink-3", w: 132, align: "center", lines: 1 })))))),
  );

// --- The first pages ---

/** The mark: a pill with its lit corner, as large as it's asked for. */
export const mark = (h: number): El => {
  const by = h / 18;
  return free({ name: "Mark", w: 28 * by, h, depth: "fill" }, path(moved("M 10 2.2 L 19 2.2 C 21.65 2.38 23.98 4.04 25 6.5", by), { name: "Light", at: [0, 0], stroke: { colour: "on-accent", share: 0.75 }, strokeW: 1.5 * by }));
};

/** 1920 by 1080, and the file's own picture. */
export const cover = (): Box =>
  column(
    { scheme: "dark", w: 1920, h: 1080, align: "center", justify: "center", gap: 72, clip: true, fill: ["canvas", { radial: { at: [0.5, 0], reach: [0.62, 1.2] }, stops: [[0, "lamp-accent", 0.24], [0.5, "lamp-accent", 0.07], [1, "lamp-accent", 0]] }] },
    path("M 800 -60 L 1120 -60 L 1720 1080 L 200 1080 Z", { name: "Light", at: [0, 0], fill: { linear: 180, stops: [[0, "lamp-accent", 0.42], [0.5, "lamp-accent", 0.09], [1, "lamp-accent", 0]] }, blur: 70 }),
    ellipse({ name: "Lamp", w: 480, h: 60, at: [720, -40], fill: { colour: "lamp-accent", share: 0.8 }, blur: 60 }),
    row({ name: "Lit", shadows: [{ blur: 50, colour: "lamp-accent", share: 0.6 }, { blur: 200, colour: "lamp-accent", share: 0.45 }, { y: 110, blur: 110, colour: "scrim" }] }, zoomed(9.6, row({ name: "Bisel", h: 36, pad: [0, 18], depth: "fill" }, text("Bisel", { size: "body", weight: "title", color: "on-accent" })))),
    column({ name: "Words", gap: 16, align: "center", pad: [48, 0, 0, 0] }, text("A design system you can feel", { size: "docs/title", align: "center" }), text("Components with a machined edge, for Figma, React, any framework and React Native.", { size: "docs/lead", color: "ink-2", align: "center" })),
  );

const steps: [title: string, words: string][] = [
  ["Take a component", "Copy one from its page, or drag it from Assets. What it can do is in the panel on the right: how much it asks for, how large it is, what it says, which icon."],
  ["Put things in it", "A card, a field and a well have a slot. Whatever you put there is laid out for you."],
  ["Try it", "Press play on any frame. Buttons answer the pointer and sink, switches go across, and each takes the time it takes in code."],
  ["Hand it over", "Every colour, corner and space is a variable with its name in code. In Dev Mode a developer reads var(--bisel-ink-2), and not a number."],
];
export const start = (families: number, layout: Layout): Box => {
  const dark = !!file.modes?.dark;
  return page(
    header("Start here", "What you can press has a small cut that catches the light, and nothing else does. That's Bisel, and this is all of it.", "component.jcedeno.us", "Bisel"),
    part("How to use it", undefined, row({ name: "Steps", w: "fill", gap: 24, lines: 24, wrap: true, align: "start" }, ...steps.map(([title, words], i) => column({ name: title, w: (REST - 24) / 2, depth: "card", pad: [20, 20], gap: 10 }, use(".Number", { Number: String(i + 1) }), text(title, { size: "title", w: "fill" }), text(words, { color: "ink-2", w: "fill" }))))),
    part(
      "Light and dark",
      undefined,
      dark
        ? column({ name: "Two modes", w: "fill", gap: 12 }, text("Choose a frame, open its variable modes and set Colour to Dark. Everything in it turns, down to the edges.", { color: "ink-2", w: "fill" }), text("Set Size to Finger and buttons and fields are 44 tall. Set Motion to Fluid or Lively, and the times are those.", { color: "ink-2", w: "fill" }))
        : column({ name: "Two collections", w: "fill", gap: 12 }, text("Your plan has one mode in a collection. So the light is in Colour and the dark in Colour dark, with the same names in both.", { color: "ink-2", w: "fill" }), text("The components here are light. What you see in the dark is drawn with the dark's own variables and styles: copy it as it is, and it stays tied to them.", { color: "ink-2", w: "fill" }), text("On a paid plan, run the plugin again. Both become one collection with a switch, and what you've made stays as it is.", { color: "ink-2", w: "fill" })),
      row({ name: "Both", w: "fill", gap: 24 }, ...(["light", "dark"] as const).map((scheme) => panel({ name: scheme === "light" ? "Light" : "Dark", scheme, pad: 40, gap: 16 }, row({ name: "A few", gap: 12 }, mark(18), text("Bisel", { size: "title" }), text("The same thing, by day and by night", { size: "small", color: "ink-3" }))))),
    ),
    part(
      "What's here",
      `${families === 1 ? "One family" : `${families} families`} of components, and what they stand on.`,
      column(
        { name: "What", w: "fill" },
        ...([
          ["Foundations", "Colour, type, corners and space, depth, motion and icons. Read Depth and edge first: the rest follows from it."],
          ["Components", layout === "few" ? "One row per group. Look in Assets for editable components. The other sections show captured examples, measurements and linked colour swatches." : "One page per family. Look in Assets for editable components. The other pages show captured examples, measurements and linked colour swatches."],
          ["Examples", "Whole screens made only of what's here, from apps that don't exist."],
          ["Parts of these pages", "What these pages are made of. Nothing you need, and they stay out of the library."],
        ] as const).map(([name, says]) => lined(name, text(name, { weight: "control", w: 180 }), text(says, { color: "ink-2", w: "fill" }))),
      ),
    ),
    part("Build it again", "It changes what's there and never makes it twice.", column({ name: "Again", w: "fill", gap: 12 }, ...["Run the plugin again after an update. Your screens keep their components, and everything you've changed in them.", "It writes over what's inside Bisel's own sections, so keep your own work outside them, or on a page of yours.", "What isn't in Bisel any more goes to “No longer in Bisel”. It isn't thrown away.", "To see tabular numbers, open the text styles called Figures once and turn them on. A plugin can't."].map((Words, i) => use(".Point", { Mark: "Plain", Words }, { name: `Point ${i + 1}`, w: "fill" })))),
    part("What was somebody else's first", "Bisel is under the MIT licence. These let it use what's theirs, and this is what they ask for.", ...([["Icons: Lucide", LUCIDE], ["Some of them: Feather", FEATHER], ["Letters: Geist", FONT]] as const).map(([name, words]) => column({ name, w: "fill", gap: 6 }, text(name, { weight: "control" }), text(words, { size: "micro", weight: "text", color: "ink-3", w: "fill" })))),
  );
};

export function foundationPages(families: { slug: string }[], layout: Layout): { key: string; name: string; draw: () => Box }[] {
  return [
    { key: "cover", name: "Cover", draw: cover },
    { key: "start", name: "Start here", draw: () => start(families.length, layout) },
    { key: "colour", name: "Colour", draw: colour },
    { key: "type", name: "Type", draw: type },
    { key: "space", name: "Corners and space", draw: space },
    { key: "depth", name: "Depth and edge", draw: depth },
    { key: "motion", name: "Motion", draw: motion },
    { key: "icons", name: "Icons", draw: iconPage },
  ];
}
export const partsPage = (): Box => page(header("Parts of these pages", "What the pages here are made of. Change one and it changes on all of them.", "component.jcedeno.us", "Parts"), ...parts.map((def) => column({ name: def.name, w: "fill", gap: 12 }, small(def.says), there(def.name))));

/*
 * The variables: every raw colour, then what each is for, by day and by night,
 * and the numbers. A plan with one mode in a collection gets the night as a
 * collection of its own, with the same names.
 */
import { colours, numbers, palette, times, timesSay } from "../data/tokens.ts";
import { curves } from "../data/motion.ts";
import { type, weights } from "../data/styles.ts";
import type { ColourRow } from "../data/types.ts";
import { breathe, count, file, find, keep, kept, left, put, rgba, same } from "../kit/file.ts";

const SCOPES: Record<string, VariableScope[]> = {
  none: [],
  all: ["ALL_FILLS", "STROKE_COLOR", "EFFECT_COLOR"],
  fill: ["FRAME_FILL", "SHAPE_FILL"],
  // An icon's line is drawn in the ink of the words beside it.
  ink: ["TEXT_FILL", "SHAPE_FILL", "STROKE_COLOR"],
  line: ["STROKE_COLOR", "SHAPE_FILL", "EFFECT_COLOR"],
  edge: ["EFFECT_COLOR", "STROKE_COLOR", "SHAPE_FILL"],
  light: ["EFFECT_COLOR", "FRAME_FILL", "SHAPE_FILL"],
  corner: ["CORNER_RADIUS"],
  size: ["WIDTH_HEIGHT"],
  space: ["GAP"],
  gap: ["GAP"],
  stroke: ["STROKE_FLOAT"],
  opacity: ["OPACITY"],
  family: ["FONT_FAMILY"],
  weight: ["FONT_WEIGHT"],
  letters: ["FONT_SIZE"],
  leading: ["LINE_HEIGHT"],
};

async function collection(name: string, modes: string[]) {
  const all = await figma.variables.getLocalVariableCollectionsAsync();
  const known = await idOf(`tokens/collection:${name}`);
  let it = all.find((one) => one.id === known) ?? all.find((one) => one.name === name);
  if (!it) {
    it = figma.variables.createVariableCollection(name);
    count("collections");
  }
  if (it.modes[0]!.name !== modes[0]) it.renameMode(it.modes[0]!.modeId, modes[0]!);
  const own = [it.modes[0]!.modeId];
  let refused = false;
  for (const mode of modes.slice(1)) {
    const there = it.modes.find((one) => one.name === mode);
    if (there) own.push(there.modeId);
    else if (!refused) {
      try {
        own.push(it.addMode(mode));
      } catch {
        // The plan says how many a collection may have, and there's no other way to ask.
        refused = true;
      }
    }
  }
  note(`tokens/collection:${name}`, it.id);
  return { it, modes: own };
}
async function idOf(key: string) {
  await find(key, []);
  return file.known.get("tokens")![key];
}
const note = (key: string, id: string) => keep(key, { id } as BaseNode);

type Made = { it: VariableCollection; modes: string[] };
interface Told {
  scopes: string;
  says?: string;
  web?: string;
  native?: string;
}

let there: Map<string, Variable>;
/** One variable: found by the name it had when we made it, or by its name in its collection. */
function variable({ it, modes }: Made, name: string, kind: VariableResolvedDataType, values: VariableValue[], { scopes, says = "", web, native }: Told) {
  const key = `tokens/${it.name}:${name}`;
  let one = there.get(file.known.get("tokens")?.[key] ?? "") ?? there.get(`${it.id} ${name}`);
  if (!one) {
    one = figma.variables.createVariable(name, it, kind);
    count("variables");
  }
  put(one, "name", name);
  modes.forEach((mode, i) => {
    const value = values[i] ?? values[0]!;
    if (!same(value, one.valuesByMode[mode])) one.setValueForMode(mode, value);
  });
  if (kind !== "EASING" && kind !== "TIMING") put(one, "scopes", SCOPES[scopes]!);
  put(one, "description", says);
  if (web && one.codeSyntax.WEB !== web) one.setVariableCodeSyntax("WEB", web);
  for (const platform of ["ANDROID", "iOS"] as const) if (native && one.codeSyntax[platform] !== native) one.setVariableCodeSyntax(platform, native);
  note(key, one.id);
  return one;
}
const aliasTo = (one: Variable): VariableAlias => ({ type: "VARIABLE_ALIAS", id: one.id });

/** `only` is for a piece that has a third of them. */
export async function variables(only?: "raw" | "colours" | "numbers") {
  await idOf("tokens/");
  const known = await figma.variables.getLocalVariablesAsync();
  there = new Map(known.flatMap((one) => [[one.id, one], [`${one.variableCollectionId} ${one.name}`, one]] as const));

  // The ones people pick from come first in the list.
  const colour = await collection("Colour", ["Light", "Dark"]);
  const two = colour.modes.length > 1;
  const night = two ? null : await collection("Colour dark", ["Dark"]);
  if (!two) left("This plan has one mode in a collection. So the dark is a collection of its own, “Colour dark”, and what's shown in the dark is drawn with it. On a paid plan it's one switch");
  else if ((await figma.variables.getLocalVariableCollectionsAsync()).some((one) => one.name === "Colour dark")) kept("“Colour dark”, and the styles with dark in their folder's name, are from when this file was on the free plan. Nothing in Bisel uses them now, so delete them if nothing of yours does");
  const shape = await collection("Shape", ["Bisel"]);
  const size = await collection("Size", ["Mouse", "Finger"]);
  if (size.modes.length < 2) left("For the same reason the sizes are the ones for a mouse. Under a finger a button and a field are 44 tall, and a large one 48");
  const letters = await collection("Type", ["Bisel"]);
  const motion = await collection("Motion", ["Settled", "Fluid", "Lively"]);
  const raw = await collection("_Palette", ["Value"]);
  put(raw.it, "hiddenFromPublishing", true);

  const paint = new Map<string, Variable>(only ? known.filter((one) => one.variableCollectionId === raw.it.id).map((one) => [one.name, one]) : []);
  for (const [name, hex] of palette) {
    await breathe();
    paint.set(name, variable(raw, name, "COLOR", [rgba(hex)], { scopes: "none", says: hex.endsWith("ff") ? hex.slice(0, 7) : hex }));
  }
  if (only === "raw") return;
  const own: ColourRow[] = file.families.flatMap(({ slug, colours: more = {} }) => Object.entries(more).map(([name, { light, dark, says, for: scopes }]) => ({ name, folder: `Component/${slug}`, scopes, light, dark, says, own: true })));
  for (const { name, folder, scopes, light, dark, says, web, native } of [...colours, ...own]) {
    await breathe();
    const value = (said: string): VariableValue => (paint.has(said) ? aliasTo(paint.get(said)!) : rgba(said.length === 7 ? `${said}ff` : said));
    const told: Told = { scopes, says, ...(web ? { web } : {}), ...(native ? { native } : {}) };
    variable(colour, `${folder}/${name}`, "COLOR", two ? [value(light), value(dark)] : [value(light)], told);
    if (night) variable(night, `${folder}/${name}`, "COLOR", [value(dark)], told);
  }

  if (only === "colours") return;
  for (const { collection: where, name, scopes, value, finger, says, web, native } of numbers) variable(where === "Shape" ? shape : size, name, "FLOAT", [value, finger ?? value], { scopes, says, ...(web ? { web } : {}), ...(native ? { native } : {}) });

  variable(letters, "family/text", "STRING", [file.font.text], { scopes: "family", says: "The letters of everything.", web: "var(--bisel-font)", native: "fonts.regular" });
  variable(letters, "family/code", "STRING", [file.font.code], { scopes: "family", says: "The letters of code.", web: "var(--bisel-font-mono)" });
  for (const { name, size: tall, line, says } of type) {
    variable(letters, `size/${name}`, "FLOAT", [tall], { scopes: "letters", says, web: `var(--bisel-text-${name})`, native: `text.${name}.fontSize` });
    variable(letters, `line/${name}`, "FLOAT", [line], { scopes: "leading", says: `The line that goes with ${name}.`, native: `text.${name}.lineHeight` });
  }
  const weigh: Record<string, string> = { text: "Running text.", control: "Controls and labels.", title: "Titles and figures." };
  for (const [name, value] of Object.entries(weights)) variable(letters, `weight/${name}`, "FLOAT", [value], { scopes: "weight", says: weigh[name]!, web: String(value) });

  const natives: Record<string, string> = { "duration-spring-fast": "quick", "duration-spring": "slow", press: "depth", "press-wide": "wide", reach: "reach" };
  for (const [name, values] of Object.entries(times)) {
    const said = name.startsWith("duration-") ? name.slice(9) : null;
    variable(motion, said ? `duration/${said}` : `move/${name}`, "FLOAT", values, { scopes: "none", says: `${timesSay[name]}${said ? " In milliseconds." : ""}`, web: `var(--bisel-${name})`, native: `motion.${natives[name] ?? said}` });
  }
  try {
    for (const [name, [x1, y1, x2, y2]] of Object.entries(curves) as [string, [number, number, number, number]][]) variable(motion, `ease/${name.slice(5)}`, "EASING", [{ type: "CUSTOM_CUBIC_BEZIER", easingFunctionCubicBezier: { x1, y1, x2, y2 } }], { scopes: "none", says: "", web: `var(--bisel-${name})` });
  } catch {
    // Older files have no variables for curves. They're written on the page about motion as well.
  }
}

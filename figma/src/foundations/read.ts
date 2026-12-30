/*
 * What's in the file already: every variable and style of ours, by the names
 * the kit knows them by. A piece that's run alone has nothing else to go by.
 */
import { depths, faces, type } from "../data/styles.ts";
import { type Scheme, file, find, keysOf } from "../kit/file.ts";
import { ICON, addIcon, kebab, noteOf } from "../kit/icons.ts";
import { moved } from "../kit/path.ts";

/** What the styles of the dark have behind their folder's name, where it can't be a mode. */
export const DARK = " dark";

interface TextRow {
  key: string;
  name: string;
  size: number;
  line: number;
  weight: number;
  spacing: number;
  says: string;
  family?: "code";
  tabular?: boolean;
}
const title = (name: string) => name[0]!.toUpperCase() + name.slice(1);

export const TEXTS = (): TextRow[] => [
  ...type.flatMap(({ name, size, line, weight, spacing, says }): TextRow[] => {
    const one = { size, line, spacing, says };
    // The weight it usually has comes first.
    const weights = ([["Regular", "text", 400], ["Medium", "control", 500], ["SemiBold", "title", 600]] as const).slice().sort((a, b) => Math.abs(a[2] - weight) - Math.abs(b[2] - weight));
    return [...weights.map(([called, key, heavy]) => ({ ...one, key: `${name}/${key}`, name: `${title(name)}/${called}`, weight: heavy })), { ...one, key: `${name}/figures`, name: `${title(name)}/Figures`, weight, tabular: true }];
  }),
  ...type.filter(({ name }) => ["body", "small", "caption"].includes(name)).map(({ name, size, line }): TextRow => ({ key: `code/${name}`, name: `Code/${title(name)}`, size, line, weight: 400, spacing: 0, says: "Code, and names as they're written in it.", family: "code" })),
  { key: "field/text", name: "Field/Text", size: 14, line: 20, weight: 400, spacing: 0, says: "What's typed in a field. Under a finger it's 16 pixels, or iOS zooms the page." },
  { key: "docs/cover", name: "_Docs/Cover", size: 160, line: 160, weight: 600, spacing: -4.5, says: "Only on the cover." },
  { key: "docs/title", name: "_Docs/Title", size: 56, line: 60, weight: 600, spacing: -3.2, says: "The name of a page in this file." },
  { key: "docs/lead", name: "_Docs/Lead", size: 20, line: 30, weight: 400, spacing: -0.8, says: "What a page is about." },
];

/** The value behind a variable, however many others it points at. */
function follow(one: Variable, mode: string, all: Map<string, Variable>, defaults: Map<string, string>): VariableValue {
  const value = one.valuesByMode[mode] ?? Object.values(one.valuesByMode)[0]!;
  if (typeof value !== "object" || !("type" in value) || value.type !== "VARIABLE_ALIAS") return value;
  const next = all.get(value.id)!;
  return follow(next, defaults.get(next.variableCollectionId)!, all, defaults);
}

export async function read() {
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  const list = await figma.variables.getLocalVariablesAsync();
  const all = new Map(list.map((one) => [one.id, one]));
  const defaults = new Map(collections.map((one) => [one.id, one.defaultModeId]));
  const called = (name: string) => collections.find((one) => one.name === name);
  const colour = called("Colour");
  if (!colour) throw new Error("This file has no colours of Bisel yet. Build the foundations first");
  const dark = colour.modes.find((mode) => mode.name === "Dark")?.modeId ?? null;
  file.modes = { colour, light: colour.defaultModeId, dark };
  const night = dark ? null : called("Colour dark");
  const byName = new Map(list.filter((one) => one.variableCollectionId === night?.id).map((one) => [one.name, one]));
  const last = (name: string) => name.slice(name.lastIndexOf("/") + 1);
  const full = (value: VariableValue): RGBA => ({ a: 1, ...(value as RGB) });
  for (const one of list) {
    if (one.variableCollectionId === colour.id) {
      const other = dark ? one : (byName.get(one.name) ?? one);
      file.colours.set(last(one.name), { light: one, dark: other, values: { light: full(follow(one, colour.defaultModeId, all, defaults)), dark: full(follow(other, dark ?? night?.defaultModeId ?? colour.defaultModeId, all, defaults)) } });
    } else if (one.resolvedType === "FLOAT" && ["Shape", "Size", "Type"].some((name) => called(name)?.id === one.variableCollectionId)) file.numbers.set(one.name, { variable: one, value: follow(one, defaults.get(one.variableCollectionId)!, all, defaults) as number });
  }

  const [effects, paints, texts] = [await figma.getLocalEffectStylesAsync(), await figma.getLocalPaintStylesAsync(), await figma.getLocalTextStylesAsync()];
  const pair = <T extends BaseStyle>(from: T[], folder: string, name: string): Record<Scheme, T> | null => {
    const light = from.find((one) => one.name === `${folder}/${name}`);
    return light ? { light, dark: (dark ? null : from.find((one) => one.name === `${folder}${DARK}/${name}`)) ?? light } : null;
  };
  for (const { key, name } of depths) {
    const found = pair(effects, "Depth", name);
    if (found) file.effects.set(key, found);
  }
  for (const { key, name } of faces) {
    const found = pair(paints, "Face", name);
    if (found) file.faces.set(key, found);
  }
  for (const { key, name, weight } of TEXTS()) {
    const found = texts.find((one) => one.name === name);
    if (!found) continue;
    file.texts.set(key, found);
    const [size, how] = key.split("/") as [string, string];
    if (how !== "figures" && type.some((one) => one.name === size && one.weight === weight)) file.texts.set(`${size}/own`, found);
  }
}

/** The icons that are there, with their outlines on a square of 24 as Lucide draws them. */
export async function readIcons(home?: SectionNode) {
  await find("icons/", []);
  let list = (await Promise.all(keysOf("icons").map((key) => find<ComponentNode>(key, ["COMPONENT"])))).filter((one): one is ComponentNode => !!one);
  if (!list.length) list = (home ?? figma.currentPage).findAllWithCriteria({ types: ["COMPONENT"] }).filter((one) => one.name.startsWith("icon/"));
  for (const one of list) {
    const line = one.children[0] as VectorNode;
    const drawing = () => {
      const own = noteOf(line);
      return own ? moved(own, 24 / ICON) : moved(line.vectorPaths[0]!.data, 24 / ICON, (line.x * 24) / ICON, (line.y * 24) / ICON);
    };
    addIcon(one.name.slice(5), one, drawing);
    for (const other of /^Also ([^.]+)\./.exec(one.description)?.[1]!.split(", ") ?? []) addIcon(kebab(other), one, drawing);
  }
}

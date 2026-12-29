/* The icons: a component each, with one line in it. */
import type { IconRow } from "../data/types.ts";
import { breathe, count, find, keep, missing, onOpen, put, round, same } from "./file.ts";
import { solid } from "./look.ts";
import { boundsOf, moved } from "./path.ts";

const icons = new Map<string, { component: ComponentNode; d: () => string }>();
onOpen.push(() => icons.clear());
export const addIcon = (name: string, component: ComponentNode, d: () => string) => void icons.set(name, { component, d });
export function iconNamed(name: string) {
  const found = icons.get(name);
  if (found) return found;
  if (!icons.size) throw new Error("There are no icons in this file yet");
  missing(`There's no icon called “${name}”: it has to be one the site or the library uses, by its name at lucide.dev`);
  return icons.get("info") ?? [...icons.values()][0]!;
}

/** The size its own component has, and how heavy its line is there. */
export const ICON = 16;
/** Lucide renames things. An icon is found by any name the code has for it: Trash2 is "trash-2" and "trash". */
export const kebab = (name: string) => name.replace(/([a-z])([A-Z0-9])/g, "$1-$2").replace(/([0-9])([A-Z])/g, "$1-$2").toLowerCase();
async function makeIcon(name: string, d: string, also: string[], home: SectionNode, there: Map<string, ComponentNode>) {
  const key = `icons/${name}`;
  let node = await find<ComponentNode>(key, ["COMPONENT"], () => there.get(`icon/${name}`));
  if (!node) {
    node = figma.createComponent();
    home.appendChild(node);
    count("icons");
  }
  put(node, "name", `icon/${name}`);
  if (node.width !== ICON) node.resize(ICON, ICON);
  put(node, "fills", []);
  put(node, "description", also.length ? `Also ${also.join(", ")}. Lucide.` : "Lucide.");
  let line = node.children[0] as VectorNode | undefined;
  if (!line) {
    line = figma.createVector();
    // One line with one name in all of them: a colour given to an icon stays when it's changed for another.
    line.name = "Outline";
    node.appendChild(line);
  }
  put(line, "fills", []);
  put(line, "strokeCap", "ROUND");
  put(line, "strokeJoin", "ROUND");
  const own = moved(d, ICON / 24);
  if (!same(own, noteOf(line))) {
    line.vectorPaths = [{ windingRule: "NONE", data: own }];
    noteDown(line, own);
  }
  const { x, y } = boundsOf(own);
  put(line, "x", round(x));
  put(line, "y", round(y));
  put(line, "constraints", { horizontal: "SCALE", vertical: "SCALE" });
  keep(key, node);
  addIcon(name, node, () => d);
  for (const other of also) addIcon(kebab(other), node, () => d);
  return line;
}
/** All of these, in the ink of the words beside them. */
export async function makeIcons(rows: IconRow[], home: SectionNode, tell: (name: string) => void = () => {}) {
  const there = new Map(home.findAllWithCriteria({ types: ["COMPONENT"] }).map((one) => [one.name, one]));
  for (const { name, d, also = [] } of rows) {
    await breathe();
    tell(name);
    const line = await makeIcon(name, d, also, home, there);
    put(line, "strokes", [solid("ink", { scheme: "light", zoom: 1 })]);
    put(line, "strokeWeight", round((ICON / 24) * 1.75));
  }
}
export const noteOf = (node: BaseNode) => {
  try {
    return node.getPluginData("d");
  } catch {
    return "";
  }
};
const noteDown = (node: BaseNode, value: string) => {
  try {
    node.setPluginData("d", value);
  } catch {
    // It's drawn again the next time.
  }
};

export const nameById = (id: string) => [...icons].find(([, { component }]) => component.id === id)?.[0] ?? id;

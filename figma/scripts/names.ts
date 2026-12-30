/* Every name a family can use, from where it's kept, so no list of them has to be written by hand. */
import { catalog } from "../src/data/catalog.ts";
import { icons } from "../src/data/icons.ts";
import { depths, faces } from "../src/data/styles.ts";
import { colours, numbers } from "../src/data/tokens.ts";
import { TEXTS } from "../src/foundations/read.ts";
import { calledHere, promised } from "../src/promised.ts";
import { listed, makes } from "./bundle.ts";

const line = (what: string, names: string[]) => console.log(`${what}\n  ${names.join(", ")}\n`);

export function list() {
  for (const folder of new Set(colours.map((one) => one.folder))) line(`Colours, ${folder}`, colours.filter((one) => one.folder === folder && !one.own).map(({ name }) => name));
  line("Depths: { depth: “raised” }", [...depths.map(({ key }) => key), "field"]);
  line("Faces: { fill: { face: “raised-hover” } }", faces.map(({ key }) => key));
  for (const folder of new Set(numbers.map(({ name }) => name.split("/")[0]!))) line(`Numbers, ${folder}`, numbers.filter(({ name }) => name.startsWith(`${folder}/`)).map(({ name, value }) => `${name} (${value})`));
  line("Text: { size: “body”, weight: “title” }, or the whole of it as the size", [...new Set(TEXTS().map(({ key }) => key))]);
  line("Icons", icons.map(({ name, also = [] }) => [name, ...also].join(" = ")));
  const families = listed("families");
  const made = new Map(families.flatMap((one) => makes(one.text).map((name) => [name, one.slug] as const)));
  console.log("Components there are");
  for (const { slug, text } of families) console.log(`  ${slug}: ${makes(text).join(", ")}`);
  console.log("\nPromised, and not drawn yet: say no more of them than this");
  const kinds = { words: "words", yes: "yes or no", component: "component", slot: "slot" };
  for (const [name, { family, variants = {}, properties = {} }] of Object.entries(promised)) if (!made.has(name)) console.log(`  ${name} (${family})  ${[...Object.entries(variants).map(([prop, all]) => `${prop}: ${all.join(" | ")}`), ...Object.entries(properties).map(([prop, kind]) => `${prop}: ${kinds[kind]}`)].join(";  ")}`);
  console.log("\nThe rest of the catalogue, by what each will be called");
  for (const { slug, exports } of catalog) {
    const more = exports.filter((name) => /^[A-Z]/.test(name)).map(calledHere).filter((name) => !made.has(name) && !promised[name]);
    if (more.length) console.log(`  ${slug}: ${more.join(", ")}`);
  }
}

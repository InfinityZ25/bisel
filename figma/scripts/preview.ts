/** A single file to read away from Figma. Run after rendering the examples
 * with npm run family -- crossing recording seeds workshop --only page. */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { catalog } from "../src/data/catalog.ts";
import { here, listed } from "./bundle.ts";

const read = (name: string) => readFileSync(join(here, name));
const examples = listed("examples");
const path = examples.map(({ slug }) => slug).join("+");
const screens = await Promise.all(examples.map(async ({ file, slug }) => ({
  name: (await import(file)).default.name,
  src: "data:image/png;base64," + read(`results/${path}/${slug}.page.free.png`).toString("base64"),
})));
interface Sample { views: Record<string, { file: string; w: number }> }
const gallery: Record<string, Sample[]> = JSON.parse(read("gallery/examples.json").toString());
const components = catalog.map(({ slug, name, group, about, keys }) => {
  const demos = gallery[slug];
  const views = Object.values(demos[0].views).map((view) => ({
    w: view.w, src: "data:image/jpeg;base64," + read("gallery/" + view.file).toString("base64"),
  }));
  return { slug, group, name, about, keys, views, demos };
});
const font = read("../node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2").toString("base64");
const licence = read("../node_modules/@fontsource-variable/geist/LICENSE").toString();
const template = read("scripts/preview.html").toString();
mkdirSync(join(here, "dist"), { recursive: true });
writeFileSync(join(here, "dist/Bisel.html"), template
  .replace("FONT_DATA", () => font)
  .replace("FONT_LICENCE", () => licence)
  .replace("CATALOGUE_DATA", () => JSON.stringify([...screens, ...components]).replaceAll("<", "\\u003c")));

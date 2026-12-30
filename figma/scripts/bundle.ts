/* What goes in: every family and example that's asked for, and how esbuild puts them together. */
import { readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { type Plugin } from "esbuild";

export const here = fileURLToPath(new URL("..", import.meta.url));
export const source = join(here, "src");
/** As many characters as use_figma takes in one call. */
export const READABLE = 50_000;

/** What a file asks for by name, `use("Badge")`, and what it makes, `name: "Badge"`. Enough to know which files go together. */
export const asks = (text: string) => [...text.matchAll(/\b(?:use|there)\(\s*"([^"]+)"/g)].map(([, name]) => name!);
export const makes = (text: string) => [...text.matchAll(/component\(\{\s*name:\s*"([^"]+)"/g)].map(([, name]) => name!);

export interface Found {
  slug: string;
  file: string;
  text: string;
}
export const listed = (folder: string): Found[] =>
  readdirSync(join(source, folder), { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.ts$/.test(entry.name))
    .map((entry) => ({ slug: basename(entry.name, ".ts"), file: join(source, folder, entry.name), text: readFileSync(join(source, folder, entry.name), "utf8") }))
    .filter(({ text }) => /export default/.test(text))
    .sort((a, b) => a.slug.localeCompare(b.slug));

/** Those that were asked for and whatever they're made of, and whatever that's made of. */
export async function chosen(only: string[] | null) {
  const [families, examples] = [listed("families"), listed("examples")];
  const maker = new Map(families.flatMap((one) => makes(one.text).map((name) => [name, one] as const)));
  let own = families;
  let screens = examples;
  if (only) {
    for (const slug of only) if (![...families, ...examples].some((one) => one.slug === slug)) throw new Error(`There's no src/families/${slug}.ts and no src/examples/${slug}.ts that exports one`);
    screens = examples.filter(({ slug }) => only.includes(slug));
    const wanted = new Set<Found>();
    const take = (one: Found) => {
      if (wanted.has(one)) return;
      wanted.add(one);
      // What it asks for through another of its files counts as well.
      const near = [...one.text.matchAll(/from "(\.\/[^"]+\.ts)"/g)].map(([, path]) => join(dirname(one.file), path!));
      for (const text of [one.text, ...near.map((path) => readFileSync(path, "utf8"))]) for (const name of asks(text)) if (maker.has(name)) take(maker.get(name)!);
    };
    families.filter(({ slug }) => only.includes(slug)).forEach(take);
    for (const one of screens) for (const name of asks(one.text)) if (maker.has(name)) take(maker.get(name)!);
    own = families.filter((one) => wanted.has(one));
  }
  return { families: own, examples: screens, gallery: !only };
}

/** "families:all" is every one of them, in one array. */
export const globs = (all: { families: Found[]; examples: Found[]; gallery?: boolean }): Plugin => ({
  name: "globs",
  setup(build) {
    build.onResolve({ filter: /^guides:all$/ }, ({ path }) => ({ path, namespace: "guides" }));
    build.onLoad({ filter: /.*/, namespace: "guides" }, () => {
      if (!all.gallery) return { contents: "[]", loader: "json" };
      const folder = join(here, "gallery");
      const demos = JSON.parse(readFileSync(join(folder, "examples.json"), "utf8"), (key, value) => {
        if (key !== "views" || !value) return value;
        for (const view of Object.values(value) as { file?: string; bytes: string }[]) {
          view.bytes = readFileSync(join(folder, view.file!)).toString("base64");
          delete view.file;
        }
        return value;
      });
      const editable = new Set(all.families.map(({ slug }) => slug));
      const guides = Object.keys(demos).filter((slug) => !editable.has(slug)).map((slug) => ({ slug, demos: demos[slug] }));
      return { contents: JSON.stringify(guides), loader: "json" };
    });
    build.onResolve({ filter: /^(families|examples):all$/ }, ({ path }) => ({ path, namespace: "globs" }));
    build.onLoad({ filter: /.*/, namespace: "globs" }, ({ path }) => {
      const list = all[path.split(":")[0] as "families" | "examples"];
      return { contents: `${list.map(({ file }, i) => `import one${i} from ${JSON.stringify(file)};`).join("\n")}\nexport default [${list.map((_, i) => `one${i}`).join(", ")}];`, loader: "ts", resolveDir: source };
    });
  },
});

export const settings = { bundle: true, format: "iife", target: "es2020", platform: "neutral", charset: "utf8", legalComments: "none", logLevel: "warning", write: false } as const;

/** Figma turns away code with the word import before a bracket or a comment, wherever it's written. */
export function checked(code: string, name: string) {
  const found = /\bimport\s*(\(|\/\/|\/\*)/.exec(code);
  if (found) throw new Error(`Figma won't load ${name}: it takes “${code.slice(Math.max(0, found.index - 40), found.index + 20)}” for an import`);
  return code;
}

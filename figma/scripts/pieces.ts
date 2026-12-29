/*
 * The same code cut into scripts that each fit in one call of Figma's MCP
 * server, use_figma, which takes 50,000 characters. By the way: the plugin is
 * how the file is built, and this is for an agent that has to put one page
 * right, or has no other way in.
 */
import { dirname, join } from "node:path";
import ts from "typescript";
import { type Plugin, build } from "esbuild";
import { type Found, READABLE, checked, settings, source } from "./bundle.ts";
import { catalog } from "../src/data/catalog.ts";
import { icons } from "../src/data/icons.ts";

const PAGES: [name: string, key: string, title: string, make: string][] = [
  ["cover", "cover", "Cover", "cover"],
  ["start", "start", "Start here", "start"],
  ["colour", "colour", "Colour", "colour"],
  ["type", "type", "Type", "type"],
  ["space", "space", "Corners and space", "space"],
  ["depth", "depth", "Depth and edge", "depth"],
  ["motion", "motion", "Motion", "motion"],
  ["icon-page", "icons", "Icons", "iconPage"],
];
const AT_ONCE = 60;
/** What goes along with every page: its header, its lists. */
const PAGE_PARTS = [".Number", ".Heading", ".Header", ".Advice", ".Key", ".Point", ".Property", ".Measure", ".Code"];

export async function pieces({ families, examples }: { families: Found[]; examples: Found[] }) {
  const drawn = catalog.filter(({ slug }) => families.some((one) => one.slug === slug));
  // Only what a page needs to know of the others: where it stands among them.
  const order = JSON.stringify(drawn.map(({ slug, name, group }) => ({ slug, name, group, about: "", exports: [] })));
  const names = await Promise.all(examples.map(async ({ file }) => {
    const { default: one } = (await import(file)) as { default: { key: string; name: string } };
    return { key: one.key, name: one.name };
  }));
  const from = (path: string) => JSON.stringify(join(source, path));
  /** A piece of the ground, or one that draws. */
  const list: [name: string, how: "ground" | "drawn", code: string][] = [];
  const rows = [["raw-colours", "raw"], ["colours", "colours"], ["numbers", "numbers"]] as const;
  for (const [name, only] of rows) list.push([name, "ground", `import { variables } from ${from("foundations/variables.ts")}; const more = { run: () => variables("${only}") };`]);
  list.push(["styles", "ground", `import { styles } from ${from("foundations/styles.ts")}; const more = { run: styles };`]);
  for (let i = 0; i < icons.length; i += AT_ONCE) list.push([`icons-${i / AT_ONCE + 1}`, "ground", `const more = { icons: ${JSON.stringify(icons.slice(i, i + AT_ONCE))} };`]);
  list.push(["parts", "drawn", `import { DOCS } from ${from("docs/parts.ts")}; const more = { family: DOCS };`]);
  const maker = new Map(families.flatMap((one) => [...one.text.matchAll(/component\(\{\s*name:\s*"([^"]+)"/g)].map(([, name]) => [name!, one.slug] as const)));
  // With one of a family come the others: they may be inside it.
  const asks = (one: Found) => {
    const slugs = new Set([...one.text.matchAll(/\b(?:use|there)\(\s*"([^"]+)"/g)].map(([, name]) => maker.get(name!)).filter((slug) => slug && slug !== one.slug));
    return [...maker].filter(([, slug]) => slugs.has(slug)).map(([name]) => name);
  };
  // What's asked for comes before whoever asks.
  const sorted: Found[] = [];
  const add = (one: Found, on: Set<Found> = new Set()) => {
    if (sorted.includes(one) || on.has(one)) return;
    on.add(one);
    for (const name of asks(one)) add(families.find(({ slug }) => slug === maker.get(name)) ?? one, on);
    sorted.push(one);
  };
  families.forEach((one) => add(one));
  const bare = new Map(sorted.map((one) => [one.file, withoutDocs(one.text)]));
  for (const one of sorted) list.push([one.slug, "drawn", `import family from ${JSON.stringify(`bare:${one.file}`)}; const more = { family, asks: ${JSON.stringify(asks({ ...one, text: bare.get(one.file)! }))} };`]);
  // The pages come after everything that's on them.
  const page = (key: string, title: string, draw: string, imports: string, more: string[] = [], also = "") => `${imports} const more = { ${also} page: (families, layout) => ({ key: ${JSON.stringify(key)}, name: ${JSON.stringify(title)}, draw: () => ${draw} }), asks: ${JSON.stringify([...PAGE_PARTS, ...more])} };`;
  for (const [name, key, title, make] of PAGES) list.push([`page-${name}`, "drawn", page(key, title, `${make}(${make === "start" ? "families, layout" : ""})`, `import { ${make} } from ${from("foundations/pages.ts")};`)]);
  list.push(["page-parts", "drawn", page("parts", "Parts of these pages", "partsPage()", `import { partsPage } from ${from("foundations/pages.ts")}; import { DOCS } from ${from("docs/parts.ts")};`, [], "family: DOCS,").replace(/asks: .*? \}/, "}")]);
  for (const one of sorted) {
    const entry = catalog.find(({ slug }) => slug === one.slug);
    if (entry) list.push([`page-${one.slug}`, "drawn", page(entry.slug, entry.name, `pageFor(family, ${JSON.stringify(entry)})`, `import family from ${JSON.stringify(one.file)}; import { pageFor } from ${from("docs/page.ts")};`, asks(one), "family,")]);
  }
  for (const one of examples) list.push([`example-${one.slug}`, "drawn", `import example from ${JSON.stringify(one.file)}; const more = { page: () => ({ key: example.key, name: example.name, draw: example.draw }), asks: ${JSON.stringify(asks(one))} };`]);
  list.push(["set-out", "ground", "const more = { last: true };"]);

  /** What's known of the colours and the icons, without what this piece doesn't say. */
  const slim = (name: string): Plugin => ({
    name: "slim",
    setup(on) {
      // A family without its page: only what it takes to make its components.
      on.onResolve({ filter: /^bare:/ }, ({ path }) => ({ path: path.slice(5), namespace: "bare" }));
      on.onLoad({ filter: /.*/, namespace: "bare" }, ({ path }) => ({ contents: bare.get(path)!, loader: "ts", resolveDir: dirname(path) }));
      on.onLoad({ filter: /src\/data\/(icons|tokens|styles)\.ts$/ }, async ({ path }) => {
        const all = (await import(path)) as typeof import("../src/data/tokens.ts") & typeof import("../src/data/icons.ts") & typeof import("../src/data/styles.ts");
        const say = (key: string, value: unknown) => `export const ${key} = ${JSON.stringify(value)};`;
        if (path.endsWith("icons.ts")) return { contents: say("icons", all.icons.map((one) => ({ name: one.name, ...(one.name === "send" ? { d: one.d } : {}) }))), loader: "ts" };
        if (path.endsWith("styles.ts")) {
          const full = name === "styles" || name === "page-depth" || name === "page-type";
          const short = (list: { name: string; key: string }[]) => list.map(({ name: called, key }) => ({ name: called, key }));
          return { contents: [say("depths", full ? all.depths : short(all.depths)), say("faces", full ? all.faces : short(all.faces)), say("layers", full ? all.layers : {}), say("looks", full ? all.looks : {}), say("type", full ? all.type : all.type.map(({ says: _, ...one }) => one)), say("weights", all.weights)].join("\n"), loader: "ts" };
        }
        const page = !["raw-colours", "colours", "numbers"].includes(name);
        return {
          contents: [
            say("palette", name === "raw-colours" ? all.palette : []),
            say("colours", name === "colours" ? all.colours : page ? all.colours.filter(({ own }) => !own).map(({ name: called, folder, says }) => ({ name: called, folder, says })) : []),
            say("numbers", name === "numbers" ? all.numbers : page ? all.numbers.map(({ web: _, native: __, scopes: ___, ...one }) => one) : []),
            say("times", name === "numbers" || page ? all.times : {}),
            say("timesSay", name === "numbers" ? all.timesSay : {}),
          ].join("\n"),
          loader: "ts",
        };
      });
    },
  });

  const out: { name: string; text: string }[] = [];
  const over: string[] = [];
  for (const [i, [name, how, code]] of list.entries()) {
    const { outputFiles } = await build({ ...settings, stdin: { contents: `${code}\nimport { ${how} } from ${from(`pieces/${how}.ts`)};\nexport const run = () => ${how}({ order: ${order}, examples: ${JSON.stringify(names)}, ...more });`, loader: "ts", resolveDir: source }, minify: true, globalName: "bisel", plugins: [slim(name)] });
    const text = checked(`${outputFiles[0]!.text}return await bisel.run();\n`, name);
    const file = `${String(i + 1).padStart(2, "0")}-${name}.js`;
    if (text.length > READABLE) over.push(`${file} is ${text.length.toLocaleString("en")} characters`);
    out.push({ name: file, text });
  }
  if (over.length) console.warn(`Too long for one call of ${READABLE.toLocaleString("en")} characters, by what others have found. Figma's own word is 100 KiB for the whole request:\n  ${over.join("\n  ")}`);
  out.push({ name: "README.md", text: guide(out.map(({ name, text }) => [name, text.length])) });
  console.log(`${out.length - 1} pieces, the longest ${Math.max(...out.map(({ text }) => text.length)).toLocaleString("en")} characters`);
  return out;
}

/** The same file with nothing in its `docs`. What only they used goes when it's put together. */
function withoutDocs(text: string) {
  const file = ts.createSourceFile("family.ts", text, ts.ScriptTarget.Latest, true);
  let found: ts.PropertyAssignment | undefined;
  const look = (node: ts.Node) => {
    if (ts.isCallExpression(node) && node.expression.getText() === "family" && node.arguments[0] && ts.isObjectLiteralExpression(node.arguments[0])) found = node.arguments[0].properties.find((one): one is ts.PropertyAssignment => ts.isPropertyAssignment(one) && one.name.getText() === "docs");
    else ts.forEachChild(node, look);
  };
  look(file);
  return found ? `${text.slice(0, found.initializer.getStart())}{} as never${text.slice(found.initializer.getEnd())}` : text;
}

const guide = (list: [string, number][]) => `# Bisel in pieces

For an agent with Figma's MCP server, and a plan that lets it write: Professional, Education, Organization or Enterprise. Whoever can run the plugin should do that. These are for putting one page right, or for when there's no other way in.

1. Make a file with \`create_new_file\`, or take the one there is.
2. Send each of these to \`use_figma\`, in order, one after the other and never two at once. The code is the whole file, as it is.
3. Look at what it gives back: \`made\` is what's new, and \`missing\` is what it asked for and didn't find. An empty \`made\` means it was all there.
4. After a few of them, take a picture of the page and look at it.

The components fit in a call of 50,000 characters, which is what others have found to be the most. The pages about them don't: they're up to 80,000, under the 100 KiB that Figma's own guide says. If one's refused, everything but that page is there all the same.

They find each other's work by name, so don't rename what they make until the last has run. Any of them can be run again: it changes what's there and makes nothing twice.

| Piece | Characters |
| --- | --- |
${list.map(([name, length]) => `| \`${name}\` | ${length.toLocaleString("en")} |`).join("\n")}
`;

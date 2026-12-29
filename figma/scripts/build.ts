/*
 * Puts the plugin together: dist/code.js and dist/ui.html, and the same code
 * cut into pieces for an agent that writes to Figma through its MCP server.
 *
 *   node scripts/build.ts                       all of it
 *   node scripts/build.ts --only button,card    those families, and what they ask for
 *   node scripts/build.ts --out /tmp/mine       somewhere else
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { build as bundle } from "esbuild";
import { checked, chosen, globs, here, settings, source } from "./bundle.ts";

async function main() {
  const { values } = parseArgs({ options: { only: { type: "string" }, out: { type: "string" }, parts: { type: "boolean", default: true }, readable: { type: "boolean", default: false } }, allowNegative: true });
  const out = resolve(values.out ?? join(here, "dist"));
  const only = values.only ? values.only.split(",").map((one) => one.trim()) : null;
  process.argv.push("--quiet");
  await import("./data.ts");
  const all = await chosen(only);
  mkdirSync(out, { recursive: true });

  const code = await bundle({ ...settings, entryPoints: [join(source, "main.ts")], minify: !values.readable, keepNames: false, sourcemap: false, plugins: [globs(all)] });
  const text = checked(code.outputFiles[0]!.text, "code.js");
  writeFileSync(join(out, "code.js"), text);

  const { page } = await import("./window.ts");
  const html = await page();
  writeFileSync(join(out, "ui.html"), html);

  const manifest = JSON.parse(readFileSync(join(here, "manifest.json"), "utf8")) as { main: string; ui: string };
  if (out !== join(here, "dist")) writeFileSync(join(out, "manifest.json"), JSON.stringify({ ...manifest, main: "code.js", ui: "ui.html" }, null, 2));
  console.log(`${all.families.length} families and ${all.examples.length} examples: code.js ${Math.round(text.length / 1024)} KB, ui.html ${Math.round(html.length / 1024)} KB`);

  const folder = join(out, "parts");
  if (values.parts) {
    const { pieces } = await import("./pieces.ts");
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    for (const { name, text: piece } of await pieces(all)) writeFileSync(join(folder, name), piece);
  }
}

await main();

/*
 * Builds dist/server.js, and dist/integrations/ from what's in this folder.
 * The server's half has a Preact of its own and no other package in it, so it
 * runs wherever there's JavaScript.
 *
 *     node integrations/build.mjs [where to]
 */
import { chmodSync, copyFileSync, existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { rolldown } from "rolldown";
import ts from "typescript";

const root = resolve(import.meta.dirname, "..");
const bisel = resolve(root, "../../dist");
const source = `${root}/src`;

/** A file of ours is asked for by the name it has once it's built. */
const typescript = { name: "typescript", resolveId: { filter: { id: /^\.{1,2}\/.*\.js$/ }, handler(id, from) {
  const file = from && resolve(from, "..", id).replace(/\.js$/, ".ts");
  return file && existsSync(file) ? file : null;
} } };
const quiet = (level, log) => { if (level === "warn" && log.code !== "MODULE_LEVEL_DIRECTIVE") console.warn(log.message); };

export async function buildServer(out = `${root}/dist`) {
  const meta = JSON.parse(readFileSync(`${source}/meta.json`, "utf8"));
  const names = Object.keys(meta);
  const needed = new Set(["file", "tag", "props", "rest", "control", "children", "two", "asks", "required"]);
  const entries = Object.fromEntries(names.map((name) => [name, Object.fromEntries(Object.entries(meta[name]).filter(([key]) => needed.has(key)))]));
  const entry = `import { drawer } from "${source}/server.ts";
import { overrides } from "${source}/overrides.ts";
${names.map((name) => `import { ${name} } from "${bisel}/${meta[name].file}";`).join("\n")}
export const { draw, drawing, drawStream, drawResponse } = drawer({ ${names.join(", ")} }, ${JSON.stringify(entries)}, overrides);`;
  const made = await rolldown({
    input: "entry:server",
    platform: "neutral",
    resolve: {
      alias: { "react/jsx-runtime": `${root}/node_modules/preact/jsx-runtime/dist/jsxRuntime.mjs`, react: `${source}/server-react.ts`, "react-dom": `${source}/server-react-dom.ts` },
      conditionNames: ["import", "default"],
      mainFields: ["module", "main"],
    },
    transform: { define: { "process.env.NODE_ENV": '"production"' } },
    plugins: [{ name: "entry", resolveId: { filter: { id: /^entry:/ }, handler: (id) => id }, load: { filter: { id: /^entry:/ }, handler: () => entry } }, typescript],
    onLog: quiet,
  });
  await made.write({ file: `${out}/server.js`, format: "esm", codeSplitting: false, minify: true });
  copyFileSync(`${import.meta.dirname}/server.d.ts`, `${out}/server.d.ts`);
}

export async function buildIntegrations(out = `${root}/dist`) {
  const files = readdirSync(import.meta.dirname).filter((name) => name.endsWith(".ts") && !name.endsWith(".d.ts"));
  const made = await rolldown({
    input: Object.fromEntries(files.map((name) => [name.slice(0, -3), `${import.meta.dirname}/${name}`])),
    // Ours by the package's own name, and what belongs to the framework, are there already.
    external: (id) => !id.startsWith(".") && !id.startsWith("/"),
    platform: "node",
    plugins: [typescript],
    onLog: quiet,
  });
  await made.write({ dir: `${out}/integrations`, format: "esm", entryFileNames: "[name].js", chunkFileNames: "[name].js", comments: { jsdoc: false } });
  chmodSync(`${out}/integrations/cli.js`, 0o755);
  // Those a site imports by name. The others are for these.
  const { config } = ts.readConfigFile(`${import.meta.dirname}/tsconfig.json`, ts.sys.readFile);
  const { options } = ts.parseJsonConfigFileContent(config, ts.sys, import.meta.dirname);
  const asked = ["astro", "astro-middleware", "eleventy", "express", "nuxt", "sveltekit", "vite"].map((name) => `${import.meta.dirname}/${name}.ts`);
  const said = ts.createProgram(asked, { ...options, noEmit: false, declaration: true, emitDeclarationOnly: true, outDir: `${out}/integrations`, rootDir: import.meta.dirname });
  const { diagnostics } = said.emit();
  const wrong = [...ts.getPreEmitDiagnostics(said), ...diagnostics];
  // One import for both: the integration, and what a page of Astro's knows of the elements.
  if (existsSync(`${out}/types/astro.d.ts`)) writeFileSync(`${out}/integrations/astro.d.ts`, `import "../types/astro.js";\n${readFileSync(`${out}/integrations/astro.d.ts`, "utf8")}`);
  if (wrong.length) throw new Error(ts.formatDiagnostics(wrong, { getCanonicalFileName: (name) => name, getCurrentDirectory: () => root, getNewLine: () => "\n" }));
}

if (process.argv[1] === import.meta.filename) {
  const out = process.argv[2] ? resolve(process.argv[2]) : undefined;
  await buildServer(out);
  await buildIntegrations(out);
}

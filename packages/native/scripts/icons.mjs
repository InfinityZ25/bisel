/*
 * Writes src/icons/index.ts from the web's own src/lib/icons.tsx, so both draw
 * the same ones: npm run icons. A new icon is added there, in scripts/icons.mjs
 * at the root.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const library = resolve(import.meta.dirname, "..");
const drawn = [...readFileSync(resolve(library, "../../src/lib/icons.tsx"), "utf8").matchAll(/export const (\w+) = \/\* @__PURE__ \*\/ icon\("([^"]+)"/g)];
if (drawn.length < 40) throw new Error(`Only ${drawn.length} icons were found: the web's file has changed`);
writeFileSync(
  resolve(library, "src/icons/index.ts"),
  `/* Written by scripts/icons.mjs from the web's, which are Lucide's (ISC). Not by hand: npm run icons. */
import { icon } from "./icon";

export { icon, useTextScale, type IconProps, type IconType } from "./icon";

${drawn.map(([, name, path]) => `export const ${name} = /* @__PURE__ */ icon("${path}");`).join("\n")}
`,
);
console.log(`${drawn.length} icons`);

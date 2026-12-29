/*
 * Tells editors and compilers what the elements are, from what Bisel's own
 * types and comments say. Run after the build, since that empties dist/:
 *
 *     node scripts/types.mjs            # into dist/
 *     node scripts/types.mjs --out <a folder>
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { angularSources, buildAngular } from "./types/angular.mjs";
import { dataTypes, elementTypes, functionTypes } from "./types/elements.mjs";
import { htmlData, manifest, webTypes } from "./types/editors.mjs";
import { frameworkTypes, vuePairs } from "./types/frameworks.mjs";
import { data, here, left, readElements, readFunctions } from "./types/read.mjs";

const at = process.argv.indexOf("--out");
const out = resolve(at > 0 ? process.argv[at + 1] : `${here}/dist`);
const write = (file, text) => {
  mkdirSync(dirname(`${out}/${file}`), { recursive: true });
  writeFileSync(`${out}/${file}`, text);
};

rmSync(`${out}/types`, { recursive: true, force: true });
const elements = readElements();
const functions = readFunctions(elements);

/** Whether an element's file gives out its class: one that doesn't can't be promised to be there. */
const gives = ({ file, className }) => existsSync(`${here}/dist/elements/${file}.js`) && new RegExp(`\\b${className}\\b`).test(readFileSync(`${here}/dist/elements/${file}.js`, "utf8"));

copyInto("base.d.ts");
write("types/data.d.ts", dataTypes(data));
for (const element of elements) write(`types/elements/${element.file}.d.ts`, elementTypes(element, data, gives(element)));
write("types/functions.d.ts", functionTypes(functions, data));
write("types/index.d.ts", `export * from "./base.js";\nexport * from "./data.js";\n${elements.map(({ file }) => `export * from "./elements/${file}.js";`).join("\n")}\n`);

for (const [name, text] of frameworkTypes(elements, data)) write(`types/${name}.d.ts`, text);

// Only there to be imported: what it says is all types.
write("types/none.js", "export {};\n");
copyFileSync(`${here}/src/types/svelte.js`, `${out}/svelte.js`);
write("vue.js", readFileSync(`${here}/src/types/vue.js`, "utf8").replace("/* made by scripts/types.mjs */ {}", JSON.stringify(vuePairs(elements))));

const { version } = JSON.parse(readFileSync(`${here}/package.json`, "utf8"));
for (const [file, list] of [["custom-elements.json", manifest(elements)], ["html-data.json", htmlData(elements)], ["web-types.json", webTypes(elements, version)]]) write(file, `${JSON.stringify(list)}\n`);

const angular = buildAngular(angularSources(elements, data), out);

console.log(`types: ${elements.length} elements, ${functions.length} functions and ${data.size} types of data, into ${out}`);
if (!angular) console.log("dist/angular isn't there: it takes @angular/compiler-cli, @angular/core and @angular/forms to make it");
console.log(`left out, since only React can give them: ${left.join(", ")}`);

function copyInto(file) {
  mkdirSync(`${out}/types`, { recursive: true });
  copyFileSync(`${here}/src/types/${file}`, `${out}/types/${file}`);
}

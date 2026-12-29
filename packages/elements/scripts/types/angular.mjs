/*
 * A directive for each element, which is how a template of Angular's knows what
 * one takes: without them it would have to be told to look away, for every
 * element of the page. They're made as sources, and Angular's own compiler makes
 * of those what a library has to be.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";

import { partNames } from "./frameworks.mjs";
import { here } from "./read.mjs";
import { bring, comment, filled, gaps, given, key, says } from "./write.mjs";

const short = (element) => element.className.replace(/Element$/, "");
const NATIVE_TYPES = { boolean: "Flag", number: "Numeric", string: "string", "number or words": "string | number" };
/** The value itself is said already. */
const KNOWN = new Set(["value", "checked"]);
/** A form of signals has a pattern of its own, which is not a word but a list of them, and would hand it to ours. */
const APART = new Set(["pattern"]);

function directive(element) {
  const { tag, className, value, two, events, props, native } = element;
  const itself = `${className}${filled(element)}`;
  const own = new Set(props.map((each) => each.name));
  const inputs = [];
  const fields = [];
  const outputs = [];
  const add = (doc, name, type, required) => {
    inputs.push(required ? `{ name: ${JSON.stringify(name)}, required: true }` : JSON.stringify(name));
    fields.push(`${comment([doc], "  ")}  ${key(name)}${required ? "!" : ""}: ${type};`);
  };
  for (const prop of props) if (!prop.name.includes("-")) add(says(prop), prop.name, `${short(element)}Props${filled(element)}[${JSON.stringify(prop.name)}]`, prop.required);
  if (value) add(value === "checked" ? "Whether it's on." : "What's in it.", value, `${short(element)}Props["${value}"]`);
  for (const { name, kind, values } of native.attributes) if (!own.has(name) && !KNOWN.has(name) && !APART.has(name)) add("", name, `${values ? `${values.map((each) => JSON.stringify(each)).join(" | ")} | (string & {})` : NATIVE_TYPES[kind]} | null | undefined`);
  const change = (prop, type, make) => {
    outputs.push(`"${prop}Change"`);
    fields.push(`  readonly ${prop}Change: OutputRef<${type}> = this.changes(${make});`);
  };
  for (const { prop, event, closes } of two) change(prop, closes ? "false" : events.find((each) => each.type === event).detail, `"${event}"${closes ? ", () => false" : ""}`);
  if (value === "value") change("value", "string", `"${element.native.element === "HTMLSelectElement" ? "change" : "input"}", () => this.element.value`);
  return `${comment([element.doc || element.about, `@see ${element.page}`])}@Directive({ selector: "${tag}", exportAs: "${short(element)[0].toLowerCase()}${short(element).slice(1)}", inputs: [${inputs.join(", ")}]${outputs.length ? `, outputs: [${outputs.join(", ")}]` : ""} })
export class ${short(element)}${gaps(element)} extends BiselDirective<${itself}> {
${fields.join("\n")}
}`;
}

export function angularSources(elements, data) {
  const body = `${elements.map(directive).join("\n\n")}

/** Goes where its \`slot\` says in the element round it, while it stays where it's written. */
@Directive({ selector: "bisel-part", inputs: ["slot"] })
export class BiselPart extends BiselDirective<BiselPartElement> {
  slot: ${partNames(elements)} | null | undefined;
}

/** All of them, for \`imports\`. An app only carries those its templates have. */
export const bisel = [BiselPart, ${elements.map(short).join(", ")}] as const;`;
  const names = ["Drawable", "Flag", "Numeric", "BiselPartElement", ...data.keys(), ...elements.flatMap((each) => [each.className, `${short(each)}Props`])];
  const native = [...new Set(elements.flatMap((each) => each.native.attributes.map(({ name }) => name)))].filter((each) => !KNOWN.has(each)).sort();
  const read = (file) => readFileSync(resolve(import.meta.dirname, "angular", file), "utf8");
  const tags = (test) => JSON.stringify(elements.filter(test).flatMap(({ tag }) => ["ngModel", "formControl", "formControlName", "formField"].map((each) => `${tag}[${each}]`)).join(","));
  const valued = (each) => !each.value && each.two.some(({ prop }) => prop === "value");
  const inWords = elements.filter((each) => valued(each) && each.props.find(({ name }) => name === "value").type.split("|").every((one) => /^\s*(string|DateString|T|null|"[^"]*")\s*$/.test(one))).map(({ tag }) => tag);
  const swap = (text, from, to) => {
    if (!text.includes(from)) throw new Error(`Nothing says ${from} any more`);
    return text.replace(from, to);
  };
  return {
    "base.ts": swap(read("base.ts"), "/* made by scripts/types.mjs */ []", JSON.stringify(native)),
    "forms.ts": [['/* checked */ ""', tags((each) => each.value === "checked")], ['/* typed */ ""', tags((each) => each.value === "value")], ['/* valued */ ""', tags(valued)], ["/* words */ false", `${JSON.stringify(inWords)}.includes(this.element.localName)`]].reduce((text, [from, to]) => swap(text, from, to), read("forms.ts")),
    "index.ts": `import { Directive, type OutputRef } from "@angular/core";\n${bring(body, names, "@bisel/elements")}import { BiselDirective } from "./base.js";\n\n${body}\n`,
  };
}

/** Has Angular make them, if it's there: for whoever builds the package it's among what it's built with. */
export function buildAngular(sources, out) {
  const from = [`${here}/package.json`, ...(process.env.ANGULAR ? [`${process.env.ANGULAR}/package.json`] : [])].map((each) => createRequire(each)).find((each) => {
    try { return each.resolve("@angular/compiler-cli/package.json"); } catch { return false; }
  });
  if (!from) return false;
  const modules = resolve(dirname(from.resolve("@angular/compiler-cli/package.json")), "../..");
  const at = `${out}/.angular`;
  rmSync(at, { recursive: true, force: true });
  mkdirSync(at, { recursive: true });
  for (const [file, text] of Object.entries(sources)) writeFileSync(`${at}/${file}`, text);
  writeFileSync(`${at}/tsconfig.json`, JSON.stringify({
    compilerOptions: { target: "ES2022", module: "ES2022", moduleResolution: "bundler", lib: ["ES2023", "DOM", "DOM.Iterable"], strict: true, declaration: true, skipLibCheck: true, experimentalDecorators: true, importHelpers: false, removeComments: false, types: [], rootDir: ".", outDir: "../angular", typeRoots: [], paths: { "@bisel/elements": ["../types/index.d.ts"], "*": [`${modules}/*`] } },
    angularCompilerOptions: { compilationMode: "partial", strictTemplates: true },
    files: Object.keys(sources),
  }, null, 2));
  rmSync(`${out}/angular`, { recursive: true, force: true });
  const { status, stdout, stderr } = spawnSync(process.execPath, [resolve(modules, "@angular/compiler-cli/bundles/src/bin/ngc.js"), "-p", `${at}/tsconfig.json`], { encoding: "utf8" });
  if (status) throw new Error(`Angular's compiler:\n${stdout}${stderr}`);
  rmSync(at, { recursive: true, force: true });
  // Editors read the comments in the types. In the script they'd only be carried about.
  const script = `${out}/angular/index.js`;
  writeFileSync(script, readFileSync(script, "utf8").replace(/^ *\/\*\*[\s\S]*?\*\/\n/gm, ""));
  return true;
}

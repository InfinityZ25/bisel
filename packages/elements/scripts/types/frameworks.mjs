/*
 * The same elements in the words of each framework: what its templates take, how
 * its events are written, and what it passes on to the native element. They're
 * all one list, so each framework only says how it differs.
 */
import { NATIVE } from "./read.mjs";
import { eventDoc } from "./elements.mjs";
import { BASE, bring, comment, dent, given, key, says, whole } from "./write.mjs";

/** With the gaps filled in by what they usually are: markup has nowhere to say anything else. */
const usual = (element, type) => element.generics.reduce((said, each) => said.replace(new RegExp(`\\b${each.name}\\b`, "g"), each.usual), type);
const short = (element) => element.className.replace(/Element$/, "");
const words = (names) => names.map((each) => JSON.stringify(each)).join(" | ");
const html = (name) => ({ acceptCharset: "accept-charset", httpEquiv: "http-equiv", htmlFor: "for", className: "class" })[name] ?? name.toLowerCase();
/** What can be said in an attribute: the rest is given as a property. */
const inWords = (prop) => ["string", "number", "boolean", "mixed", "node"].includes(prop.kind);
/** What markup can say of it. A list or a table of figures is JSON there, and how to write a figure is Intl's options. */
const asWords = (prop) => (prop.kind === "node" ? "string | number" : inWords(prop) ? given(prop) : prop.kind.startsWith("data") || /format/i.test(prop.name) ? "string" : null);

const imports = (from, names) => `import type { ${names.join(", ")} } from "${from}";`;
const kinds = [...new Set(["", ...Object.values(NATIVE)])];
const NAMES = kinds.map((each) => `${each}HTMLAttributes`);
const jsxListener = (type, itself) => `((event: ${type} & { currentTarget: ${itself} }) => void) | undefined`;
const jsxPart = "HTMLAttributes<BiselPartElement> & ClassAttributes<BiselPartElement> & { slot?: PartName }";
const solidNative = (name, itself) => `JSX.${/^(Details|Dialog)$/.test(name) ? `${name}Html` : `${name}HTML`}Attributes<${itself}>`;

/*
 * What each says of its own:
 *
 *   native     its list of what a native element takes, by React's name for it
 *   html       whether that list has HTML's names in it, and not React's
 *   attributes what's written there is an attribute before it's anything else: "words" when only what can be said in words
 *              is given that way, "all" when the rest is as well, "markup" when there's nothing but words
 *   both       a name of several words goes either way, maxHeight and max-height
 *   event      how one of the element's own is written, and listener what's put there
 *   hides      what it has by a name that would never be called here
 *   into       the module, the namespace and the list that all of it goes into
 *   tail       what there is beside the types
 */
const FRAMEWORKS = {
  react: {
    about: "React 19: `import \"@bisel/elements/react\"` once, anywhere. An app that's all React has `@bisel/react` itself.",
    head: imports("react", [...NAMES, "ClassAttributes", "ReactNode"]),
    native: (name, itself) => `${name}HTMLAttributes<${itself}> & ClassAttributes<${itself}> & { class?: string | undefined; children?: ReactNode }`,
    event: (type) => `on${type}`, listener: jsxListener,
    // React has an onClose of its own, for a <dialog> of its own: here nobody would ever call it.
    hides: (event) => event.prop,
    part: jsxPart,
    into: ["react", "namespace JSX", "IntrinsicElements"],
  },
  preact: {
    about: "Preact, from 10.29: `import \"@bisel/elements/preact\"` once, anywhere.",
    head: imports("preact", [...NAMES, "ClassAttributes", "ComponentChildren"]),
    native: (name, itself) => `${name}HTMLAttributes<${itself}> & ClassAttributes<${itself}> & { children?: ComponentChildren }`,
    event: (type) => `on${type}`, listener: jsxListener,
    part: jsxPart,
    into: ["preact", "namespace JSX", "IntrinsicElements"],
  },
  solid: {
    about: "Solid 2: `import \"@bisel/elements/solid\"` once, anywhere. It writes attributes, so what isn't a word, a figure or a yes is a property: `prop:rows={rows()}`. A name of several words is spelled as in HTML, `max-height`, or it would be lost. What happens has a capital: `onChecked-change`.",
    head: imports("@solidjs/web", ["JSX"]),
    native: solidNative, html: true, attributes: "words",
    event: (type) => `on${type[0].toUpperCase()}${type.slice(1)}`, listener: jsxListener,
    part: "JSX.HTMLAttributes<BiselPartElement> & { slot?: PartName }",
    into: ["@solidjs/web", "namespace JSX", "IntrinsicElements"],
  },
  "solid-1": {
    about: "Solid 1: `import \"@bisel/elements/solid-1\"` once, anywhere. A name of several words is spelled as in HTML, `max-height`, or it would be lost where it's a plain word. What happens is `on:checked-change`, or `onChecked-change`, which goes for Solid 2 as well.",
    head: imports("solid-js", ["JSX"]),
    native: solidNative, html: true, attributes: "all",
    event: (type) => [`on:${type}`, `on${type[0].toUpperCase()}${type.slice(1)}`], listener: jsxListener,
    part: "JSX.HTMLAttributes<BiselPartElement> & { slot?: PartName }",
    into: ["solid-js", "namespace JSX", "IntrinsicElements"],
  },
  svelte: {
    about: "Svelte 5: `import \"@bisel/elements/svelte\"` once, in src/app.d.ts for one. There's no `bind:` for an element that isn't the browser's own, so what goes both ways is said in two: `checked={on} onchecked-change={(event) => (on = event.detail)}`.",
    head: imports("svelte/elements", ["DOMAttributes", ...kinds.map((each) => `HTML${each}Attributes`)]),
    native: (name, itself) => (name ? `Omit<HTML${name}Attributes, keyof DOMAttributes<any>> & DOMAttributes<${itself}>` : `HTMLAttributes<${itself}>`),
    html: true, both: true,
    event: (type) => `on${type}`, listener: (type, itself) => `((event: ${type} & { currentTarget: ${itself} }) => void) | null | undefined`,
    part: "HTMLAttributes<BiselPartElement> & { slot?: PartName }",
    into: ["svelte/elements", null, "SvelteHTMLElements"],
    tail: `/**
 * For svelte.config.js: \`compilerOptions: { warningFilter }\`. Svelte takes any element it doesn't know for one that can't be
 * pressed, and warns of an \`onclick\` on a <bisel-button>, which is a button inside. This leaves out those warnings and no others.
 */
export declare function warningFilter(warning: { code: string; message: string }): boolean;`,
  },
  astro: {
    about: "Astro: `import \"@bisel/elements/astro\"` once, in src/env.d.ts for one. What's written in a page of Astro's is HTML and nothing more, so names are HTML's, `max-height`, a list is JSON, and what happens is for a script to hear.",
    head: "",
    native: (name) => `astroHTML.JSX.${name}HTMLAttributes`,
    html: true, attributes: "markup",
    event: () => [],
    part: "astroHTML.JSX.HTMLAttributes & { slot?: PartName }",
    into: ["", "namespace astroHTML.JSX", "DefinedIntrinsicElements"],
  },
  vue: {
    about: "Vue 3.5: `import \"@bisel/elements/vue\"` once brings the types, and `bisel` from it goes in the settings of the compiler.",
    head: imports("vue", [...NAMES, "EmitFn", "ReservedProps"]),
    native: (name) => `${name}HTMLAttributes`,
    html: true, vue: true,
    event: () => [],
    part: "new () => BiselPartElement & { $props: HTMLAttributes & ReservedProps & { slot?: PartName } }",
    into: ["vue", null, "GlobalComponents"],
    tail: `/**
 * For Vue's compiler, so that it knows the elements for what they are:
 *
 *     vue({ template: { compilerOptions: bisel } })              // vite.config.js
 *     export default defineNuxtConfig({ vue: { compilerOptions: bisel } })
 *     Object.assign(app.config.compilerOptions, bisel)           // templates compiled in the page
 *
 * With it \`v-model\` does on every control what it does on an input, \`v-model:open\` and the like go both ways. A
 * name of several words is written as HTML has it, so a page that comes from a server has \`max-height\` and not \`maxheight\`.
 */
export declare const bisel: { isCustomElement: (tag: string) => boolean; nodeTransforms: ((node: any) => void)[] };`,
  },
};

/** What's the element's own, spelled as the framework has it. What's the same everywhere is only said once, in its own file. */
function own(element, how) {
  const itself = `${element.className}${element.generics.length ? `<${element.generics.map((each) => each.usual).join(", ")}>` : ""}`;
  const lines = [];
  const add = (doc, name, type) => lines.push(`${comment([doc], "  ")}  ${key(name)}?: ${dent(usual(element, type))}${/\| undefined$/.test(type) ? "" : " | undefined"};`);
  if (how.attributes) {
    const props = [...element.props];
    if (element.value) props.push({ name: element.value, attr: element.value, kind: element.value === "checked" ? "boolean" : "string", type: element.value === "checked" ? "boolean" : "string", doc: element.value === "checked" ? "Whether it's on." : "What's in it." });
    for (const prop of props) {
      const type = how.attributes === "markup" ? asWords(prop) : how.attributes === "all" ? given({ ...prop, required: false }) : inWords(prop) ? asWords(prop) : null;
      if (type) add(says(prop), prop.attr, type);
      if (how.attributes !== "markup" && !prop.name.includes("-")) add(says(prop), `prop:${prop.name}`, prop.kind === "node" ? "Drawable" : `${whole(prop.type)} | null`);
    }
  }
  if (how.both) for (const prop of element.props) if (prop.attr !== prop.name && inWords(prop)) add(says(prop), prop.attr, asWords({ ...prop, required: false }));
  for (const event of element.events) for (const name of [how.event(event.type)].flat()) add(eventDoc(element, event), name, how.listener(`${short(element)}Events["${event.type}"]`, itself));
  return { itself, text: `export interface ${short(element)}Given${how.attributes ? "" : ` extends ${short(element)}Props`} {${lines.length ? `\n${lines.join("\n")}\n` : ""}}` };
}

/** What it says, once more as what's given to it: one that's only listened to would otherwise be given nothing it knows. */
const heardOf = (element) => (element.events.length ? ` & { ${element.events.map(({ prop, type }) => `${prop}?: (event: ${short(element)}Events["${type}"]) => void`).join("; ")} }` : "");

/** What `v-model` and `v-model:open` are of, and what they're told back. Without an argument it's the value, where the element has one. */
function modelsOf(element) {
  const { value, two, props, events } = element;
  const models = {};
  for (const { prop, event, closes } of two) models[prop] = closes ? "false" : events.find((each) => each.type === event).detail;
  if (value) models[value] = value === "checked" ? "boolean" : "string";
  const main = value ?? ["value", "checked"].find((each) => each in models);
  if (!main && !Object.keys(models).length) return "";
  const given = value ? `${value === "checked" ? "boolean" : "string | number"} | null` : main && `${whole(props.find((each) => each.name === main).type)} | null`;
  const told = [...(main ? [["modelValue", models[main]]] : []), ...Object.entries(models)].map(([name, type]) => `"onUpdate:${name}"?: (value: ${type}) => void`);
  // Vue keeps what's typed itself, and has a few ways to.
  const how = value === "value" ? ['modelModifiers?: { trim?: true; number?: true; lazy?: true }'] : [];
  return ` & { ${[...(main ? [`modelValue?: ${given} | undefined`] : []), ...how, ...told].map((each) => usual(element, each)).join("; ")} }`;
}

function framework(name, how, elements, data) {
  const [module, inside, list] = how.into;
  const entries = elements.map((element) => {
    const { itself, text } = own(element, how);
    const native = how.native(NATIVE[element.native.element] ?? "", itself);
    const without = [...element.native.without.map(how.html ? html : (each) => each), ...(how.hides ? element.events.filter((each) => /^[a-z]+$/.test(each.type)).map(how.hides) : [])];
    if (how.vue) return { given: "", line: `${comment([element.doc || element.about, `@see ${element.page}`], "  ")}  "${element.tag}": Of<${itself}, ${native}, ${short(element)}Props${modelsOf(element)}${heardOf(element)}, ${element.events.length ? `${short(element)}Events` : "{}"}${without.length ? `, ${words(without)}` : ""}>;` };
    return { element, given: text, line: `${comment([element.doc || element.about, `@see ${element.page}`], "  ")}  "${element.tag}": Of<${native}, ${short(element)}Given${without.length ? `, ${words(without)}` : ""}>;` };
  });
  const body = `/** What a framework gives any element of its kind, less what ours calls otherwise or has no use for, and what's its own. */
${how.vue ? `type Of<It, Native, Given, Events, Without extends string = never> = new () => It & {
  $props: Omit<Native, keyof Given | Without> & Given & ReservedProps;
  $emit: EmitFn<{ [Type in keyof Events]: (event: Events[Type]) => void }>;
  $slots: { default?: () => any };
};` : "type Of<Native, Given, Without extends string = never> = Omit<Native, keyof Given | Without> & Given;"}
type PartName = ${partNames(elements)} | null | undefined;

${entries.map((each) => each.given).filter(Boolean).map((each) => `${each}\n\n`).join("")}export interface BiselElements {
  /** Goes where its \`slot\` says in the element round it, while it stays where it's written. */
  "bisel-part": ${how.part};
${entries.map((each) => each.line).join("\n")}
}

declare ${module ? `module "${module}"` : "global"} {
${inside ? `  ${inside} {\n    interface ${list} extends BiselElements {}\n  }` : `  interface ${list} extends BiselElements {}`}
}`;
  return `/* ${how.about} */\n${how.head ? `${how.head}\n` : ""}${bring(body, BASE, "./base.js")}import type { BiselPartElement } from "./base.js";\n${bring(body, [...data.keys()], "./data.js")}${bring(body, elements.flatMap((each) => [each.className, `${short(each)}Events`, `${short(each)}Props`]), "./index.js")}\n${body}\n${how.tail ? `\n${how.tail}\n` : ""}`;
}

/** Every place there is for a part, and the ones for each row or item, which begin the same and end with which. */
export function partNames(elements) {
  const plain = new Set();
  const each = new Set();
  for (const { parts } of elements) for (const { name } of parts) name.includes(":") ? each.add(name.slice(0, name.indexOf(":"))) : plain.add(name);
  return `${words([...plain].sort())} | \`\${${words([...each].sort())}}:\${string}\``;
}

/** What goes both ways, element by element, and the names of several words: what Vue's compiler is told. */
export function vuePairs(elements) {
  const pairs = {};
  const ours = new Set();
  for (const element of elements) {
    const two = {};
    for (const { prop, event, closes } of element.two) two[prop] = closes ? [event, "false"] : [event];
    const [main] = Object.keys(two).filter((each) => each === "value" || each === "checked");
    if (main) two[""] = main;
    if (Object.keys(two).length) pairs[element.tag] = two;
    for (const { attr, name } of element.props) if (attr !== name) ours.add(attr);
  }
  return { pairs, words: [...ours].sort() };
}

export const frameworkTypes = (elements, data) => Object.entries(FRAMEWORKS).map(([name, how]) => [name, framework(name, how, elements, data)]);

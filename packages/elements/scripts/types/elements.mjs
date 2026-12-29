/*
 * A .d.ts for each element: what can be given to it, what it says, and what it
 * is once it's in the page. And one with the data they all take.
 */
import { BASE, bring, comment, dent, filled, gaps, given, key, says, starts, whole } from "./write.mjs";

/** What a control passes on from the native one in it, as src/host has it. */
const CONTROL = [
  ["readonly validity: ValidityState | undefined", ""], ["readonly validationMessage: string | undefined", ""], ["readonly willValidate: boolean | undefined", ""],
  ["readonly form: HTMLFormElement | null | undefined", "The form it's in."],
  ["checkValidity(): boolean", ""], ["reportValidity(): boolean", ""], ["setCustomValidity(message: string): void", ""],
];
const WRITTEN = [["selectionStart: number | null | undefined", ""], ["selectionEnd: number | null | undefined", ""], ["select(): void", ""], ["setSelectionRange(start: number | null, end: number | null, direction?: \"forward\" | \"backward\" | \"none\"): void", ""]];
/** The attributes that can be read and set as properties, on what's a control or a button. */
const REFLECTED = { disabled: "boolean", required: "boolean", readOnly: "boolean", multiple: "boolean", name: "string", type: "string", placeholder: "string", min: "string", max: "string", step: "string", pattern: "string" };
const ON_BUTTONS = new Set(["disabled", "name", "type"]);
const nameOf = (line) => /^(?:readonly )?(\w+)/.exec(line)[1];

const eventType = ({ detail, answer, sets, args }) => (answer ? `BiselAsk<${detail}, ${answer}>` : detail === "undefined" ? "BiselEvent" : `BiselEvent<${detail}${sets && args ? `, ${args}` : ""}>`);
export const eventDoc = (element, event) => {
  const { sets, takes, asks } = event;
  const pair = element.two.find((each) => each.prop === sets);
  return [event.doc, sets ? (pair.closes ? `It closed itself: \`${sets}\` is false now.` : `\`${sets}\` has another value, and it's in \`detail\`.`) : takes.length === 1 && !event.doc ? "" : "", asks ? "Only listen when there's something to do: it looks different with a listener." : "", event.answer ? "What's done about it goes in \`answer\`." : ""].filter(Boolean).join(" ");
};

function members(element) {
  const { props, events, methods, value, control, reflects, drawsContent, className } = element;
  const own = new Set(props.map((each) => each.name));
  const lines = [];
  const add = (doc, text) => lines.push(`${comment([doc], "  ")}  ${text}`);
  for (const prop of props) {
    if (prop.name.includes("-")) continue;
    const doc = says(prop);
    const type = dent(prop.type);
    if (prop.inherited) {
      // An HTMLElement has one already, and it's still one of those.
      const { type: its, method } = prop.inherited;
      if (!method && its === prop.type) add(doc, `${prop.name}: ${its};`);
      else add([doc, method ? "Only to be set: read, it's what it is on every element." : "Read, it's the words it was given."].filter(Boolean).join(" "), `get ${prop.name}(): ${its};\n  set ${prop.name}(value: ${given(prop)});`);
    } else if (prop.kind === "boolean") add(doc, `${prop.name}: boolean;`);
    else if (prop.kind === "node") add(doc, `${prop.name}: Drawable;`);
    else add(doc, `${prop.name}: ${whole(type)} | undefined;`);
  }
  if (value === "checked") add("Whether it's on, as the control in it says.", "checked: boolean;"), own.add("checked");
  if (value === "value") add("What's in it, as the control in it says.", "value: string;"), own.add("value");
  if (drawsContent) add("What to draw in it, for whoever has to know how it is. Without one it's its children.", `drawContent: ${whole(drawsContent)} | undefined;`);
  if (reflects) for (const [name, type] of Object.entries(REFLECTED)) if (!own.has(name) && (control || ON_BUTTONS.has(name)) && !(value === "checked" && !["disabled", "required", "name"].includes(name))) add("", `${name}: ${type};`);
  if (control) for (const [line, doc] of [...CONTROL, ...(value === "value" && element.native.element !== "HTMLSelectElement" ? WRITTEN : [])]) if (!own.has(nameOf(line))) add(doc, `${line};`);
  for (const { name, takes, back, doc } of methods) add(doc, `${name}${takes}: ${back};`);
  if (events.length) {
    const map = `${className}EventMap${filled(element)}`;
    const itself = `${className}${filled(element)}`;
    for (const verb of ["add", "remove"]) lines.push(`  ${verb}EventListener<Type extends keyof ${map}>(type: Type, listener: (this: ${itself}, event: ${map}[Type]) => void, options?: boolean | ${verb === "add" ? "AddEventListenerOptions" : "EventListenerOptions"}): void;\n  ${verb}EventListener(type: string, listener: EventListenerOrEventListenerObject, options?: boolean | ${verb === "add" ? "AddEventListenerOptions" : "EventListenerOptions"}): void;`);
  }
  return lines.join("\n");
}

/** `exported` says whether the element's own file gives out its class. */
export function elementTypes(element, data, exported) {
  const { name, tag, className, page, props, events } = element;
  const short = className.replace(/Element$/, "");
  const hidden = props.filter((each) => each.inherited?.method).map((each) => JSON.stringify(each.name));
  const parts = element.parts.filter((each) => !each.name.includes(":"));
  const body = `${comment([`What can be given to a \`<${tag}>\`.`])}export interface ${short}Props${gaps(element)} {
${props.map((prop) => `${comment([says(prop)], "  ")}  ${key(prop.name)}${prop.required ? "" : "?"}: ${dent(given(prop))}${prop.required ? "" : " | undefined"};`).join("\n")}
${element.value ? `${comment([element.value === "checked" ? "Whether it's on." : "What's in it."], "  ")}  ${element.value}?: ${element.value === "checked" ? "Flag" : "string | number"} | null | undefined;\n` : ""}}

${events.length ? `${comment([`What a \`<${tag}>\` says.`])}export interface ${short}Events${gaps(element)} {
${events.map((event) => `${comment([eventDoc(element, event)], "  ")}  ${key(event.type)}: ${dent(eventType(event))};`).join("\n")}
}
export interface ${className}EventMap${gaps(element)} extends Omit<HTMLElementEventMap, keyof ${short}Events>, ${short}Events${filled(element)} {}

` : ""}${comment([element.doc || element.about, parts.length ? `Parts: ${parts.map((each) => `\`${each.name}\``).join(", ")}, each as an attribute for words or a \`<bisel-part slot="…">\` for anything else.` : "", `@see ${page}`])}export interface ${className}${gaps(element)} extends ${hidden.length ? `Omit<BiselElement, ${hidden.join(" | ")}>` : "BiselElement"} {
${members(element)}
}
${exported ? `export declare const ${className}: { new ${gaps(element)}(): ${className}${filled(element)}; prototype: ${className} };\n` : ""}
declare global {
  interface HTMLElementTagNameMap {
    "${tag}": ${className};
  }
}
`;
  const bound = new Set([...element.generics.map((each) => each.name)]);
  return `${bring(body, BASE, "../base.js")}${bring(body, [...data.keys()].filter((each) => !bound.has(each)), "../data.js")}\n${body.replace(/\{\n\n\}/g, "{}")}${exported ? "" : `export {};\n`}`;
}

export function dataTypes(data) {
  const body = [...data.values()].map(({ name, params, doc, text }) => `${comment([doc])}export type ${name}${params ? `<${params}>` : ""} = ${text};`).join("\n\n");
  return `/* The data Bisel's elements take, in the words of Bisel's own types. */\n${bring(body, BASE, "./base.js")}\n${body}\n`;
}

/** What isn't an element: toast, sound, setAppearance. */
export function functionTypes(functions, data) {
  const body = functions.map(({ doc, text }) => `${comment([doc])}export ${text};`).join("\n");
  return `/* What isn't an element: plain functions, that any handler can call, and the values that go with them. */\n${bring(body, BASE, "./base.js")}${bring(body, [...data.keys()], "./data.js")}export type * from "./data.js";\n\n${body}\n`;
}

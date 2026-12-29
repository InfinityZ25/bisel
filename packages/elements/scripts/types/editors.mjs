/*
 * The same for editors that don't read types: the manifest that tools for
 * custom elements share, VS Code's list for HTML and JetBrains' web-types. Each
 * says what can be written in markup, and where to read more.
 */
import { eventDoc } from "./elements.mjs";
import { partNames } from "./frameworks.mjs";
import { home } from "./read.mjs";
import { says } from "./write.mjs";

const isAttribute = (prop) => prop.kind !== "draw" && (prop.kind !== "function" || /format/i.test(prop.name));
/** What's in the attribute, where that isn't the same as what the property takes. */
const written = (prop) => (prop.kind.startsWith("data") ? "As JSON." : prop.kind === "function" ? "As JSON: what `Intl.NumberFormat` takes, and its `locale`." : prop.kind === "node" ? "Words. For anything else, a `<bisel-part>`." : "");
const lines = (...all) => all.filter(Boolean).join(" ");
const flat = (type) => type.replace(/\/\*\*[\s\S]*?\*\/\s*/g, "").replace(/\s+/g, " ");
const typed = (type) => (type.length > 400 ? undefined : { text: flat(type) });
const valueProp = ({ value }) => (value === "checked" ? { name: "checked", attr: "checked", kind: "boolean", type: "boolean", doc: "Whether it's on. In markup, whether it starts so." } : value ? { name: "value", attr: "value", kind: "string", type: "string", doc: "What's in it. In markup, what it starts with." } : null);
/** Its own, the value the browser keeps for it, and what the native element in it takes. */
function attributes(element) {
  const own = [valueProp(element), ...element.props.filter(isAttribute)].filter(Boolean);
  const names = new Set(own.map((each) => each.attr));
  return [
    ...own.map((prop) => ({ prop, name: prop.attr, kind: prop.kind, type: prop.kind === "node" || prop.kind.startsWith("data") || prop.kind === "function" ? "string" : flat(prop.type), values: prop.values, initial: prop.initial?.replace(/^"|"$/g, ""), doc: lines(says(prop), written(prop)), required: prop.required })),
    ...element.native.attributes.filter((each) => !names.has(each.name)).map((each) => ({ name: each.name, kind: each.kind, type: each.kind === "number or words" ? "string" : each.kind, values: each.values, doc: `As on a native ${NATIVES[element.native.element]}.` })),
  ];
}
const NATIVES = { HTMLAnchorElement: "link", HTMLButtonElement: "button", HTMLDetailsElement: "`<details>`", HTMLDialogElement: "`<dialog>`", HTMLFieldSetElement: "`<fieldset>`", HTMLFormElement: "form", HTMLInputElement: "input", HTMLLIElement: "`<li>`", HTMLSelectElement: "`<select>`", HTMLTextAreaElement: "`<textarea>`", HTMLTimeElement: "`<time>`" };
const about = (element) => element.doc || element.about;

/** https://github.com/webcomponents/custom-elements-manifest */
export function manifest(elements) {
  return {
    schemaVersion: "2.1.0",
    modules: elements.map((element) => ({
      kind: "javascript-module",
      path: `dist/elements/${element.file}.js`,
      declarations: [{
        kind: "class", customElement: true, name: element.className, tagName: element.tag, description: `${about(element)}\n\n${element.page}`, summary: element.about || undefined, superclass: { name: "HTMLElement" },
        attributes: attributes(element).map(({ prop, name, type, initial, doc, values }) => ({ name, description: doc || undefined, type: { text: values?.length && !prop ? `${values.map((each) => JSON.stringify(each)).join(" | ")} | string` : type }, default: initial, fieldName: prop?.name })),
        members: [
          ...[valueProp(element), ...element.props].filter(Boolean).map((prop) => ({ kind: "field", name: prop.name, description: says(prop) || undefined, type: typed(prop.type), default: prop.initial, attribute: isAttribute(prop) ? prop.attr : undefined })),
          ...element.methods.map(({ name, doc, back }) => ({ kind: "method", name, description: doc || undefined, return: { type: typed(back) } })),
        ],
        events: element.events.map((event) => ({ name: event.type, description: eventDoc(element, event) || undefined, type: typed(`CustomEvent<${event.detail}>`) })),
        slots: [...(element.takesChildren ? [{ name: "", description: "What's in it." }] : []), ...element.parts.map(({ name, doc }) => ({ name, description: lines(doc, `In a \`<bisel-part slot="${name}">\`.`) }))],
      }],
      exports: [
        { kind: "js", name: element.className, declaration: { name: element.className, module: `dist/elements/${element.file}.js` } },
        { kind: "custom-element-definition", name: element.tag, declaration: { name: element.className, module: `dist/elements/${element.file}.js` } },
      ],
    })),
  };
}

const PART = "Goes where its `slot` says in the element round it, while it stays where it's written.";
const places = (elements) => [...new Set(elements.flatMap(({ parts }) => parts.map(({ name }) => name)))].sort();

/** https://github.com/microsoft/vscode-custom-data. VS Code takes it from the setting html.customData. */
export function htmlData(elements) {
  const markdown = (value) => (value ? { kind: "markdown", value } : undefined);
  const listed = ({ events, parts }) => [events.length && `Says: ${events.map((each) => `\`${each.type}\``).join(", ")}.`, parts.length && `Parts: ${parts.map((each) => `\`${each.name}\``).join(", ")}.`].filter(Boolean).join("\n\n");
  return {
    version: 1.1,
    tags: [
      ...elements.map((element) => ({
        name: element.tag,
        description: markdown([about(element), listed(element)].filter(Boolean).join("\n\n")),
        attributes: attributes(element).map(({ name, kind, values, doc, required }) => ({ name, description: markdown(lines(required && "Required.", doc)), valueSet: kind === "boolean" ? "v" : undefined, values: values?.map((each) => ({ name: each })) })),
        references: [{ name: "Bisel", url: element.page }],
      })),
      { name: "bisel-part", description: markdown(PART), attributes: [{ name: "slot", description: markdown("Which place. Without it, it's one of several that are laid out one by one."), values: places(elements).map((name) => ({ name })) }], references: [{ name: "Bisel", url: `${home}/docs` }] },
    ],
  };
}

/** https://github.com/JetBrains/web-types. Their editors find it by the web-types field of package.json. */
export function webTypes(elements, version) {
  const boolean = (kind) => kind === "boolean";
  return {
    $schema: "https://raw.githubusercontent.com/JetBrains/web-types/master/schema/web-types.json",
    name: "@bisel/elements", version, "description-markup": "markdown", "js-types-syntax": "typescript",
    contributions: {
      html: {
        elements: [
          ...elements.map((element) => ({
            name: element.tag, description: about(element), "doc-url": element.page,
            attributes: attributes(element).map(({ name, kind, type, values, doc, initial, required }) => ({
              name, description: doc || undefined, required: required || undefined, default: initial,
              value: boolean(kind) ? { type: "boolean", required: false } : values ? { kind: "plain", type: values.map((each) => JSON.stringify(each)).join(" | ") } : { kind: "plain", type },
            })),
            slots: element.parts.map(({ name, doc }) => ({ name, description: doc || undefined })),
            js: {
              events: element.events.map((event) => ({ name: event.type, description: eventDoc(element, event) || undefined })),
              properties: [valueProp(element), ...element.props].filter(Boolean).map((prop) => ({ name: prop.name, description: says(prop) || undefined, type: typed(prop.type)?.text })),
            },
          })),
          { name: "bisel-part", description: PART, "doc-url": `${home}/docs`, attributes: [{ name: "slot", description: "Which place. Without it, it's one of several that are laid out one by one.", value: { kind: "plain", type: partNames(elements) } }] },
        ],
      },
    },
  };
}

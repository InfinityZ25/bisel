/* Small things that all the writers of types use. */

/** A comment over whatever comes next, that can't end before it should. */
export function comment(lines, inset = "") {
  const text = lines.filter(Boolean).join("\n").replace(/\*\//g, "*\\/");
  if (!text) return "";
  return text.includes("\n") || text.length > 160 ? `${inset}/**\n${wrap(text).map((line) => `${inset} * ${line}`.trimEnd()).join("\n")}\n${inset} */\n` : `${inset}/** ${text} */\n`;
}
const wrap = (text) => text.split("\n").flatMap((line) => {
  const out = [""];
  for (const word of line.split(" ")) {
    if (out.at(-1).length + word.length > 116 && out.at(-1)) out.push("");
    out[out.length - 1] += `${out.at(-1) ? " " : ""}${word}`;
  }
  return out;
});
export const key = (name) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name));
export const dent = (text, by = "  ") => text.replace(/\n/g, `\n${by}`);
/** In brackets, where what follows would only belong to what a function gives back. */
export const whole = (type) => (/=>/.test(type) ? `(${type})` : type);
const orNull = (type) => (/\| null$/.test(type) && !/=>/.test(type) ? type : `${whole(type)} | null`);

/** What it's called with its gaps filled in by what they usually are, or left as gaps. */
export const gaps = (element) => (element.generics.length ? `<${element.generics.map((each) => `${each.name}${each.bound ? ` extends ${each.bound}` : ""} = ${each.usual}`).join(", ")}>` : "");
export const filled = (element) => (element.generics.length ? `<${element.generics.map((each) => each.name).join(", ")}>` : "");

/** How something begins, when it isn't said: for a comment. */
export const starts = ({ initial }) => (initial !== undefined && initial !== "undefined" ? `Starts as \`${initial.replace(/^"|"$/g, "")}\`.` : "");
export const says = (prop) => [prop.doc, starts(prop)].filter(Boolean).join(" ");

/** The type of a prop where it's written in markup or given by a framework. */
export function given(prop) {
  if (prop.kind === "node") return "Drawable";
  if (prop.kind === "boolean") return "Flag | null";
  if (prop.kind === "number") return `${prop.type === "number" ? "Numeric" : prop.type} | null`;
  return prop.required ? prop.type : orNull(prop.type);
}

/** The names a file uses from another, as the line that brings them in. */
export function bring(text, names, from) {
  const used = names.filter((name) => new RegExp(`(?<![\\w."'-])${name}(?![\\w"'-])`).test(text));
  return used.length ? `import type { ${used.sort().join(", ")} } from "${from}";\n` : "";
}
export const BASE = ["Drawable", "Flag", "Numeric", "PartProps", "Styles", "BiselEvent", "BiselAsk", "BiselElement"];

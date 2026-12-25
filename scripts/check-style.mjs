/* The parts of STYLE.md a script can see. Prints file:line for each break and fails if there's any. */
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import ts from "typescript";

const root = resolve(import.meta.dirname, "..");
const looksAgain = "no :not() inside :has(): Chromium then looks at the whole page again for every element that's added to it";
const rules = [
  [/\btransition-all\b|transition(-property)?:\s*all\b/, "name the properties that change, never all of them"],
  [/\btext-\[[\d.]+(px|rem|em)\]|\btext-(xs|sm|base|lg|[2-9]?xl)\b/, "use one of the seven type sizes"],
  [/\brounded(-[a-z]{1,2})?-(sm|md|lg|xl|[2-4]xl)\b|\brounded(-[a-z]{1,2})?-\[(?!2px\]|3px\]|4px\]|calc\(|max\()/, "use a radius from the table"],
  [/#[\da-f]{3,8}\b(?![^`"']*\))/i, "colours live in tokens.css"],
  [/\b(bg|text|border|ring|fill|stroke)-(gray|slate|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d/, "use a token, not a palette colour"],
  [/\bactive:scale-/, "use press or press-wide"],
  [/\bstroke-\[|strokeWidth=(?!"1\.75"|\{2\})|\bstroke-\d/, "icons have one stroke, and icon-strong for small marks"],
  [/\bz-\[?\d{3,}/, "floating things use the top layer, not z-index"],
  [/\bhas-\[[^\]]*:not\(/, looksAgain],
  [/\b(pl|pr|ml|mr|left|right|border-l|border-r|rounded-l|rounded-r|text-left|text-right)-(?!1\/2|\[calc)/, "use start and end, so it mirrors"],
];

const breaks = [];
const files = readdirSync(resolve(root, "src/components")).filter((name) => name.endsWith(".tsx"));
for (const name of files) {
  const path = `src/components/${name}`;
  const text = readFileSync(resolve(root, path), "utf8");
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const at = (position) => source.getLineAndCharacterOfPosition(position).line + 1;
  const visit = (node) => {
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node))
      for (const [pattern, why] of rules) if (pattern.test(node.text)) breaks.push(`${path}:${at(node.getStart())}  ${why}: ${pattern.exec(node.text)[0]}`);
    // Words belong in lib/say, or they'd only ever be English.
    if (ts.isJsxText(node) && node.parent.openingElement?.tagName.getText() !== "Kbd" && /\p{L}{2}/u.test(node.text)) breaks.push(`${path}:${at(node.getStart())}  words live in lib/say: ${node.text.trim()}`);
    if (ts.isJsxAttribute(node) && ["aria-label", "title", "placeholder", "alt"].includes(node.name.getText()) && node.initializer && ts.isStringLiteral(node.initializer) && /\p{L}{2}/u.test(node.initializer.text)) breaks.push(`${path}:${at(node.getStart())}  words live in lib/say: ${node.initializer.text}`);
    ts.forEachChild(node, visit);
  };
  visit(source);
}
// With one selector anywhere that asks about the style attribute, Chromium does its sums again for everything that's moved by one.
const sheets = ["src", "site"].flatMap((folder) => readdirSync(resolve(root, folder), { recursive: true }).filter((name) => name.endsWith(".css") && !/^(dist|\.\w+)\//.test(name)).map((name) => `${folder}/${name}`));
for (const path of sheets)
  readFileSync(resolve(root, path), "utf8").split("\n").forEach((line, at) => {
    if (/\[style\W/.test(line)) breaks.push(`${path}:${at + 1}  give it an attribute of its own, not one that reads the style: ${line.trim()}`);
    if (/:has\((?:[^()]|\([^()]*\))*:not\(/.test(line)) breaks.push(`${path}:${at + 1}  ${looksAgain}: ${line.trim()}`);
    if (path.startsWith("src/") && /(?:^|[\s,])(?:html|body|:root)[^\s,{]*:has\(/.test(line)) breaks.push(`${path}:${at + 1}  no :has() on the page itself: Chromium then looks for it in everything that changes. Say it with an attribute: ${line.trim()}`);
    // Tailwind only writes these down on a page where some class uses them.
    if (path.startsWith("site/samples/") && /var\(--(?:text|color|radius|shadow|container)-/.test(line)) breaks.push(`${path}:${at + 1}  ask for the library's own, --bisel-…: ${line.trim()}`);
  });
// Every element takes them from there, and Safari goes over them all again at each change. One place knows when to say it.
for (const name of readdirSync(resolve(root, "src"), { recursive: true }).filter((each) => /\.tsx?$/.test(each) && each !== "lib/bottom.ts"))
  readFileSync(resolve(root, "src", name), "utf8").split("\n").forEach((line, at) => {
    if (/(documentElement|document\.body)(!|\))*\.style\.setProperty/.test(line)) breaks.push(`src/${name}:${at + 1}  not on the page itself: Safari then works out every element again. Put it on what needs it: ${line.trim()}`);
  });
for (const each of breaks) console.error(each);
console.log(breaks.length ? `${breaks.length} to fix` : `Style: ${files.length} files follow STYLE.md`);
process.exit(breaks.length ? 1 : 0);

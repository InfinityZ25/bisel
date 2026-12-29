/* Builds dist/: one JavaScript and one type file per source file, the styles, and the compiled stylesheet. */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { compile, Polyfills } from "@tailwindcss/node";
import { Features, transform } from "lightningcss";
import { runnerImport } from "vite";

import { broad, careless } from "./broad.mjs";
import { classes } from "./classes.ts";
import { pure } from "./pure.ts";
import { reminded } from "./reminders.ts";
import { spreadOut } from "./spread.mjs";

rmSync("dist", { recursive: true, force: true });
execFileSync("node_modules/.bin/tsc", ["-p", "tsconfig.build.json"], { stdio: ["ignore", "inherit", "pipe"] });
const { rename, sheet, families, parts } = await classes();
for (const file of readdirSync("dist", { recursive: true })) if (file.endsWith(".js")) writeFileSync(`dist/${file}`, pure(reminded(rename(readFileSync(`dist/${file}`, "utf8"), file), file), file));

const targets = { chrome: 125 << 16, safari: 18 << 16, ios_saf: 18 << 16, firefox: 129 << 16 };
function small(css) {
  // Twice, as Tailwind does: rules that only become neighbours the first time are joined the second.
  for (let time = 0; time < 2; time++) css = spreadOut(transform({ filename: "styles.css", code: Buffer.from(css), minify: true, targets, include: Features.Nesting }).code);
  return timed(transform({ filename: "styles.css", code: Buffer.from(css), minify: true }).code.toString());
}
/** What an animation goes by, said on its own. It's written into `animation` here, where no browser reads it: then there's no animation at all. */
function timed(css) {
  return css.replace(/([{;])animation:([^;{}]*?) (scroll\([^)]*\)|view\([^)]*\)|--[\w-]+)(?=[;}])/g, "$1animation:$2;animation-timeline:$3");
}
// For apps with Tailwind: the tokens as its utilities, and the components already compiled.
mkdirSync("dist/styles");
for (const file of ["tailwind.css", "tokens.css", "theme.css"]) copyFileSync(`src/styles/${file}`, `dist/styles/${file}`);
writeFileSync("dist/styles/components.css", small(sheet));
// What most pages have none of, for either: a file for each family.
for (const [family, css] of Object.entries(families)) writeFileSync(`dist/${family}.css`, small(css));
// And what a family is made of, for a page that wants one thing of it.
for (const [part, css] of Object.entries(parts)) {
  if (part in families) continue;
  mkdirSync(dirname(`dist/${part}`), { recursive: true });
  writeFileSync(`dist/${part}.css`, small(`${css}\n:root { --bisel-has-${part.replace("/", "-")}: 1; }`));
}
// For apps without: that, and what Tailwind starts from. From the published files, so it can only hold what they do.
const compiler = await compile(readFileSync("src/styles/styles.css", "utf8"), { base: resolve("dist/styles"), polyfills: Polyfills.None, onDependency() {} });
const css = small(compiler.build([]));
writeFileSync("dist/styles.css", css);
// TypeScript 6 asks what's in a stylesheet that's imported. Nothing: package.json gives this as the type of each.
writeFileSync("dist/css.d.ts", "export {};\n");

// Selectors a browser would have to try on every element of the page it's on. These few are meant to.
const meant = [
  /^:root$|^:host$|^\*$|^::|^:-moz-/,
  // While something is dragged, while the page changes colour, while a view changes: everything on it.
  /^(html)?\[data-(appearance-switching|bisel-holding|bisel-spreading)\] (\*|::before|::after)$/,
  // What goes in these is the reader's own, whatever it is.
  /^\.bisel-(compare-picture|lightbox-plate|navbar-brand) > \*$/,
  /^\.bisel-sidebar-head > :not\(:first-child\)$/,
];
const sheets = [css, ...Object.keys(families).map((family) => readFileSync(`dist/${family}.css`, "utf8"))];
const stray = sheets.flatMap((each) => broad(each)).filter((selector) => !meant.some((each) => each.test(selector)));
if (stray.length) throw new Error(`These would be tried on every element of a page. End them with a class, an attribute or a tag, and write lists out in full:\n  ${stray.join("\n  ")}`);
const loose = sheets.flatMap((each) => careless(each));
if (loose.length) throw new Error(`Tables and dialogs have these attributes too, and everything in them would be looked at as they change. End these with a class, or use an attribute of your own:\n  ${loose.join("\n  ")}`);
for (const needed of ["--bisel-canvas", "light-dark(", ".bisel-floating", "@starting-style", "._a"]) {
  if (!css.includes(needed)) throw new Error(`dist/styles.css is missing ${needed}`);
}
// For agents: each page as Markdown, a skill to copy, and an example above every type.
const { module: agents } = await runnerImport(resolve("scripts/agents.ts"));
for (const [name, text] of agents.packageFiles()) {
  mkdirSync(dirname(`dist/${name}`), { recursive: true });
  writeFileSync(`dist/${name}`, text);
}
for (const file of readdirSync("dist", { recursive: true })) if (file.endsWith(".d.ts")) writeFileSync(`dist/${file}`, agents.annotate(readFileSync(`dist/${file}`, "utf8")));

const files = readdirSync("dist", { recursive: true }).filter((file) => statSync(`dist/${file}`).isFile());
// Not on standard output, which is npm's own when it packs with --json.
console.error(`dist: ${files.length} files, styles.css ${(css.length / 1000).toFixed(0)} kB`);

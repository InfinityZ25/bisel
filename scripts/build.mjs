/* Builds dist/: one JavaScript and one type file per source file, the styles, and the compiled stylesheet. */
import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { compile, Polyfills } from "@tailwindcss/node";
import { Features, transform } from "lightningcss";

import { broad } from "./broad.mjs";
import { classes } from "./classes.ts";
import { pure } from "./pure.ts";

rmSync("dist", { recursive: true, force: true });
execFileSync("node_modules/.bin/tsc", ["-p", "tsconfig.build.json"], { stdio: ["ignore", "inherit", "pipe"] });
const { rename, sheet } = await classes();
for (const file of readdirSync("dist", { recursive: true })) if (file.endsWith(".js")) writeFileSync(`dist/${file}`, pure(rename(readFileSync(`dist/${file}`, "utf8"), file), file));

const targets = { chrome: 125 << 16, safari: 18 << 16, ios_saf: 18 << 16, firefox: 129 << 16 };
function small(css) {
  let code = Buffer.from(css);
  // Twice, as Tailwind does: rules that only become neighbours the first time are joined the second.
  for (let time = 0; time < 2; time++) code = transform({ filename: "styles.css", code, minify: true, targets, include: Features.Nesting }).code;
  return code.toString();
}
// For apps with Tailwind: the tokens as its utilities, and the components already compiled.
mkdirSync("dist/styles");
for (const file of ["tailwind.css", "tokens.css", "theme.css"]) copyFileSync(`src/styles/${file}`, `dist/styles/${file}`);
writeFileSync("dist/styles/components.css", small(sheet));
// For apps without: that, and what Tailwind starts from. From the published files, so it can only hold what they do.
const compiler = await compile(readFileSync("src/styles/styles.css", "utf8"), { base: resolve("dist/styles"), polyfills: Polyfills.None, onDependency() {} });
const css = small(compiler.build([]));
writeFileSync("dist/styles.css", css);

// Selectors a browser would have to try on every element of the page it's on. These few are meant to.
const meant = [
  /^:root$|^:host$|^\*$|^::|^:-moz-/,
  // While something is dragged, while the page changes colour, while a view changes: everything on it.
  /^(html)?\[data-(appearance-switching|bisel-holding|bisel-spreading)\] (\*|::before|::after)$/,
  // What goes in these is the reader's own, whatever it is.
  /^\.bisel-(compare-picture|lightbox-plate) > \*$/,
  /^\.bisel-sidebar-head > :not\(:first-child\)$/,
];
const stray = broad(css).filter((selector) => !meant.some((each) => each.test(selector)));
if (stray.length) throw new Error(`These would be tried on every element of a page. End them with a class, an attribute or a tag, and write lists out in full:\n  ${stray.join("\n  ")}`);
for (const needed of ["--bisel-canvas", "light-dark(", ".bisel-floating", "@starting-style", "._a"]) {
  if (!css.includes(needed)) throw new Error(`dist/styles.css is missing ${needed}`);
}
const files = readdirSync("dist", { recursive: true }).filter((file) => statSync(`dist/${file}`).isFile());
console.log(`dist: ${files.length} files, styles.css ${(css.length / 1000).toFixed(0)} kB`);

/* Builds dist/: one JavaScript and one type file per source file, the styles, and the compiled stylesheet. */
import { execFileSync } from "node:child_process";
import { cpSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { compile, Polyfills } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { Features, transform } from "lightningcss";

import { broad } from "./broad.mjs";

rmSync("dist", { recursive: true, force: true });
execFileSync("node_modules/.bin/tsc", ["-p", "tsconfig.build.json"], { stdio: ["ignore", "inherit", "pipe"] });
cpSync("src/styles", "dist/styles", { recursive: true, filter: (path) => !path.endsWith("styles.css") || path.endsWith("tailwind.css") });

/*
 * What Tailwind's own command does, without its fallbacks for browsers older
 * than the ones Bisel runs in. Compiled from the published files, so it can only
 * hold what they use.
 */
const compiler = await compile(readFileSync("src/styles/styles.css", "utf8"), { base: resolve("dist/styles"), polyfills: Polyfills.None, onDependency() {} });
const compiled = compiler.build(new Scanner({ sources: compiler.sources }).scan());
const targets = { chrome: 125 << 16, safari: 18 << 16, ios_saf: 18 << 16, firefox: 129 << 16 };
// Twice, as Tailwind does: rules that only become neighbours the first time are joined the second.
let css = Buffer.from(compiled);
for (let time = 0; time < 2; time++) css = transform({ filename: "styles.css", code: css, minify: true, targets, include: Features.Nesting }).code;
css = css.toString();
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
for (const needed of ["--bisel-canvas", "light-dark(", ".raised", ".bisel-floating", ".h-control-md", "@starting-style"]) {
  if (!css.includes(needed)) throw new Error(`dist/styles.css is missing ${needed}`);
}
const files = readdirSync("dist", { recursive: true }).filter((file) => statSync(`dist/${file}`).isFile());
console.log(`dist: ${files.length} files, styles.css ${(css.length / 1000).toFixed(0)} kB`);

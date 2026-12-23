/* Builds dist/: one JavaScript and one type file per source file, the styles, and the compiled stylesheet. */
import { execFileSync } from "node:child_process";
import { cpSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";

const run = (command, ...args) => execFileSync(`node_modules/.bin/${command}`, args, { stdio: ["ignore", "inherit", "pipe"] });

rmSync("dist", { recursive: true, force: true });
run("tsc", "-p", "tsconfig.build.json");
cpSync("src/styles", "dist/styles", { recursive: true, filter: (path) => !path.endsWith("styles.css") || path.endsWith("tailwind.css") });
// Compiled from the published files, so it can only hold what they use.
cpSync("src/styles/styles.css", "dist/styles/standalone.css");
run("tailwindcss", "-i", "dist/styles/standalone.css", "-o", "dist/styles.css", "--minify");
rmSync("dist/styles/standalone.css");

const css = readFileSync("dist/styles.css", "utf8");
for (const needed of ["--bisel-canvas", "light-dark(", ".raised", ".bisel-floating", ".h-control-md", "@starting-style"]) {
  if (!css.includes(needed)) throw new Error(`dist/styles.css is missing ${needed}`);
}
const files = readdirSync("dist", { recursive: true }).filter((file) => statSync(`dist/${file}`).isFile());
console.log(`dist: ${files.length} files, styles.css ${(css.length / 1000).toFixed(0)} kB`);

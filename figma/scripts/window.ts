/* The plugin's window as one file: its words, its styles with the library's own colours, its letters and what it does. */
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { build, transform } from "esbuild";
import { colours, palette } from "../src/data/tokens.ts";

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const root = createRequire(new URL("../../package.json", import.meta.url));

export async function page() {
  const raw = new Map(palette);
  const css = readFileSync(here("../src/ui/window.css"), "utf8");
  const used = colours.filter(({ name }) => css.includes(`var(--${name})`));
  const say = (mode: "light" | "dark") => used.map((one) => `--${one.name}:${raw.get(one[mode])}`).join(";");
  const font = readFileSync(root.resolve("@fontsource-variable/geist/files/geist-latin-wght-normal.woff2")).toString("base64");
  // Figma puts figma-dark on the page when its own window is dark.
  const styles = await transform(`:root{color-scheme:light;${say("light")}}\n.figma-dark{color-scheme:dark;${say("dark")}}\n${css.replace("url(font)", `url(data:font/woff2;base64,${font})`)}`, { loader: "css", minify: true });
  const script = await build({ entryPoints: [here("../src/ui/window.ts")], bundle: true, write: false, minify: true, format: "iife", target: "es2022", charset: "utf8", legalComments: "none" });
  return readFileSync(here("../src/ui/window.html"), "utf8")
    .replace("/* styles */", () => styles.code)
    .replace("/* script */", () => script.outputFiles[0]!.text.replace(/<\/script/g, "<\\/script"));
}

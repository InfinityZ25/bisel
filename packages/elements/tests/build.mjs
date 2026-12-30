/* Makes the pages the tests open that aren't plain HTML: apps in Vue, Svelte, Lit, Solid and React, and two that a server drew. */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { draw } from "@bisel/elements/server";
import bisel from "@bisel/elements/vite";
import { rolldown } from "rolldown";
import { compile } from "svelte/compiler";

const from = `${import.meta.dirname}/pages`;
const to = `${import.meta.dirname}/dist`;

const svelte = (generate) => ({ name: "svelte", transform: { filter: { id: /\.svelte$/ }, handler: (code, id) => ({ code: compile(code, { filename: id, css: "injected", generate }).js.code }) } });
async function bundle(name, { generate = "client", extension = "js" } = {}) {
  const plugins = [svelte(generate)];
  if (name === "hydrate-svelte.js") {
    const plugin = bisel();
    plugin.configResolved({ root: from, plugins: [{ name: "vite-plugin-svelte" }] });
    plugins.push({ name: plugin.name, transform: plugin.transform });
  }
  const made = await rolldown({
    input: `${from}/${name}`,
    // With the part of Vue that reads templates. What it gives by default has none.
    resolve: { alias: generate === "client" ? { vue: "vue/dist/vue.esm-bundler.js" } : {} },
    platform: generate === "server" ? "node" : "browser",
    transform: { define: { "process.env.NODE_ENV": '"production"', __VUE_OPTIONS_API__: "true", __VUE_PROD_DEVTOOLS__: "false", __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "true" } },
    plugins,
    onLog(level, log) { if (level === "warn") console.warn(log.message); },
  });
  await made.write({ file: `${to}/${name.replace(/\.js$/, `.${extension}`)}`, format: "esm", codeSplitting: false });
}

/** The page as a framework's server sends it, with its elements before the app or after it. */
const page = (name, body, first) => {
  const scripts = ["../../dist/index.js", `${name}.js`];
  if (first === "app") scripts.reverse();
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${name}</title><link rel="stylesheet" href="../../dist/styles.css">
${scripts.map((src) => `<script type="module" src="${src}"></script>`).join("\n")}</head><body><div id="app">${body}</div></body></html>`;
};

export default async function build() {
  rmSync(to, { recursive: true, force: true });
  mkdirSync(to);
  await Promise.all(["vue.js", "svelte-main.js", "others.js", "hydrate-vue.js", "hydrate-svelte.js"].map((name) => bundle(name)));
  await Promise.all(["vue", "svelte"].map((name) => bundle(`server-${name}.js`, { generate: "server", extension: "mjs" })));
  for (const name of ["vue", "svelte"]) {
    const { html } = await import(pathToFileURL(`${to}/server-${name}.mjs`));
    for (const first of ["elements", "app", "drawn"]) {
      const body = first === "drawn" ? draw(html) : html;
      writeFileSync(`${to}/hydrate-${name}-${first}.html`, page(`hydrate-${name}`, body, first));
    }
  }
}
if (process.argv[1] === import.meta.filename) await build();

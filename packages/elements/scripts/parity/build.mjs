/*
 * All of Bisel's own examples twice over: as they are, on React, and with every
 * component of Bisel in them a custom element, by adapter.js. Into
 * results/parity, for parity.mjs and e2e.mjs to open.
 */
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { Features, transform } from "lightningcss";
import { rolldown } from "rolldown";

import { alias, bisel, entries, meta, root } from "../build.mjs";
import { own, seesPast } from "../css.mjs";

const repository = resolve(root, "../..");
const theirs = createRequire(`${repository}/package.json`);
export const results = `${root}/results/parity`;

const demos = readdirSync(`${repository}/site/demos`).filter((file) => file.endsWith(".tsx") && /^export (?:async )?function [A-Z]/m.test(readFileSync(`${repository}/site/demos/${file}`, "utf8")));

/** Shows one example at a time, or all of one component's as the site has them, for the site's own browser tests. */
const page = `import { createElement } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { Soundscape, Toaster } from "@bisel/react";
${demos.map((file, index) => `import * as demo${index} from "${repository}/site/demos/${file}";`).join("\n")}
const all = { ${demos.map((file, index) => `"${file.slice(0, -4)}": demo${index}`).join(", ")} };
const examples = (slug) => Object.keys(all[slug]).filter((name) => /^[A-Z]/.test(name) && typeof all[slug][name] === "function");
window.demos = Object.keys(all).flatMap((slug) => examples(slug).map((name) => slug + "/" + name));

let app;
window.show = (which) => {
  const [slug, name] = which.split("/");
  app?.unmount();
  app = createRoot(document.getElementById("app"), { onUncaughtError: (error) => console.error("BROKE " + error.stack), onRecoverableError() {} });
  flushSync(() => app.render(createElement(all[slug][name])));
};
window.ready = true;

const slug = location.pathname.match(/^\\/bisel\\/components\\/([\\w-]+)/)?.[1];
if (slug) {
  const frame = (name) => createElement("section", { key: name, className: "mt-10" }, createElement("h2", { className: "text-title font-semibold text-ink" }, name),
    createElement("div", { className: "mt-3.5 overflow-clip rounded-well border border-line" }, createElement("div", { "data-demo": name, className: "${"flex min-h-40 flex-wrap content-center items-center justify-center gap-3 bg-canvas p-5 text-body sm:p-8"}" }, createElement(all[slug][name]))));
  createRoot(document.getElementById("app")).render(createElement("div", { className: "mx-auto max-w-6xl px-6 py-10" }, createElement("h1", { className: "text-display font-semibold" }, slug), examples(slug).map(frame), createElement(Toaster), createElement(Soundscape)));
  requestAnimationFrame(() => setTimeout(() => (document.documentElement.dataset.ready = "")));
}`;

/**
 * What the examples find when they ask for "@bisel/react": its components as elements.
 * What isn't a component comes from what the elements use themselves, and hooks
 * from a copy that runs on the page's own React.
 */
async function standIn() {
  const made = await rolldown({ input: `${bisel}/index.js`, external: /^react/, logLevel: "silent" });
  const { output } = await made.generate({ format: "esm" });
  const others = output[0].exports.filter((name) => !meta[name]);
  const isHook = (name) => /^use[A-Z]/.test(name);
  return `import { adapter } from "${root}/scripts/parity/adapter.js";
import "entry:index";
import meta from "${root}/src/meta.json";
export { ${others.filter(isHook).join(", ")} } from "copy:index.js";
export { ${others.filter((name) => !isHook(name)).join(", ")} } from "${bisel}/index.js";
${Object.keys(meta).filter((name) => output[0].exports.includes(name)).map((name) => `export const ${name} = adapter("${name}", meta.${name});`).join("\n")}`;
}

const COPY = "\0copy:";
/** Two of React's at once: the page's own, and for the elements their Preact. */
const reacts = (virtual, elements) => ({
  name: "reacts",
  resolveId(id, from = "") {
    if (id.startsWith("entry:")) return { id, moduleSideEffects: true };
    if (id.startsWith("copy:")) return `${COPY}${bisel}/${id.slice(5)}`;
    if (from.startsWith(COPY) && id.startsWith(".")) return `${COPY}${resolve(dirname(from.slice(COPY.length)), id)}`;
    if (id === "@bisel/react") return elements ? "entry:bisel" : `${bisel}/index.js`;
    if (id.startsWith("@bisel/react/")) return `${bisel}/${id.slice("@bisel/react/".length)}`;
    if (/^react(?:-dom)?(?:\/|$)/.test(id)) return elements && (from.startsWith("entry:elements/") || from.startsWith(`${bisel}/`) || from.startsWith(`${root}/src/`)) ? alias[id] : theirs.resolve(id);
    if (id === "lucide-react") return `${repository}/node_modules/lucide-react/dist/esm/lucide-react.mjs`;
    return null;
  },
  load(id) {
    if (id.startsWith("entry:")) return virtual[id.slice("entry:".length)];
    return id.startsWith(COPY) ? { code: readFileSync(id.slice(COPY.length), "utf8"), moduleType: "js" } : null;
  },
});

async function buildScript(kind, virtual) {
  const made = await rolldown({
    input: "entry:page",
    platform: "browser",
    resolve: { extensionAlias: { ".js": [".js", ".ts"] } },
    plugins: [reacts(virtual, kind === "elements")],
    transform: { define: { "process.env.NODE_ENV": '"production"', "import.meta.env.BASE_URL": '"/"', "import.meta.env.DEV": "false" }, jsx: "react-jsx" },
    onLog(level, log) { if (level !== "debug" && !/MODULE_LEVEL|CIRCULAR|IMPORT_META/.test(log.code)) console.warn(log.message.slice(0, 300)); },
  });
  await made.write({ file: `${results}/${kind}.js`, format: "esm", codeSplitting: false });
}

/** Tailwind's utilities for what the examples say themselves, and Bisel's styles as they're published for an app with Tailwind. */
async function styles() {
  const { compile } = await import(theirs.resolve("@tailwindcss/node").replace(/index\.js$/, "index.mjs"));
  const { Scanner } = theirs("@tailwindcss/oxide");
  const scanner = new Scanner({ sources: ["demos", "parts"].map((folder) => ({ base: `${repository}/site`, pattern: `${folder}/**/*.tsx`, negated: false })) });
  const compiler = await compile(`@import "tailwindcss" source(none);\n@import "${bisel}/styles/tailwind.css";`, { base: repository, onDependency() {} });
  const css = compiler.build([...scanner.scan(), ...page.match(/[\w:.-]+/g)]);
  const all = [css, ...["loud.css", "charts.css"].map((name) => readFileSync(`${bisel}/${name}`, "utf8"))].join("");
  return transform({ filename: "a.css", code: Buffer.from(all), minify: true, targets: { chrome: 125 << 16 }, include: Features.Nesting }).code.toString();
}

export async function build() {
  mkdirSync(results, { recursive: true });
  const virtual = { ...(await entries()), page, bisel: await standIn() };
  const css = await styles();
  writeFileSync(`${results}/react.css`, css);
  writeFileSync(`${results}/elements.css`, seesPast(css) + own());
  for (const kind of ["react", "elements"]) {
    await buildScript(kind, virtual);
    writeFileSync(`${results}/${kind}.html`, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, viewport-fit=cover"><title>${kind}</title>
<link rel="stylesheet" href="/results/parity/${kind}.css"><script type="module" src="/results/parity/${kind}.js"></script></head>
<body class="bg-canvas"><div id="app" data-demo="" class="flex min-h-40 flex-wrap content-center items-center justify-center gap-3 bg-canvas p-5 text-body sm:p-8"></div></body></html>`);
  }
}
if (process.argv[1] === import.meta.filename) await build();

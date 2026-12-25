/* Builds the documentation: the client bundle, then every page as HTML, so each works before the script does. */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";

import { parts, saysOf } from "../scripts/needs.ts";
import { home } from "./address.ts";

const here = import.meta.dirname;
const configFile = resolve(here, "vite.config.ts");
const base = process.env.BISEL_BASE ?? "/bisel/";

const { output } = await build({ configFile, logLevel: "warn" });
await build({ configFile, logLevel: "warn", build: { ssr: "server.tsx", outDir: ".ssr", copyPublicDir: false } });

const { render, paths, known, early } = await import(pathToFileURL(resolve(here, ".ssr/server.js")).href);
const template = readFileSync(resolve(here, "dist/index.html"), "utf8").replace("/*early*/", () => early);
const escape = (text) => text.replace(/[&<>"]/g, (letter) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[letter]);

// The script brings each part's styles with the components they're for. A page that already shows some can't wait for it.
const says = saysOf(parts());
const sheets = readdirSync(resolve(here, "dist/assets")).filter((file) => file.endsWith(".css"));
const address = (part) => `${base}assets/${sheets.find((file) => file.startsWith(`${part.replace("/", "-")}-`))}`;
/** The front page is long, and what's in its engine room is far below: that comes when it can, and holds nothing up. */
const below = (html, path) => (path === "/" ? html.indexOf('<section aria-labelledby="hands"') : html.length);
function styles(html, path) {
  const first = [...(path.startsWith("/samples/") ? ["samples"] : []), ...says(html.slice(0, below(html, path)))];
  const later = says(html).filter((part) => !first.includes(part)).map(address);
  return [
    ...first.map((part) => `<link rel="stylesheet" crossorigin href="${address(part)}">`),
    ...later.map((href) => `<link rel="preload" as="style" fetchpriority="low" crossorigin href="${href}" onload="this.onload=null;this.rel='stylesheet'">`),
    ...(later.length ? [`<noscript>${later.map((href) => `<link rel="stylesheet" href="${href}">`).join("")}</noscript>`] : []),
  ].map((tag) => `\n    ${tag}`).join("");
}

/*
 * The start only finds out what its page is made of once it's here and has run.
 * Said in the page, that's on its way from the beginning: on a slow connection
 * the page answers one trip there and back sooner. A script written in the page
 * waits for the styles above it, so none of this is asked for before they're
 * here, and it takes nothing from them.
 */
const files = new Map(output.filter((each) => each.type === "chunk").map((chunk) => [chunk.fileName, chunk]));
const together = (names, found = new Set()) => {
  for (const name of names) if (files.has(name) && !found.has(name)) together(files.get(name).imports, found.add(name));
  return found;
};
const always = together([...files.values()].filter((chunk) => chunk.isEntry).map((chunk) => chunk.fileName));
/** The files router.tsx loads for an address. */
function sources(path) {
  const [, place, name] = path.split("/");
  if (place === "components" && name) return [resolve(here, "pages/component.tsx"), resolve(here, `demos/${name}.tsx`), `\0virtual:docs/${name}`];
  if (place === "samples" && name) return [resolve(here, `samples/${name}/index.tsx`)];
  return [resolve(here, `pages/${{ "": "home", 404: "missing", docs: name }[place] ?? place}.tsx`)];
}
function scripts(path) {
  const own = sources(path).map((id) => {
    const chunk = [...files.values()].find((each) => each.moduleIds.includes(id));
    if (!chunk) throw new Error(`Nothing in the build is ${id}, which ${path} is made of. Where router.tsx gets it from is said again in build.mjs.`);
    return chunk.fileName;
  });
  const names = [...together(own)].filter((name) => !always.has(name)).map((name) => name.replace("assets/", ""));
  return `<script>for(const name of ${JSON.stringify(names.join(" "))}.split(" "))document.head.append(Object.assign(document.createElement("link"),{rel:"modulepreload",crossOrigin:"",href:"${base}assets/"+name}))</script>`;
}

async function write(path, file) {
  const { html, title, about, canonical } = await render(path);
  const url = home + (canonical === "/" ? "/" : `${canonical}/`);
  const head = path === "/404" ? `<title>${escape(title)}</title>\n    <meta name="robots" content="noindex" />` : `<title>${escape(title)}</title>
    <meta name="description" content="${escape(about)}" />
    <link rel="canonical" href="${url}" />
    <link rel="alternate" type="text/markdown" href="${base}${canonical === "/" ? "index" : canonical.slice(1)}.md" title="This page, for agents" />
    <meta property="og:title" content="${escape(title)}" />
    <meta property="og:description" content="${escape(about)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:image" content="${home}/og.png" />
    <meta name="twitter:card" content="summary_large_image" />`;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, template.replace("<!--head-->", () => head).replace("</head>", (end) => `${styles(html, path)}\n  ${end}`).replace("</body>", (end) => `  ${scripts(path === "/404" ? path : canonical)}\n  ${end}`).replace("<!--app-->", () => html));
}
for (const path of paths) await write(path, resolve(here, "dist", `.${path}`, "index.html"));
await write("/404", resolve(here, "dist/404.html"));
writeFileSync(resolve(here, "dist/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${known.map((path) => `<url><loc>${home}${path === "/" ? "/" : `${path}/`}</loc></url>`).join("\n")}\n</urlset>\n`);
rmSync(resolve(here, ".ssr"), { recursive: true });
console.log(`site/dist: ${paths.length} pages`);

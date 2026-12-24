/* Builds the documentation: the client bundle, then every page as HTML, so each works before the script does. */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";

const here = import.meta.dirname;
const configFile = resolve(here, "vite.config.ts");
/** Where people find it. A page says this about itself, wherever it was built to stand. */
const home = "https://component.jcedeno.us";
const base = process.env.BISEL_BASE ?? "/bisel/";

await build({ configFile, logLevel: "warn" });
await build({ configFile, logLevel: "warn", build: { ssr: "server.tsx", outDir: ".ssr", copyPublicDir: false } });

const { render, paths, known, early } = await import(pathToFileURL(resolve(here, ".ssr/server.js")).href);
const template = readFileSync(resolve(here, "dist/index.html"), "utf8").replace("/*early*/", () => early);
const escape = (text) => text.replace(/[&<>"]/g, (letter) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[letter]);

async function write(path, file) {
  const { html, title, about, canonical } = await render(path);
  const url = home + (canonical === "/" ? "/" : `${canonical}/`);
  const head = path === "/404" ? `<title>${escape(title)}</title>\n    <meta name="robots" content="noindex" />` : `<title>${escape(title)}</title>
    <meta name="description" content="${escape(about)}" />
    <link rel="canonical" href="${url}" />
    <meta property="og:title" content="${escape(title)}" />
    <meta property="og:description" content="${escape(about)}" />
    <meta property="og:url" content="${url}" />
    <meta property="og:type" content="website" />
    <meta property="og:image" content="${home}/og.png" />
    <meta name="twitter:card" content="summary_large_image" />`;
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, template.replace("<!--head-->", () => head).replace("<!--app-->", () => html));
}
for (const path of paths) await write(path, resolve(here, "dist", `.${path}`, "index.html"));
await write("/404", resolve(here, "dist/404.html"));
writeFileSync(resolve(here, "dist/sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${known.map((path) => `<url><loc>${home}${path === "/" ? "/" : `${path}/`}</loc></url>`).join("\n")}\n</urlset>\n`);
rmSync(resolve(here, ".ssr"), { recursive: true });
console.log(`site/dist: ${paths.length} pages`);

/*
 * The bench: a page that shows any example of the site, or any file, alone on
 * the page's colour. It's made as site/vite.config.ts makes the site, from the
 * same sources and the same stylesheet, but writes to a folder of its own and
 * keeps the names of the classes, which say what each box is.
 *
 * It's kept, and made again only when something it's made of has changed.
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { basename, dirname, extname, isAbsolute, join, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { build, runnerImport, type Plugin } from "vite";

export const root = resolve(import.meta.dirname, "../../..");
/** Where everything that isn't asked for goes. */
export const work = process.env.BISEL_MEASURE ?? join(tmpdir(), "bisel-work/measure");
const src = resolve(root, "src");
const demos = resolve(root, "site/demos");
const dist = resolve(root, "dist");

const files = (folder: string) => (readdirSync(folder, { recursive: true, withFileTypes: true })).filter((each) => each.isFile() && !each.parentPath.includes("/.bisel")).map((each) => join(each.parentPath, each.name)).sort();
function key(file?: string) {
  const sum = createHash("sha1");
  for (const each of [...files(src), ...files(demos), ...files(resolve(root, "site/parts")), resolve(root, "site/site.css"), ...files(import.meta.dirname)]) {
    const { mtimeMs, size } = statSync(each);
    sum.update(`${each} ${mtimeMs} ${size}\n`);
  }
  if (file) sum.update(file).update(readFileSync(file));
  return `${file ? basename(file, extname(file)).replace(/\W+/g, "-") : "site"}-${sum.digest("hex").slice(0, 12)}`;
}

/** The library as it's written, with its own styles, and whatever is asked for: every example of the site, or one file. */
function subject(to: string, file?: string): Plugin {
  const sheets = join(to, "styles");
  let rename: (text: string, name: string) => string;
  let says: (text: string) => string[];
  return {
    name: "bisel-measure",
    enforce: "pre",
    async configResolved() {
      const [{ module: made }, { module: needs }] = await Promise.all([
        runnerImport<typeof import("../../../scripts/classes.ts")>(resolve(root, "scripts/classes.ts")),
        runnerImport<typeof import("../../../scripts/needs.ts")>(resolve(root, "scripts/needs.ts")),
      ]);
      const dressed = await made.classes({ long: true });
      rename = dressed.rename;
      says = needs.saysOf(needs.parts());
      for (const [name, css] of Object.entries({ components: dressed.sheet, ...dressed.parts })) {
        mkdirSync(dirname(join(sheets, name)), { recursive: true });
        writeFileSync(join(sheets, `${name}.css`), css);
      }
      const { bare, module } = { bare: /@import "([@\w][^"]*)";/g, module: (name: string) => (name === "tailwindcss" ? resolve(root, "node_modules/tailwindcss/index.css") : resolve(root, "node_modules", name, "index.css")) };
      const site = readFileSync(resolve(root, "site/site.css"), "utf8")
        .replace(bare, (_, name: string) => `@import "${module(name)}"${name === "tailwindcss" ? " source(none)" : ""};`)
        .replace('"./.bisel/components.css"', JSON.stringify(join(sheets, "components.css")))
        .replaceAll('"../src/', `"${src}/`);
      writeFileSync(join(sheets, "bench.css"), [site, `@source "${demos}";`, `@source "${resolve(root, "site/parts")}";`, `@source "${resolve(import.meta.dirname, "main.tsx")}";`, file && `@source ${JSON.stringify(file)};`].filter(Boolean).join("\n"));
    },
    async resolveId(id, importer) {
      if (id === "virtual:measure-styles") return join(sheets, "bench.css");
      if (id === "virtual:measure-subjects") return "\0measure-subjects";
      // A file from anywhere may ask for react and lucide-react, and gets the ones here.
      if (/^[@\w]/.test(id) && importer && !importer.startsWith(root) && !importer.startsWith("\0") && !isAbsolute(id)) return this.resolve(id, resolve(root, "site/client.tsx"), { skipSelf: true });
    },
    load(id) {
      if (id !== "\0measure-subjects") return;
      const all = file ? [["file", file]] : readdirSync(demos).filter((each) => each.endsWith(".tsx")).map((each) => [each.slice(0, -4), join(demos, each)]);
      return `export const subjects = { ${all.map(([name, at]) => `${JSON.stringify(name)}: () => import(${JSON.stringify(at)})`).join(",\n")} };`;
    },
    transform(text, id) {
      const at = id.split("?")[0];
      // Even one demo using the prebuilt package gets different class names from the measurement stylesheet.
      if (at.startsWith(`${dist}/`)) this.error("The measurement page must import @bisel/react from src/index.ts. Check the Vite alias before replacing the references.");
      if (!/\.tsx?$/.test(at) || !at.startsWith(`${src}/`)) return;
      return { code: says(text).map((part) => `import ${JSON.stringify(join(sheets, `${part}.css`))};\n`).join("") + rename(text, at.slice(src.length + 1)), map: null };
    },
  };
}

/** Makes the page if it isn't there, and says in which folder it is. */
export async function bench(file?: string): Promise<string> {
  const pages = join(work, "pages");
  const name = key(file);
  const to = join(pages, name);
  if (existsSync(join(to, "page/index.html"))) {
    utimesSync(to, new Date(), new Date());
    return join(to, "page");
  }
  // Under another name until it's whole: someone else may be about to look for it.
  const making = `${to}.${process.pid}`;
  mkdirSync(making, { recursive: true });
  await build({
    configFile: false,
    root: import.meta.dirname,
    logLevel: "error",
    plugins: [subject(making, file), tailwindcss()],
    resolve: { alias: { "@bisel/react": resolve(src, "index.ts") }, dedupe: ["react", "react-dom"] },
    build: { outDir: join(making, "page"), emptyOutDir: true, target: "esnext", minify: false, cssMinify: false, modulePreload: false, chunkSizeWarningLimit: 1e6 },
  });
  if (existsSync(to)) rmSync(making, { recursive: true });
  else renameSync(making, to);
  const old = readdirSync(pages).filter((each) => !/\.\d+$/.test(each)).map((each) => ({ each, at: statSync(join(pages, each)).mtimeMs })).sort((one, other) => other.at - one.at).slice(12);
  for (const { each } of old) rmSync(join(pages, each), { recursive: true, force: true });
  return join(to, "page");
}

const KINDS: Record<string, string> = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".woff2": "font/woff2" };
/** Serves a folder on whichever port is free. */
export async function serve(folder: string) {
  const server = createServer((request, response) => {
    const file = join(folder, decodeURIComponent(new URL(request.url!, "http://bench").pathname).replace(/\/$/, "/index.html"));
    if (!existsSync(file)) return void response.writeHead(404).end();
    response.writeHead(200, { "content-type": KINDS[extname(file)] ?? "application/octet-stream", "cache-control": "max-age=3600" }).end(readFileSync(file));
  });
  await new Promise<void>((done, failed) => server.once("error", failed).listen(0, "127.0.0.1", done));
  return { url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => (server.closeAllConnections(), new Promise((done) => server.close(done))) };
}

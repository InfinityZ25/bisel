/* The site as it's published, served from where it was built. Files go out zipped, as they do from where the site is. */
import { createServer } from "node:http";
import { existsSync, readFileSync, statSync } from "node:fs";
import { extname, resolve } from "node:path";
import { gzipSync } from "node:zlib";

const KINDS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".woff2": "font/woff2", ".json": "application/json", ".md": "text/markdown" };

/** Serves a built site, and gives back where it is, which folder that was and how to stop. */
export async function serve(site = "site/dist", port = 4181) {
  const folder = resolve(import.meta.dirname, "..", site);
  if (!existsSync(`${folder}/index.html`)) throw new Error("There's no site to measure. Run npm run build:site first.");
  const ready = new Map();
  const server = createServer((request, response) => {
    const path = decodeURIComponent(new URL(request.url, "http://site").pathname).replace(/^\/bisel/, "");
    const file = [`${folder}${path}`, `${folder}${path}/index.html`].find((each) => existsSync(each) && statSync(each).isFile());
    if (!file) return response.writeHead(404).end();
    const zips = /\.(html|js|css|svg|json|md)$/.test(file);
    if (!ready.has(file)) ready.set(file, zips ? gzipSync(readFileSync(file)) : readFileSync(file));
    response.writeHead(200, { "content-type": KINDS[extname(file)] ?? "application/octet-stream", "cache-control": "max-age=600", ...(zips && { "content-encoding": "gzip" }) }).end(ready.get(file));
  });
  await new Promise((done, failed) => server.once("error", failed).listen(Number(port), done));
  return { url: `http://localhost:${port}/bisel`, folder, close: () => (server.closeAllConnections(), new Promise((done) => server.close(done))) };
}

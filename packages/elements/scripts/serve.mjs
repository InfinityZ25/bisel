/*
 * The folder of the package, on a port that's free. ?wait=800 on a file makes
 * it slow to arrive.
 *
 *     node scripts/serve.mjs            # and then /tests/pages/plain.html
 */
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml" };

export function serve(port = 0) {
  return new Promise((done) => {
    const server = createServer(async (asked, answer) => {
      try {
        const url = new URL(asked.url, "http://localhost");
        const wait = Number(url.searchParams.get("wait"));
        if (wait) await new Promise((ready) => setTimeout(ready, wait));
        const body = await readFile(root + decodeURIComponent(url.pathname));
        // From anywhere, for a page of a test's own.
        answer.writeHead(200, { "content-type": types[extname(url.pathname)] ?? "application/octet-stream", "cache-control": "no-store", "access-control-allow-origin": "*" });
        answer.end(body);
      } catch {
        answer.writeHead(404);
        answer.end();
      }
    });
    server.listen(port, "127.0.0.1", () => done({ url: `http://127.0.0.1:${server.address().port}`, close: () => server.close() }));
  });
}
if (process.argv[1] === import.meta.filename) console.log((await serve(Number(process.env.PORT ?? 0))).url);

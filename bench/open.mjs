/* The page the benchmarks run in: built from a dist folder, served, and open in Chromium. */
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import react from "@vitejs/plugin-react";
import { build, preview } from "vite";

export async function open({ dist = "dist", port = 4179, named = false, card = false } = {}) {
  const root = import.meta.dirname;
  const from = resolve(root, "..", dist);
  // Versions before 0.6 had one stylesheet.
  const sheet = (name) => [resolve(from, `${name}.css`), resolve(from, "styles.css")].find((file) => existsSync(file));
  const config = {
    configFile: false,
    root,
    logLevel: "error",
    plugins: [react()],
    resolve: { alias: { "@bisel/react": resolve(from, "index.js"), "#styles": resolve(from, "styles.css"), "#loud": sheet("loud"), "#charts": sheet("charts") }, dedupe: ["react", "react-dom"] },
    build: { outDir: resolve(root, `../node_modules/.bench-${port}`), emptyOutDir: true, target: "chrome125", minify: !named },
  };
  await build(config);
  const server = await preview({ ...config, preview: { port, strictPort: true } });
  const browsers = [];
  /** A page in a browser of its own, ready to be told what to show. A browser can only be traced once at a time. */
  const another = async () => {
    const browser = await chromium.launch({ ...(card && { channel: "chromium" }), args: ["--js-flags=--expose-gc", ...(card ? ["--enable-gpu", "--ignore-gpu-blocklist", ...(process.platform === "darwin" ? ["--use-angle=metal"] : [])] : [])] });
    browsers.push(browser);
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    page.on("pageerror", (error) => console.error(error.message));
    await page.goto(`http://localhost:${port}/`);
    await page.waitForFunction(() => "steps" in window);
    const devtools = await page.context().newCDPSession(page);
    await devtools.send("Performance.enable");
    return { page, devtools };
  };
  const { page, devtools } = await another();
  return {
    page,
    devtools,
    another,
    /** What the browser has done so far: seconds spent and times counted, by name. */
    metrics: async () => Object.fromEntries((await devtools.send("Performance.getMetrics")).metrics.map(({ name, value }) => [name, value])),
    close: async () => {
      await Promise.all(browsers.map((browser) => browser.close()));
      await new Promise((done) => server.httpServer.close(done));
    },
  };
}

/** The value after --name, taken out of the arguments. */
export function option(args, name) {
  const at = args.indexOf(`--${name}`);
  return at < 0 ? undefined : args.splice(at, 2)[1];
}
export const middle = (values) => values.toSorted((one, other) => one - other)[Math.floor(values.length / 2)];
/** Prints results in columns, beside the old ones when there are any. */
export function print(results, columns, old, counts = []) {
  const figure = (value, key) => (value === undefined ? "-" : counts.includes(key) ? String(value) : value.toFixed(1));
  const wide = old ? 16 : 9;
  console.log("".padEnd(32), columns.map((key) => key.padStart(wide)).join(""));
  for (const [name, result] of Object.entries(results)) console.log(name.padEnd(32), columns.map((key) => (old?.[name] ? `${figure(old[name][key], key)} > ${figure(result[key], key)}` : figure(result[key], key)).padStart(wide)).join(""));
}

/*
 * Runs a plugin's code the way Figma does: in strict mode, with the figma
 * global and the few others there are, and with nothing a browser or Node
 * would have. [notes: QuickJS worker globals, code.js runs in strict mode]
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { build } from "esbuild";
import type { PluginAPI } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import { type Setup, type Sim, createFigma } from "./figma.ts";

/** What the language itself has. The rest of what's here isn't there. */
const LANGUAGE = new Set(["Object", "Function", "Array", "Number", "parseFloat", "parseInt", "Infinity", "NaN", "undefined", "Boolean", "String", "Symbol", "Date", "Promise", "RegExp", "Error", "AggregateError", "EvalError", "RangeError", "ReferenceError", "SyntaxError", "TypeError", "URIError", "JSON", "Math", "Intl", "ArrayBuffer", "Atomics", "Uint8Array", "Int8Array", "Uint16Array", "Int16Array", "Uint32Array", "Int32Array", "Float32Array", "Float64Array", "Uint8ClampedArray", "BigUint64Array", "BigInt64Array", "DataView", "Map", "BigInt", "Set", "WeakMap", "WeakSet", "WeakRef", "Proxy", "Reflect", "FinalizationRegistry", "decodeURI", "decodeURIComponent", "encodeURI", "encodeURIComponent", "escape", "unescape", "isFinite", "isNaN", "atob", "btoa"]);
const BROWSER = ["window", "self", "document", "navigator", "location", "localStorage", "sessionStorage", "indexedDB", "XMLHttpRequest", "WebSocket", "Worker", "Audio", "Image", "Blob", "File", "FormData", "Headers", "Request", "Response", "URL", "URLSearchParams", "TextEncoder", "TextDecoder", "crypto", "structuredClone", "requestAnimationFrame", "cancelAnimationFrame", "queueMicrotask", "setImmediate", "clearImmediate", "process", "Buffer", "global", "require", "module", "exports", "performance", "alert", "OffscreenCanvas"];

interface Manifest {
  name?: string;
  main?: string;
  ui?: string | Record<string, string>;
  documentAccess?: "dynamic-page";
  editorType?: string[];
  menu?: { name?: string; command?: string }[];
  relaunchButtons?: { command: string; name: string }[];
}

export interface Run extends Setup {
  /** A manifest.json, or a file of code: JavaScript, or TypeScript that's put together first. */
  plugin: string;
  /** Gives up after this long, in milliseconds. */
  timeout?: number;
  /** Messages the window sends once the plugin listens, for a plugin that waits to be told. */
  say?: unknown[];
  /** Where what the plugin logs goes. */
  log?: (...said: unknown[]) => void;
}

/** What Figma's loader turns away without running it. [notes: Raw-text import-expression loader scanner] */
const IMPORT = /^(.*)\bimport\s*(\(|\/\/|\/\*|<!--|-->)/m;

/** TypeScript is put together as a build would. Code that's been built is taken as it is. */
async function bundle(file: string): Promise<string> {
  if (/\.js$/.test(file) && !/^\s*(import|export)\s/m.test(readFileSync(file, "utf8"))) return readFileSync(file, "utf8");
  const { outputFiles } = await build({ entryPoints: [file], bundle: true, write: false, format: "iife", target: "es2020", platform: "neutral", mainFields: ["module", "main"], conditions: ["import"], logLevel: "silent", sourcemap: "inline", loader: { ".svg": "text", ".html": "text" } });
  return outputFiles[0]!.text;
}

/** A Function puts lines of its own before the code, so an error would point three lines too low in the source. */
function shifted(code: string) {
  return code.replace(/(\/\/# sourceMappingURL=data:application\/json;base64,)([\w+/=]+)/, (_, start: string, map: string) => {
    const said = JSON.parse(Buffer.from(map, "base64").toString()) as { mappings: string };
    return start + Buffer.from(JSON.stringify({ ...said, mappings: `;;;${said.mappings}` })).toString("base64");
  });
}

export async function runPlugin({ plugin, timeout = 120_000, say = [], log = console.log, ...setup }: Run): Promise<{ figma: PluginAPI; sim: Sim }> {
  const file = resolve(plugin);
  let manifest: Manifest = {};
  let main = file;
  if (file.endsWith(".json")) {
    manifest = JSON.parse(readFileSync(file, "utf8")) as Manifest;
    if (!manifest.main) throw new Error(`${plugin} doesn't say what its "main" is`);
    main = resolve(dirname(file), manifest.main);
    // Without it Figma would load the whole file first, and let old calls through. [dynamic]
    setup.documentAccess ??= manifest.documentAccess ?? "legacy";
  }
  const code = await bundle(main);
  const found = IMPORT.exec(code);
  if (found) throw new Error(`Figma won't load this: it takes “${found[0].slice(-60)}” for an import() expression, even in a comment or in words`);

  const html = typeof manifest.ui === "string" ? readFileSync(resolve(dirname(file), manifest.ui), "utf8") : "";
  const files = typeof manifest.ui === "object" ? Object.fromEntries(Object.entries(manifest.ui).map(([name, path]) => [name, readFileSync(resolve(dirname(file), path), "utf8")])) : {};
  const { figma, sim } = createFigma(setup);
  process.setSourceMapsEnabled(true);

  let fail: (error: unknown) => void = () => {};
  const failed = new Promise<never>((_, no) => (fail = no));
  const timers = new Set<NodeJS.Timeout>();
  const guarded = (run: () => void) => () => {
    if (sim.closed !== undefined) return;
    try {
      run();
    } catch (error) {
      fail(error);
    }
  };
  const given: Record<string, unknown> = {
    figma,
    __html__: html,
    __uiFiles__: files,
    console: { log, info: log, warn: log, error: log, assert: (ok: unknown, ...said: unknown[]) => void (ok || log("Assertion failed:", ...said)), clear() {} },
    setTimeout: (run: () => void, ms = 0) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        guarded(run)();
      }, ms);
      timers.add(timer);
      return timer;
    },
    clearTimeout: (timer: NodeJS.Timeout) => {
      clearTimeout(timer);
      timers.delete(timer);
    },
    setInterval: (run: () => void, ms = 0) => {
      const timer = setInterval(guarded(run), ms);
      timers.add(timer);
      return timer;
    },
    clearInterval: (timer: NodeJS.Timeout) => {
      clearInterval(timer);
      timers.delete(timer);
    },
    fetch: () => Promise.reject(new Error("not simulated: fetch")),
  };
  const hidden = [...new Set([...BROWSER, ...Object.getOwnPropertyNames(globalThis)])].filter((name) => !LANGUAGE.has(name) && !(name in given) && /^[A-Za-z_$][\w$]*$/.test(name) && name !== "eval" && name !== "globalThis");
  const names = [...Object.keys(given), "globalThis", ...hidden];
  // The names that aren't there are there, and undefined, so asking for their type says so.
  const run = new Function(...names, `"use strict";\n${shifted(code)}\n//# sourceURL=${main}`);

  const before = process.listeners("unhandledRejection");
  process.removeAllListeners("unhandledRejection");
  const loose = (error: unknown) => fail(error);
  process.on("unhandledRejection", loose);
  let clock: NodeJS.Timeout | undefined;
  const sending = [...say];
  let over = false;
  try {
    const ended = (async () => {
      run(...Object.values(given), Object.freeze({ ...given }));
      await sim.fire("run", { command: figma.command, parameters: undefined });
      // It's done when it closes itself.
      while (sim.closed === undefined && !over) {
        await new Promise((r) => setTimeout(r, 5));
        if (sim.ui.html !== null && sending.length) sim.ui.send(sending.shift());
      }
    })();
    await Promise.race([
      ended,
      failed,
      new Promise((_, no) => {
        clock = setTimeout(() => no(new Error(`The plugin didn't close within ${timeout / 1000} seconds. It has to call figma.closePlugin() when it's done`)), timeout);
      }),
    ]);
  } finally {
    over = true;
    clearTimeout(clock);
    for (const timer of timers) clearTimeout(timer);
    process.off("unhandledRejection", loose);
    for (const listener of before) process.on("unhandledRejection", listener);
  }
  return { figma, sim };
}

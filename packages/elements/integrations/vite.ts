/*
 * @bisel/elements/vite: brings the elements that a site has in it, and no
 * others, and before the framework takes the page over. A framework finds its
 * children in an element that's there already, and not in one that comes
 * afterwards. What it needs is one import, "virtual:bisel-elements", and in
 * SvelteKit not even that.
 */
import { readdirSync, readFileSync } from "node:fs";
import { extname, join, relative } from "node:path";

export type Options = {
  /** The elements to bring, by the end of their tags: ["button", "card"]. Without it, whichever are written in the site's own files. */
  elements?: string[];
};
/* As much of Vite's as there's need for here, so nobody who has another version of it is in trouble. */
type Module = { id: string | null };
type DevServer = { moduleGraph: { getModuleById(id: string): Module | undefined; invalidateModule(module: Module): void }; ws: { send(message: { type: "full-reload" }): void } };
type Plugin = {
  name: string;
  enforce: "pre";
  config(): { optimizeDeps: { exclude: string[]; rolldownOptions: { plugins: (typeof children)[] } }; ssr: { noExternal: string[] } };
  configResolved(config: { root: string; plugins: readonly { name: string }[] }): void;
  resolveId(id: string): string | undefined;
  load(id: string): string | undefined;
  transform(code: string, id: string): string | undefined;
  handleHotUpdate(context: { file: string; server: DevServer }): void;
};

const ID = "virtual:bisel-elements";
const FILES = new Set([".astro", ".html", ".js", ".jsx", ".liquid", ".md", ".mdx", ".mjs", ".njk", ".svelte", ".ts", ".tsx", ".vue"]);
/** What's built, and what isn't the site's. */
const NOT = /^(?:node_modules|dist|build|public|static)$|^\./;

const folder = new URL("../elements/", import.meta.url);
const known = () => new Set(readdirSync(folder).filter((name) => name.endsWith(".js")).map((name) => name.slice(0, -3)));

function* filesIn(folder: string): Generator<string> {
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (NOT.test(entry.name)) continue;
    const path = join(folder, entry.name);
    if (entry.isDirectory()) yield* filesIn(path);
    else if (FILES.has(extname(entry.name))) yield path;
  }
}
/** The elements that are named in some text, however it says them. */
const namedIn = (text: string, all: Set<string>) => [...text.matchAll(/\bbisel-([a-z][a-z-]*)/g)].map(([, name]) => name).filter((name) => all.has(name));

// Svelte bypasses custom getters when it walks a server's page. Let it find
// our original children without changing Node.prototype for everyone. In
// development Vite may already have bundled Svelte before our transform runs.
const children = {
  name: "bisel-svelte-children",
  transform(code: string, id: string) {
    if (!id.endsWith("/svelte/src/internal/client/dom/operations.js")) return;
    return code.replace("first_child_getter.call(node)", '(node?.localName?.startsWith("bisel-") ? node.firstChild : $&)');
  },
};

export default function bisel({ elements }: Options = {}): Plugin {
  const all = known();
  const wrong = elements?.filter((name) => !all.has(name)) ?? [];
  if (wrong.length) throw new Error(`Bisel has no ${wrong.map((name) => `<bisel-${name}>`).join(", ")}.`);
  const used = new Set(elements);
  let root = "";
  let svelte = false;
  return {
    name: "bisel-elements",
    enforce: "pre",
    // Taken apart and put together again it would be on the page twice.
    config: () => ({ optimizeDeps: { exclude: ["@bisel/elements"], rolldownOptions: { plugins: [children] } }, ssr: { noExternal: ["@bisel/elements"] } }),
    configResolved(config) {
      root = config.root;
      svelte = config.plugins.some(({ name }) => name.startsWith("vite-plugin-svelte"));
    },
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load(id) {
      if (id !== `\0${ID}`) return undefined;
      if (!elements) for (const file of filesIn(root)) for (const name of namedIn(readFileSync(file, "utf8"), all)) used.add(name);
      return [...used].sort().map((name) => `import "@bisel/elements/${name}.js";`).join("\n");
    },
    transform(code, id) {
      if (!svelte) return;
      const file = id.split("?")[0];
      const changed = children.transform(code, file);
      if (changed !== undefined) return changed;
      // SvelteKit has to define the elements before it takes the page over.
      if (/\/generated\/client(?:-optimized)?\/app\.js$/.test(file)) return `import "${ID}";\n${code}`;
    },
    handleHotUpdate({ file, server }) {
      if (elements || relative(root, file).startsWith("..") || !FILES.has(extname(file))) return;
      const fresh = namedIn(readFileSync(file, "utf8"), all).filter((name) => !used.has(name));
      const module = server.moduleGraph.getModuleById(`\0${ID}`);
      if (!fresh.length || !module) return;
      server.moduleGraph.invalidateModule(module);
      server.ws.send({ type: "full-reload" });
    },
  };
}

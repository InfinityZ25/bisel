/*
 * Builds dist/ from Bisel itself, compiled, in ../../dist:
 *
 *   elements/button.js      An element each. Importing it defines <bisel-button>.
 *   index.js                All of them.
 *   functions.js            What isn't an element: toast, sound, setAppearance…
 *   bisel-elements.js       All of that in one file, for a script tag.
 *   chunks/                 What several of those use, once. So there's one stack of open panels, one lamp and one voice.
 *   *.css                   See css.mjs.
 *   server.js, integrations/   See integrations/build.mjs.
 *   types/ and the rest     See types.mjs.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { rolldown } from "rolldown";

import { buildStyles } from "./css.mjs";

export const root = resolve(import.meta.dirname, "..");
export const bisel = resolve(root, "../../dist");
if (!existsSync(`${bisel}/index.js`)) throw new Error("Bisel itself isn't built. Run npm run build at the root of the repository first.");
const { version } = JSON.parse(readFileSync(`${root}/package.json`, "utf8"));
export const meta = JSON.parse(readFileSync(`${root}/src/meta.json`, "utf8"));

/** Where Bisel's components find React, and where our own files find each other: they ask by the names they'll have once they're built. */
export const alias = {
  react: `${root}/src/react.ts`,
  "react-dom": `${root}/src/react-dom.ts`,
  "@bisel/react": bisel,
  "react/jsx-runtime": resolve(root, "node_modules/preact/jsx-runtime/dist/jsxRuntime.mjs"),
};

/** What the host has to know of a component, and no more: it's in every page. */
export function spec({ tag, props, rest, element, control, handle, ref, children, two, asks, required = [] }) {
  const needs = required.filter((name) => /^(?:data|function|draw)/.test(props[name]));
  const needsTwo = required.filter((name) => two && name in two);
  return { tag, props, rest: rest || undefined, element, control, handle, ref, children, two, asks, needs: needs.length ? needs : undefined, needsTwo: needsTwo.length ? needsTwo : undefined };
}
export const fileOf = (name) => meta[name].tag.slice("bisel-".length);
/** The class of an element: BiselButtonElement. */
const classOf = (name) => `Bisel${name.replace(/^Bisel/, "")}Element`;

const overridden = new Set([...readFileSync(`${root}/src/overrides.ts`, "utf8").matchAll(/^ {2}([A-Z]\w+): \{/gm)].map(([, name]) => name));
const elementFile = (name) => `import { define } from "${root}/src/define.ts";
${overridden.has(name) ? `import { overrides } from "${root}/src/overrides.ts";\n` : ""}import { ${name} } from "${bisel}/${meta[name].file}";
export const ${classOf(name)} = define(${name}, ${JSON.stringify(spec(meta[name]))}${overridden.has(name) ? `, overrides.${name}` : ""});`;

/** Bisel's functions, by their names. Its components are elements here, and a hook is no use without React. */
async function functions() {
  const made = await rolldown({ input: `${bisel}/index.js`, external: /^react/, logLevel: "silent" });
  const { output } = await made.generate({ format: "esm" });
  return output[0].exports.filter((name) => !meta[name] && !/^use[A-Z]/.test(name) && name !== "toast");
}

export async function entries() {
  const names = Object.keys(meta);
  return {
    ...Object.fromEntries(names.map((name) => [`elements/${fileOf(name)}`, elementFile(name)])),
    index: names.map((name) => `export * from "entry:elements/${fileOf(name)}";`).join("\n"),
    functions: `export { ${(await functions()).join(", ")} } from "${bisel}/index.js";\nexport { toast } from "${root}/src/toast.ts";`,
    "bisel-elements": 'export * from "entry:index";\nexport * from "entry:functions";',
  };
}

// Keep the bundled components from retaining a detached host. These can go
// once the same clean-ups are in the compiled React package.
function componentCode(code, id) {
  if (id.endsWith("/sheets.js")) return code.replaceAll("@bisel/react/", "@bisel/elements/");
  // A shared observer made inside watch closes over the very first instrument.
  if (id.endsWith("/instruments.js")) return code.replace(/(let observer = null;[\s\S]*?observer \?\?= new IntersectionObserver\()(.+?)(, \{ rootMargin:)/, "const visible = $2;\n$1visible$3");
  // The abort reason keeps the stack of the last unmount.
  if (id.endsWith("/lamp.js")) return code.replace("listening?.abort();", "listening?.abort(); listening = undefined;");
  // The document timeline owns the moving shine even after its button has gone.
  if (id.endsWith("/slide-to.js")) return code.replace("const passing = useRef([]);", "$&\n    useIsomorphicLayoutEffect(() => () => passing.current.forEach((each) => each.cancel()), []);");
}

export const options = (pages) => ({
  platform: "browser",
  resolve: { alias, conditionNames: ["import", "browser", "default"], extensionAlias: { ".js": [".js", ".ts"] } },
  transform: { define: { "process.env.NODE_ENV": '"production"' } },
  plugins: [{
    name: "entries",
    resolveId: { filter: { id: /^entry:/ }, handler: (id) => ({ id, moduleSideEffects: true }) },
    load: { filter: { id: /^entry:/ }, handler: (id) => pages[id.slice("entry:".length)] },
    transform: { filter: { id: /\/dist\/(?:lib\/(?:sheets|instruments|lamp)|components\/slide-to)\.js$/ }, handler: componentCode },
  }],
  onLog(level, log) {
    // "use client" is React's, and says nothing here.
    if (level === "warn" && log.code !== "MODULE_LEVEL_DIRECTIVE") console.warn(log.message);
  },
});

/**
 * A page that imports a button by itself would ask for twenty small files. What
 * nearly every element uses is in two: the host with its Preact, and Bisel's
 * own common ground, which the functions use without the first.
 */
const MOST = 150;
const chunks = {
  groups: [
    { name: "host", test: /\/elements\/(?:src|node_modules)\/(?!.*toast)/, priority: 2 },
    { name: "ground", test: /\/bisel\/dist\/(?:lib|components\/provider)/, minShareCount: MOST, priority: 1 },
  ],
};

/** What in here was somebody else's first: Bisel's own list, and what's bundled. The names are those of node_modules. */
const BUNDLED = { preact: "What draws the elements.", "preact-render-to-string": "What draws them on a server.", entities: "What reads a page's `&amp;` on a server." };
function thirdParty() {
  const theirs = readFileSync(resolve(root, "../../THIRD-PARTY.md"), "utf8");
  const ours = Object.entries(BUNDLED).map(([name, does]) => `## ${name}\n\n${does}\n\n\`\`\`\n${readFileSync(`${root}/node_modules/${name}/LICENSE`, "utf8").trim()}\n\`\`\`\n`);
  return `# Third-party\n\nThis package has no dependencies. This is what in it was somebody else's first.\n\n${theirs.slice(theirs.indexOf("## ")).trim()}\n\n${ours.join("\n")}`;
}

async function build() {
  rmSync(`${root}/dist`, { recursive: true, force: true });
  const pages = await entries();
  // An element is defined in its own file and in no chunk: a bundler is told that only those do something when they're imported. So index.js, which has them all, is made apart.
  const several = await rolldown({ ...options(pages), input: Object.fromEntries(Object.keys(pages).filter((name) => /^(?:elements\/|functions$)/.test(name)).map((name) => [name, `entry:${name}`])) });
  await several.write({ dir: `${root}/dist`, format: "esm", entryFileNames: "[name].js", chunkFileNames: "chunks/[name].js", codeSplitting: chunks, comments: { jsdoc: false } });
  writeFileSync(`${root}/dist/index.js`, pages.index.replace(/entry:(.+?)"/g, './$1.js"') + "\n");
  const one = await rolldown({ ...options(pages), input: "entry:bisel-elements" });
  await one.write({ file: `${root}/dist/bisel-elements.js`, format: "esm", minify: true, codeSplitting: false, postBanner: `/*! @bisel/elements ${version}, MIT. With Preact in it, MIT. See THIRD-PARTY.md */` });
  writeFileSync(`${root}/dist/THIRD-PARTY.md`, thirdParty());
  buildStyles();
  // Astro's integration includes the generated types for its templates.
  for (const script of ["scripts/types.mjs", "integrations/build.mjs"]) execFileSync(process.execPath, [`${root}/${script}`], { cwd: root, stdio: "inherit" });
  console.error(`dist: ${readdirSync(`${root}/dist`, { recursive: true, withFileTypes: true }).filter((each) => each.isFile()).length} files`);
}
if (process.argv[1] === import.meta.filename) await build();

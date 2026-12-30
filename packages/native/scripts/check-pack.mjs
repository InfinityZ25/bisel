/*
 * Packs the library, unpacks it where an app would have it, and meets it as an
 * app does: its types, its tests in jest (which asks for CommonJS) and a bundle
 * for both phones. What's in the source and forgotten in the package is found here.
 */
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { fromRoot, library, run } from "./expo.mjs";

const app = resolve(library, ".packed");
const home = join(app, "node_modules/@bisel/native");
rmSync(app, { recursive: true, force: true });
mkdirSync(home, { recursive: true });
// An app of its own. Without this it'd be part of the library, whose name would then lead back to the library.
writeFileSync(join(app, "package.json"), `${JSON.stringify({ name: "an-app", private: true })}\n`);

run("npm", ["pack", "--loglevel", "error", "--pack-destination", app], { cwd: library });
const tarball = readdirSync(app).find((file) => file.endsWith(".tgz"));
run("tar", ["xzf", join(app, tarball), "-C", home, "--strip-components=1"]);

const inside = readdirSync(home, { recursive: true }).filter((file) => statSync(join(home, file)).isFile());
console.log(`${tarball}: ${(statSync(join(app, tarball)).size / 1000).toFixed(1)} kB, ${inside.length} files`);
const strays = inside.filter((file) => /\.(test|spec)\.|^(example|tests|scripts)\b|\.tgz$|babel\.config|jest\.config/.test(file));
if (strays.length) throw new Error(`These don't belong in the package: ${strays.join(", ")}`);

const { publint } = await import(pathToFileURL(fromRoot.resolve("publint")));
const { formatMessage } = await import(pathToFileURL(fromRoot.resolve("publint/utils")));
// Its suggestions are left out: they're about which Node it runs on, and it runs on none.
const { messages, pkg } = await publint({ pkgDir: home, level: "warning", pack: false });
if (messages.length) throw new Error(messages.map((message) => formatMessage(message, pkg)).join("\n"));
console.log("publint: nothing to say");

const typescript = resolve(library, "node_modules/typescript/bin/tsc");
writeFileSync(join(app, "app.tsx"), `import { BiselProvider, Button, useTheme, type ButtonProps } from "@bisel/native";\nimport { Plus } from "@bisel/native/icons";\n\nconst size: ButtonProps["size"] = "lg";\nexport const Save = () => <BiselProvider scheme={useTheme().scheme}><Button icon={Plus} size={size}>Save it</Button></BiselProvider>;\n// @ts-expect-error There's no such size, so the types are really there.\nexport const Wrong = () => <Button size="huge" />;\n`);
for (const [module, moduleResolution] of [["esnext", "bundler"], ["nodenext", "nodenext"]]) {
  const config = join(app, `tsconfig.${moduleResolution}.json`);
  writeFileSync(config, JSON.stringify({ compilerOptions: { module, moduleResolution, target: "es2022", jsx: "react-jsx", strict: true, noEmit: true, skipLibCheck: false, types: ["react-native"] }, files: ["app.tsx"] }));
  const { status, stdout } = spawnSync(process.execPath, [typescript, "-p", config, "--listFiles"], { encoding: "utf8" });
  if (!stdout.split("\n").includes(join(home, "dist/typescript", moduleResolution === "bundler" ? "module" : "commonjs", "index.d.ts"))) throw new Error(`Resolved as ${moduleResolution}, the types aren't the package's own`);
  // The others' own types may have faults. Only ours are ours to mend.
  const faults = stdout.split("\n").filter((line) => /error TS/.test(line) && !/node_modules\/(?!@bisel\/native)/.test(relative(app, resolve(process.cwd(), line.split("(")[0]))));
  if (status !== 0 && faults.length) throw new Error(faults.join("\n"));
  console.log(`types, resolved as ${moduleResolution}: right`);
}

// Those of what isn't exported, *.source.test.ts, have nothing to say about a package.
for (const file of ["tests", "babel.config.js"]) cpSync(resolve(library, file), join(app, file), { recursive: true, filter: (path) => !path.includes(".source.test.") });
writeFileSync(join(app, "tests/packed.test.ts"), `test("this is the packed one, as CommonJS", () => expect(require.resolve("@bisel/native")).toBe(${JSON.stringify(join(home, "dist/commonjs/index.js"))}));\n`);
writeFileSync(join(app, "jest.config.js"), `// The package's own names aren't led back to the source here.\nconst { moduleNameMapper, ...config } = require("../jest.config.js");\nmodule.exports = { ...config, moduleNameMapper: Object.fromEntries(Object.entries(moduleNameMapper).filter(([name]) => !name.includes("@bisel/native"))) };\n`);
run(process.execPath, [resolve(library, "node_modules/jest/bin/jest.js"), "--runInBand"], { cwd: app });

run(process.execPath, [resolve(dirname(import.meta.filename), "bundle.mjs"), "--built", home]);

/*
 * Exports the gallery for iOS and Android. It takes no Mac and no Android: it
 * shows that Metro finds everything and that Hermes, the engine on both, accepts
 * it. It doesn't show that it runs. With --built <folder> it's made of a package
 * that has been built, instead of the source.
 */
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parseArgs } from "node:util";

import { example, exportGallery, library } from "./expo.mjs";

const { values } = parseArgs({ options: { built: { type: "string" } } });
const out = resolve(example, "dist", values.built ? "native-built" : "native");
rmSync(out, { recursive: true, force: true });
const built = values.built && resolve(values.built);
exportGallery(["ios", "android"], out, { built, maps: true });

/** What every file of Hermes bytecode starts with. */
const hermes = "c61fbc03c103191f";
/** A file of this library, as it should be in there. Metro can be led to another copy without a word. */
const ours = built ? join(built, "dist/module/components/button.js") : join(library, "src/components/button.tsx");
for (const platform of ["ios", "android"]) {
  const bundles = readdirSync(out, { recursive: true }).filter((file) => file.includes(`/${platform}/`) && file.endsWith(".hbc"));
  if (bundles.length !== 1) throw new Error(`${platform}: expected one bundle of bytecode, and there are ${bundles.length}`);
  const bytes = readFileSync(join(out, bundles[0]));
  if (bytes.subarray(0, 8).toString("hex") !== hermes) throw new Error(`${platform}: ${bundles[0]} isn't Hermes bytecode`);
  const { sources } = JSON.parse(readFileSync(join(out, `${bundles[0]}.map`), "utf8"));
  if (!sources.some((source) => ours.endsWith(source))) throw new Error(`${platform}: ${relative(library, ours)} isn't in it. What is: ${sources.filter((source) => /components\/button\./.test(source)).join(", ")}`);
  console.log(`${platform}: ${(bytes.length / 1e6).toFixed(2)} MB of Hermes bytecode, ${relative(library, join(out, bundles[0]))}`);
}

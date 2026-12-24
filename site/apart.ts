/*
 * The utilities only the samples say, in a file of their own. Tailwind puts all
 * it finds in one, and seventeen applications say a lot that a page about a
 * button would wait for. Only while building: developing, it's all in one.
 */
import { compile } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";
import { readdirSync, readFileSync } from "node:fs";
import { extname, resolve } from "node:path";

import { isWhen, setBy, settled } from "../scripts/classes.js";

const here = import.meta.dirname;
const ofSamples = (file: string) => /^samples\//.test(file);

/** `rest` goes after what's in site.css, which has the others. `samples` is the styles only they need. */
export async function apart() {
  const files = (readdirSync(here, { recursive: true }) as string[]).filter((file) => /\.tsx?$/.test(file) && !/^(?:dist\/|\.)/.test(file));
  const scanner = new Scanner({ sources: [] });
  const said = new Map(files.map((file) => [file, new Set(scanner.getCandidatesWithPositions({ content: readFileSync(resolve(here, file), "utf8"), extension: extname(file).slice(1) }).map(({ candidate }) => candidate))]));
  const build = async (words: Iterable<string>, layer = "utilities") =>
    (await compile(`@reference "./site.css";\n@layer ${layer} { @tailwind utilities source(none); }`, { base: here, polyfills: 0, onDependency() {} })).build([...words]);

  const every = await build(new Set([...said.values()].flatMap((words) => [...words])));
  const classes = setBy(every);
  const says = new Map([...said].map(([file, words]) => [file, new Set([...words].filter((word) => classes.has(word)))]));
  const away = settled(says, new Map(files.map((file) => [file, ofSamples(file) ? "samples" : undefined])), classes);
  const all = new Set([...says].filter(([file]) => ofSamples(file)).flatMap(([, words]) => [...words]));
  const stay = [...all].filter((word) => !away.has(word));
  return {
    rest: `\n@source not "./samples";\n${stay.map((word) => `@source inline(${JSON.stringify(word)});`).join("\n")}\n`,
    // As in the library: what's said plainly goes a layer below, so that what a page says for a moment or a width still comes after it.
    samples: `${await build([...away.keys()].filter((word) => !isWhen(word)), "utilities.apart")}\n${await build([...away.keys()].filter(isWhen))}`,
  };
}

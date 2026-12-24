/*
 * Which stylesheets a part of the library needs. styles.css is on every page, so
 * it only holds what most pages use. The families most pages don't are in files
 * of their own, and which one goes with which component isn't written down
 * anywhere: it's read from the classes the sources say.
 */
import { readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

export const FAMILIES = ["loud", "charts"] as const;

const src = resolve(import.meta.dirname, "../src");
const read = (file: string) => readFileSync(resolve(src, file), "utf8");
/** These have another word on a class from somewhere else, for some readers. They don't make it everyone's. */
const SAYS_AGAIN = /\/(forced|less)\.css$/;
/** The classes a stylesheet of ours has rules for, through what it imports. */
function hooks(sheet: string, found = new Set<string>()) {
  const text = read(`styles/${sheet}`).replace(/\/\*[^]*?\*\//g, "");
  for (const [, inner] of text.matchAll(/@import "\.\/([^"]+)"/g)) if (!SAYS_AGAIN.test(inner)) hooks(inner, found);
  for (const [name] of text.matchAll(/(?<=\.)bisel-[\w-]+/g)) found.add(name);
  return found;
}

/** The files there are beside styles.css, by name, and which of ours each is made from. */
type Sheets = Map<string, string>;
export const families = (): Sheets => new Map(FAMILIES.map((family) => [family, `${family}.css`]));
/** The same in smaller pieces, for a page that counts them: loud.css is eight files that have nothing to do with each other. The charts share most of theirs. */
export const parts = (): Sheets =>
  new Map(FAMILIES.flatMap((family): [string, string][] =>
    family === "charts" ? [[family, `${family}.css`]] : [...read(`styles/${family}.css`).matchAll(/@import "\.\/(components\/([\w-]+)\.css)"/g)].map(([, file, name]) => [`${family}/${name}`, file])));

const NAMES = /(?<![\w-])bisel-[\w-]+/g;
/** Which of these a text says a class of: a source file, or a page that's been rendered. */
export function saysOf(sheets = families()) {
  const base = hooks("tailwind.css");
  const only = [...sheets].map(([name, file]) => [name, new Set([...hooks(file)].filter((each) => !base.has(each)))] as const);
  return (text: string) => {
    const said = [...new Set(text.match(NAMES))];
    return only.filter(([, classes]) => said.some((name) => classes.has(name))).map(([name]) => name);
  };
}

const AT_ONCE = /^(?:import|export) (?!type\b)[^;]*? from "(\.[^"]+)\.js";/gm;
const LATER = /\bimport\("(\.[^"]+)\.js"\)/g;
/** Each source file: the sheets it says a class of, and what it's built from, at once or once it's wanted. */
function sources(sheets: Sheets) {
  const says = saysOf(sheets);
  const files = (readdirSync(src, { recursive: true }) as string[]).filter((file) => /\.tsx?$/.test(file));
  const texts = new Map(files.map((file) => [file, read(file)]));
  const from = (file: string, way: RegExp) =>
    [...texts.get(file)!.matchAll(way)].map(([, path]) => resolve(src, dirname(file), path).slice(src.length + 1)).map((at) => [`${at}.tsx`, `${at}.ts`].find((each) => texts.has(each))!);
  return new Map(files.map((file) => [file, { own: says(texts.get(file)!), beside: from(file, AT_ONCE), later: from(file, LATER) }]));
}

/** For each source file, the ones it needs, its own or those of what it's built from. */
export function needs(sheets = families()): Map<string, Set<string>> {
  const all = sources(sheets);
  return new Map(
    [...all.keys()].map((file) => {
      const reached = new Set([file]);
      for (const each of reached) all.get(each)!.beside.forEach((next) => reached.add(next));
      return [file, new Set([...reached].flatMap((each) => all.get(each)!.own))];
    }),
  );
}

/** Which part's file is sure to be on a page that has this one. None, if it can be there with styles.css alone. */
export function homes(): Map<string, string | undefined> {
  const all = sources(parts());
  const needed = needs(parts());
  const found = new Map([...all].map(([file, { own }]) => [file, file === "index.ts" ? undefined : (own[0] ?? [...needed.get(file)!][0])]));
  const users = new Map([...all.keys()].map((file) => [file, [...all].filter(([, { beside, later }]) => beside.includes(file) || later.includes(file)).map(([user]) => user)]));
  // And one that's only ever fetched by those that have it.
  for (let more = true; more; ) {
    more = false;
    for (const [file, by] of users) {
      const [one, ...others] = new Set(by.map((user) => found.get(user)));
      if (found.get(file) || !one || others.length) continue;
      found.set(file, one);
      more = true;
    }
  }
  return found;
}

if (import.meta.main) for (const [file, found] of needs(parts())) if (found.size) console.log(file, [...found].join(" "));

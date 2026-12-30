/*
 * What the stylesheets say about every token, as text: its name, what it's worth
 * and what's written above it. The script that writes tokens/ reads them with
 * this, and so does the test that tells whether they've changed since.
 */
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const styles = resolve(root, "src/styles");

export type Declared = {
  name: string;
  source: string;
  file: string;
  /** What it says under some condition: more contrast, a finger, the dark. */
  also: { when: string; source: string }[];
};

type Line = { name: string; value: string; within: string[] };

/** Every declaration in a stylesheet, with what it's inside of. Text in quotes and brackets is left alone, whatever's in it. */
function declarations(css: string): Line[] {
  const found: Line[] = [];
  const within: string[] = [];
  let text = "";
  let deep = 0;
  for (let at = 0; at < css.length; at++) {
    const letter = css[at];
    if (letter === "/" && css[at + 1] === "*") {
      at = css.indexOf("*/", at) + 1;
      continue;
    }
    if (letter === '"' || letter === "'") {
      const end = css.indexOf(letter, at + 1);
      text += css.slice(at, end + 1);
      at = end;
      continue;
    }
    if (letter === "(") deep++;
    if (letter === ")") deep--;
    if (deep || !"{};".includes(letter)) {
      text += letter;
      continue;
    }
    const said = text.replace(/\s+/g, " ").trim();
    text = "";
    if (letter === "{") {
      within.push(said);
      continue;
    }
    const [, name, value] = /^([\w-]+)\s*:\s*(.*)$/.exec(said) ?? [];
    if (name) found.push({ name, value, within: [...within] });
    if (letter === "}") within.pop();
  }
  return found;
}

const read = (file: string) => readFileSync(file, "utf8");

/** A stylesheet and all it brings along, in the order they're read. Tailwind's own aren't ours. */
function sheets(file: string): string[] {
  const inside = [...read(file).matchAll(/^@import "(\.[^"]+)"/gm)].map(([, path]) => resolve(dirname(file), path)).filter(existsSync);
  return [...inside.flatMap(sheets), file];
}

/** The page itself, or a part of it with a look of its own. A token is what's said there, and nowhere deeper. */
const isPage = (selector: string) => selector.split(/,\s*/).some((each) => /^(?::root|\[data-appearance="\w+"\]|\[dir="\w+"\])$/.test(each));

/** Every token there is, in the order the stylesheets have them. */
export function readTokens(): Declared[] {
  const tokens = new Map<string, Declared>();
  for (const path of ["styles.css", "charts.css", "loud.css"].flatMap((name) => sheets(resolve(styles, name)))) {
    const file = relative(root, path);
    for (const { name, value, within } of declarations(read(path))) {
      // has- only says that a stylesheet is there.
      if (!name.startsWith("--bisel-") || name.startsWith("--bisel-has-")) continue;
      const selectors = within.filter((each) => !each.startsWith("@"));
      if (selectors.length !== 1 || !isPage(selectors[0])) continue;
      const conditions = within.filter((each) => each.startsWith("@") && !each.startsWith("@layer"));
      const short = name.slice("--bisel-".length);
      const known = tokens.get(short);
      if (!known) tokens.set(short, { name: short, source: value, file, also: [] });
      else known.also.push({ when: [...conditions, ...(/^\[(?:dir|data-appearance)="\w+"\]$/.test(selectors[0]) ? selectors : [])].join(" "), source: value });
    }
  }
  return [...tokens.values()];
}

/** The utilities of theme.css, each with what it says: raised, well, lifted… */
export function readUtilities(): Map<string, string> {
  const css = read(resolve(styles, "theme.css"));
  const found = new Map<string, string>();
  for (const { index, 0: head, 1: name } of css.matchAll(/^@utility ([\w-]+) \{/gm)) {
    const end = css.indexOf("\n}", index);
    found.set(name, css.slice(index + head.length, end).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s+/g, " ").trim());
  }
  return found;
}

/** What theme.css names its utilities after: --color-accent, --radius-card, and the line heights that go with a size. */
export const readTheme = (): Map<string, string> => new Map(declarations(read(resolve(styles, "theme.css"))).filter(({ within }) => within[0] === "@theme inline").map(({ name, value }) => [name, value]));

/** The tables of STYLE.md, under the heading each one is under: a row is a list of its cells, without their marks. */
export function readTables(): Map<string, string[][]> {
  const tables = new Map<string, string[][]>();
  let heading = "";
  let open: string[][] | null = null;
  for (const line of read(resolve(root, "STYLE.md")).split("\n")) {
    const title = /^#+ (.*)$/.exec(line)?.[1];
    if (title) heading = title;
    if (!line.startsWith("|")) {
      open = null;
      continue;
    }
    const cells = line.split("|").slice(1, -1).map((cell) => cell.replace(/`/g, "").trim());
    if (cells.every((cell) => /^-+$/.test(cell))) continue;
    if (open) {
      open.push(cells);
      continue;
    }
    // The first row says what the columns are. A second table under one heading is that one's, and its number.
    open = [];
    tables.set(tables.has(heading) ? `${heading} 2` : heading, open);
  }
  return tables;
}

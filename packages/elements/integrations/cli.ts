#!/usr/bin/env node
/*
 * npx @bisel/elements draw dist
 *
 * For a site that's a folder of pages, whatever made it. Every .html in it is
 * drawn where it is. Drawn again it stays as it was.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

import { draw } from "@bisel/elements/server";

const HELP = `npx @bisel/elements draw <folder or file>…   Draws the elements in every .html, where it is.
npx @bisel/elements draw -                   Reads a page, and writes it drawn.
  --check                               Writes nothing, and fails if there's anything to draw.`;

const pagesIn = (path: string): string[] => (statSync(path).isDirectory() ? readdirSync(path, { recursive: true }).map(String).filter((name) => /\.html?$/i.test(name) && !/(?:^|[\\/])node_modules[\\/]/.test(name)).map((name) => join(path, name)) : [path]);

function main([command, ...rest]: string[]) {
  const paths = rest.filter((each) => !each.startsWith("--"));
  const isCheck = rest.includes("--check");
  if (command !== "draw" || !paths.length) {
    console.log(HELP);
    return command === undefined || /^(?:--?h(?:elp)?|help)$/.test(command) ? 0 : 1;
  }
  const problems = new Map<string, Set<string>>();
  const drawIn = (html: string, page: string) => draw(html, { onProblem({ tag, message }) {
    const line = `<${tag}>: ${message}`;
    if (!problems.has(line)) problems.set(line, new Set());
    problems.get(line)!.add(page);
  } });
  const tell = () => problems.forEach((pages, line) => console.error(`  left for the browser, in ${[...pages].slice(0, 3).join(", ")}${pages.size > 3 ? ` and ${pages.size - 3} more` : ""}. ${line}`));

  if (paths[0] === "-") {
    const html = readFileSync(0, "utf8");
    const drawn = drawIn(html, "the page");
    if (!isCheck) process.stdout.write(drawn);
    tell();
    return isCheck && drawn !== html ? 1 : 0;
  }
  let changed = 0;
  const pages = paths.flatMap(pagesIn);
  for (const page of pages) {
    const html = readFileSync(page, "utf8");
    const drawn = drawIn(html, relative(process.cwd(), page));
    if (drawn === html) continue;
    changed++;
    if (!isCheck) writeFileSync(page, drawn);
  }
  console.error(`${changed} of ${pages.length} ${pages.length === 1 ? "page" : "pages"} ${isCheck ? "to be drawn" : "drawn"}`);
  tell();
  return isCheck && changed ? 1 : 0;
}
process.exitCode = main(process.argv.slice(2));

/*
 * A component whose stylesheet isn't on the page draws as bare elements, and
 * nothing says why. So in development each one that needs loud.css or
 * charts.css asks for it. Which do is read from their classes, and the asking
 * is put in here, as the library is built: nobody has to remember to.
 */
import { posix } from "node:path";

import { parts, saysOf } from "./needs.ts";

const says = saysOf(parts());
/** One compiled file, with each component that says a class of a family asking for its sheet. In production a bundler finds nothing left to ask. */
export function reminded(code: string, file: string): string {
  const sheets = says(code);
  if (!sheets.length) return code;
  let asked = 0;
  const body = code.replace(/^export (?:default )?function [A-Z]\w*\(.*\) \{$/gm, (line) => (asked++, `${line}\n    if (process.env.NODE_ENV !== "production")\n        wantSheet(${sheets.map((sheet) => `"${sheet}"`).join(", ")});`));
  if (!asked) {
    if (/^components\//.test(file)) throw new Error(`${file} needs ${sheets.join(" and ")}, and none of its components could be found to say so.`);
    return code;
  }
  const at = posix.relative(posix.dirname(file), "lib/sheets.js");
  // After "use client", which only counts as the first thing in a file.
  return body.replace(/^("use client";\n)?/, `$1import { wantSheet } from "${at.startsWith(".") ? at : `./${at}`}";\n`);
}

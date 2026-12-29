/*
 * One piece of the build, by itself, for an agent that writes to Figma through
 * its MCP server: what everything else stands on. Each finds what it needs by
 * its name in the file, so they're run in order, one call each, and any can be
 * run again.
 */
import type { CatalogEntry, IconRow } from "../data/types.ts";
import { begin } from "../engine.ts";
import { read } from "../foundations/read.ts";
import { setOut } from "../kit/canvas.ts";
import { makeIcons } from "../kit/icons.ts";
import { file, settleKeys } from "../kit/file.ts";
import { placesOf } from "../pages.ts";

export interface All {
  /** What the whole file has, so everything knows its place. */
  order: CatalogEntry[];
  examples: { key: string; name: string }[];
}
export const told = () => {
  settleKeys();
  const { made, missing } = file.report;
  return { made, missing: missing.slice(0, 8) };
};

export async function ground({ order, examples, run, icons, last }: All & { run?: () => Promise<void>; icons?: IconRow[]; last?: boolean }) {
  // Nothing has a colour to be drawn in before there are any.
  const sheet = await begin([], placesOf(order, order, examples), "auto");
  if (run) await run();
  else await read();
  if (icons) await makeIcons(icons, await sheet.section("icons"));
  if (last) await setOut(sheet);
  return told();
}

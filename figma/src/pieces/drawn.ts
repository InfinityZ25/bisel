/* A piece that draws: a family's components, or a page. What another piece has made is found in the file, and used as it is. */
import { begin } from "../engine.ts";
import { read, readIcons } from "../foundations/read.ts";
import { ensure, known } from "../kit/component.ts";
import type { Family } from "../kit/define.ts";
import type { Box } from "../kit/el.ts";
import { drawIn } from "../kit/mount.ts";
import { type Layout, placesOf } from "../pages.ts";
import { type All, told } from "./ground.ts";

export async function drawn({ order, examples, family, asks = [], page }: All & {
  /** The components to make, or to put right. */
  family?: Family;
  /** Those it uses and another piece has made. */
  asks?: string[];
  page?: (families: number, layout: Layout) => { key: string; name: string; draw: () => Box };
}) {
  const sheet = await begin(family ? [family] : [], placesOf(order, order, examples), "auto");
  await read();
  await readIcons(await sheet.section("icons"));
  for (const name of asks) await known(name, (slug) => sheet.section(slug), order);
  for (const def of family?.components ?? []) await ensure(def);
  if (page) {
    const { key, name, draw } = page(order.length, sheet.layout);
    await drawIn(await sheet.frame(key, name), draw());
  }
  return told();
}

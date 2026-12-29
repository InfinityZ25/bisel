/*
 * The simulator, for a test or a script. A plugin itself needs nothing from
 * here: it has the figma global, and sim/cli.ts runs it.
 *
 *   const { figma, sim } = createFigma({ plan: "professional" });
 *   await build(figma);
 *   assert.deepEqual(sim.notes(), []);
 *   const { image, differences } = await picture(figma.currentPage, { mode: "dark", scale: 2, compare: true });
 *   await close();
 */
import type { BaseNode } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import type { N } from "./document.ts";
import * as dumps from "./dump.ts";
import { behind } from "./expose.ts";
import { type Shot, html as toHtml, picture as toPicture } from "./render/picture.ts";

const inside = (node: BaseNode | N): N => behind<N>(node) ?? (node as N);

/** A picture of a page or a node, and where the browser disagrees with the simulator if it's asked to compare. */
export const picture = (node: BaseNode | N, shot?: Shot) => toPicture(inside(node), shot);
/** The same as a page of HTML that needs nothing else. */
export const html = (node: BaseNode | N, shot?: Shot) => toHtml(inside(node), shot);
/** A node and everything in it, as plain objects. */
export const dump = (node: BaseNode | N, deep = true) => dumps.dump(inside(node), deep);
/** The variables and the styles of the file a node is in, by name. */
export const tokens = (node: BaseNode | N) => dumps.tokens(inside(node));

export { type Setup, type Sim, createFigma } from "./figma.ts";
export { type Run, runPlugin } from "./run.ts";
export { type Difference, type Shot, close } from "./render/picture.ts";
export type { Dumped } from "./dump.ts";
export type { Note } from "./errors.ts";

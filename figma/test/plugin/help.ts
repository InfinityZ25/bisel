import type { ComponentNode, ComponentSetNode, InstanceNode, PluginAPI, SectionNode } from "@figma/plugin-typings/plugin-api-standalone.d.ts";
import { pathToFileURL } from "node:url";
import { chosen } from "../../scripts/bundle.ts";
import { type Setup, createFigma, dump } from "../../sim/index.ts";
import { build } from "../../src/build.ts";
import type { Example } from "../../src/examples.ts";
import type { Family } from "../../src/kit/define.ts";
import type { Choice } from "../../src/said.ts";

/** The families that are in the folder, by their slugs, with what they ask for. */
export async function drawn(...slugs: string[]) {
  const all = await chosen(slugs);
  const load = async <T>(list: { file: string }[]) => Promise.all(list.map(async ({ file }) => ((await import(pathToFileURL(file).href)) as { default: T }).default));
  return { families: await load<Family>(all.families), examples: await load<Example>(all.examples) };
}

export const file = (plan: Setup["plan"] = "professional") => {
  const made = createFigma({ plan, documentAccess: "dynamic-page" });
  const figma: PluginAPI = made.figma;
  const { sim } = made;
  /** Builds in this file, as often as it's asked. */
  const run = (families: Family[], examples: Example[] = [], choice: Partial<Choice> = {}) => {
    (globalThis as unknown as { figma: PluginAPI }).figma = figma;
    return build(families, examples, { what: "all", foundations: true, layout: "auto", ...choice });
  };
  return { figma, sim, run };
};
export type File = ReturnType<typeof file>;

/** Everything that's in it, to see whether anything's changed. */
export const whole = (figma: PluginAPI) => JSON.stringify(figma.root.children.map((page) => dump(page)));

export const sectionOf = (figma: PluginAPI, name: string) => figma.root.children.flatMap((page) => page.children).find((one): one is SectionNode => one.type === "SECTION" && one.name === name);
/** A component by its name, wherever it is, that isn't one of a set's own. */
export const component = <T extends ComponentNode | ComponentSetNode>(figma: PluginAPI, name: string) => {
  for (const page of figma.root.children) {
    const found = page.findOne((one) => one.name === name && (one.type === "COMPONENT_SET" || (one.type === "COMPONENT" && one.parent?.type !== "COMPONENT_SET")));
    if (found) return found as T;
  }
  return null;
};
export const keyOf = (node: InstanceNode, name: string) => Object.keys(node.componentProperties).find((key) => key.replace(/#.*$/, "") === name)!;

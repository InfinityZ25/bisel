/* The plugin as Figma starts it: a window, and what's done when it asks. */
import guides from "guides:all";
import { catalog } from "./data/catalog.ts";
import { build } from "./build.ts";
import { Stopped, stop } from "./kit/file.ts";
import { examples, families } from "./registry.ts";
import type { Choice } from "./said.ts";
import type { FromWindow, ToWindow } from "./ui/messages.ts";

const tell = (message: ToWindow) => figma.ui.postMessage(message);

figma.showUI(__html__, { width: 400, height: 640, themeColors: true, title: "Bisel" });

function hello() {
  const drawn = new Set([...families, ...guides].map(({ slug }) => slug));
  const references = new Set(guides.map(({ slug }) => slug));
  const groups: Extract<ToWindow, { type: "hello" }>["groups"] = [...new Set(catalog.map(({ group }) => group))].map((group) => ({ name: group, items: catalog.filter((one) => one.group === group && drawn.has(one.slug)).map(({ slug, name }) => ({ key: slug, name, reference: references.has(slug) })) })).filter(({ items }) => items.length);
  if (examples.length) groups.push({ name: "Examples", items: examples.map(({ key, name }) => ({ key, name })) });
  let before: { at: string } | null = null;
  try {
    before = JSON.parse(figma.root.getPluginData("bisel:last") || "null") as typeof before;
  } catch {
    // It's the first time.
  }
  tell({ type: "hello", groups, before });
}

async function version(name: string) {
  try {
    // Too soon after the last change, and that isn't in it.
    await new Promise((done) => setTimeout(done, figma.command === "test" ? 0 : 1000));
    await figma.saveVersionHistoryAsync(name);
  } catch {
    // Not every file has a history.
  }
}

async function go(id: string) {
  const node = await figma.getNodeByIdAsync(id);
  let page: BaseNode | null = node;
  while (page && page.type !== "PAGE") page = page.parent;
  if (!node || !page) return;
  await figma.setCurrentPageAsync(page as PageNode);
  figma.viewport.scrollAndZoomIntoView([node as SceneNode]);
}

async function run(choice: Choice) {
  stop(false);
  const started = Date.now();
  let last = 0;
  try {
    // A place to go back to, for whoever built over something.
    await version("Before Bisel was built");
    const result = await build(families, examples, choice, (progress) => {
      // The window needs to know as often as someone can see it.
      if (Date.now() - last < 60 && progress.share < 1) return;
      last = Date.now();
      tell({ type: "progress", ...progress });
    }, guides);
    figma.root.setPluginData("bisel:last", JSON.stringify({ at: new Date().toISOString() }));
    tell({ type: "done", ...result, took: Date.now() - started });
    if (choice.what === "all" && result.drawn[0]) await go(result.drawn[0].id);
    await version("Bisel, built");
  } catch (error) {
    if (error instanceof Stopped) return tell({ type: "stopped" });
    const { message, stack } = error as Error;
    console.error(stack ?? message);
    tell({ type: "failed", message });
    if (figma.command === "test") throw error;
  }
}

let going: Promise<void> = Promise.resolve();
figma.ui.onmessage = (message: FromWindow) => {
  if (message.type === "hello") hello();
  if (message.type === "stop") stop(true);
  if (message.type === "build") going = going.then(() => run(message.choice));
  if (message.type === "close") going = going.then(() => figma.closePlugin());
  if (message.type === "go") void go(message.id);
};

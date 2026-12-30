/* Exercise the exact files a designer imports, including the bridge from the
 * window. A missing family must fail the build even if it was left out before
 * the window had a chance to list it. */
import assert from "node:assert/strict";
import { runPlugin } from "../sim/run.ts";
import { nameOf } from "../sim/document.ts";
import { catalog } from "../src/data/catalog.ts";
import type { ToWindow } from "../src/ui/messages.ts";

const { sim } = await runPlugin({
  plugin: "manifest.json",
  plan: "starter",
  command: "test",
  timeout: 300_000,
  say: [{ type: "hello" }, { type: "build", choice: { layout: "auto", what: "all", foundations: true } }, { type: "close" }],
});
const messages = sim.ui.sent as ToWindow[];
const hello = messages.find((message) => message.type === "hello");
const result = messages.find((message) => message.type === "done");
assert.ok(hello && result, "The plugin did not complete the build");
const names = hello.groups.filter((group) => group.name !== "Examples").flatMap((group) => group.items.map((item) => item.key));
assert.deepEqual(names.sort(), catalog.map((item) => item.slug).sort());
assert.deepEqual(sim.doc.root.kids.map(nameOf), ["Start here", "Components", "Examples"]);
const sections = sim.doc.root.kids.flatMap((page) => page.kids.filter((node) => node.type === "SECTION").map(nameOf));
for (const item of hello.groups.flatMap((group) => group.items)) assert.ok(sections.includes(item.name), item.name);
assert.equal(result.layout, "few");
console.log(result.report.made, result.drawn.length, "sections in the build report");
assert.deepEqual(result.report.missing, []);
const notes = sim.notes();
console.log(notes.length, "simulator notes");
assert.deepEqual(notes.slice(0, 5), []);

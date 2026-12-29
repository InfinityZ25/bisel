import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { behind } from "../../sim/expose.ts";
import type { N } from "../../sim/document.ts";
import { generate, print } from "../../sim/schema/generate.ts";
import { api } from "../../sim/validate.ts";
import { file } from "./help.ts";

test("the list of what there is comes from the typings that are installed", () => {
  assert.equal(readFileSync(fileURLToPath(new URL("../../sim/schema/api.json", import.meta.url)), "utf8"), print(generate()));
});

test("whatever is in the typings either works or says it isn't simulated", async () => {
  const { figma } = await file();
  const component = figma.createComponent();
  const set = figma.combineAsVariants([Object.assign(figma.createComponent(), { name: "A=1" })], figma.currentPage);
  const slot = component.createSlot();
  const nodes: object[] = [figma.root, figma.currentPage, component, set, slot, component.createInstance(), figma.createFrame(), figma.createRectangle(), figma.createEllipse(), figma.createLine(), figma.createPolygon(), figma.createStar(), figma.createVector(), figma.createText(), figma.createSection(), figma.createSlice(), figma.group([figma.createFrame()], figma.currentPage), figma.union([figma.createRectangle()], figma.currentPage)];
  const count = { works: 0, missing: new Set<string>() };
  for (const node of nodes) {
    const name = api.nodes[behind<N>(node)!.type]!;
    for (const [key, member] of Object.entries(api.members[name]!)) {
      if (member.kind === "method") continue;
      try {
        (node as Record<string, unknown>)[key];
        count.works++;
      } catch (error) {
        const { message } = error as Error;
        if (message.startsWith("not simulated: ")) count.missing.add(key);
        // The rest are refusals of Figma's own: a synchronous call, or a set in error.
        else assert.match(message, /^in get_/, `${name}.${key}: ${message}`);
      }
    }
  }
  assert.ok(count.works > 900, `${count.works} work`);
  // Whoever adds one takes it off here.
  assert.deepEqual([...count.missing].sort(), ["animationStyles", "animations", "attachedConnectors", "complexStrokeProperties", "focusedNode", "focusedSlide", "inferredVariables", "manualKeyframeTracks", "prototypeStartNode", "scene3d", "strokeGeometry", "stuckNodes", "timelines", "transform3d", "transformOrigin", "variableWidthStrokeProperties"]);
});

test("what isn't in the typings doesn't exist", async () => {
  const { figma } = await file();
  const text = figma.createText();
  assert.throws(() => (text as unknown as FrameNode).children, { name: "TypeError", message: "node.children: no such property 'children' on TEXT node" });
  assert.throws(() => ((text as unknown as { colour: string }).colour = "red"), { name: "TypeError", message: "Cannot add property colour, object is not extensible" });
  assert.throws(() => ((text as { width: number }).width = 10), { name: "TypeError", message: /no setter for property/ });
  // Only Figma's own agent has this one, and a plugin hasn't. [guide]
  assert.throws(() => (figma as unknown as { createAutoLayout(): void }).createAutoLayout(), /no such property 'createAutoLayout' on the figma global object/);
  assert.throws(() => figma.createSticky(), { message: "not simulated: PluginAPI.createSticky" });
  assert.equal("children" in text, false);
  assert.equal("characters" in text, true);
});

test("a node crosses to the window as its id and no more", async () => {
  const { figma, sim } = await file();
  const frame = figma.createFrame();
  assert.deepEqual(Object.keys(frame), ["id"]);
  assert.equal(JSON.stringify(frame), `{"id":"${frame.id}"}`);
  figma.showUI("<p>Hello</p>");
  figma.ui.postMessage({ frame, when: new Date(0), list: [1, undefined] });
  assert.deepEqual(sim.ui.sent, [{ frame: { id: frame.id }, when: {}, list: [1, undefined] }]);
  assert.throws(() => figma.ui.postMessage({ run: () => 1 }), { message: "in postMessage: Cannot unwrap function" });
  assert.throws(() => figma.ui.postMessage({ font: figma.mixed }), { message: "in postMessage: Cannot unwrap symbol" });
});

type FrameNode = import("@figma/plugin-typings/plugin-api-standalone.d.ts").FrameNode;
